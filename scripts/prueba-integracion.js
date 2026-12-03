/**
 * Prueba de integración de la API (login, solicitudes, MinIO, evaluación,
 * tablero y exportación). Requiere la base y MinIO activos.
 *
 * Uso: node scripts/prueba-integracion.js
 */
const mysql = require('mysql2/promise');
const env = require('../src/config/env');

const BASE = `http://127.0.0.1:${env.port}/api`;
let fallos = 0;

const ok = (condicion, mensaje, extra = '') => {
  if (condicion) {
    console.log(`  [OK] ${mensaje}${extra ? ` (${extra})` : ''}`);
  } else {
    fallos += 1;
    console.log(`  [FALLO] ${mensaje}${extra ? ` (${extra})` : ''}`);
  }
};

const pedir = async (ruta, { token, metodo = 'GET', cuerpo } = {}) => {
  const headers = {};
  if (token) headers.Authorization = `Bearer ${token}`;
  if (cuerpo && !(cuerpo instanceof FormData)) headers['Content-Type'] = 'application/json';

  const respuesta = await fetch(`${BASE}${ruta}`, {
    method: metodo,
    headers,
    body: cuerpo instanceof FormData ? cuerpo : cuerpo ? JSON.stringify(cuerpo) : undefined
  });

  const tipo = respuesta.headers.get('content-type') || '';
  const datos = tipo.includes('json') ? await respuesta.json() : Buffer.from(await respuesta.arrayBuffer());
  return { estado: respuesta.status, datos, tipo };
};

const login = async (email, password = '123456') => {
  const { estado, datos } = await pedir('/auth/login', {
    metodo: 'POST',
    cuerpo: { email, password }
  });
  ok(estado === 200 && datos.token, `Login ${email}`, `HTTP ${estado}`);
  return datos.token;
};

(async () => {
  console.log('\n== Salud ==');
  const salud = await pedir('/health');
  ok(salud.estado === 200, 'API disponible');
  ok(salud.datos.base_datos === 'conectada', 'MySQL conectado');
  ok(salud.datos.almacenamiento === 'conectado', 'MinIO conectado');

  console.log('\n== Sesiones ==');
  const tokenPrincipal = await login('admin@sev.gob.mx');
  const tokenAccesos = await login('accesos@sev.gob.mx');
  const tokenConsulta = await login('consulta@sev.gob.mx');
  const tokenSubsistema = await login('rectoria@uv.mx');
  const tokenInstitucion = await login('fca@uv.mx');

  console.log('\n== Solicitudes y documentos en MinIO ==');
  const lista = await pedir('/admin/solicitudes', { token: tokenAccesos });
  ok(lista.estado === 200 && Array.isArray(lista.datos.solicitudes), 'Listado de solicitudes');
  ok(lista.datos.solicitudes.length >= 2, 'Solicitudes de demostración', lista.datos.solicitudes.length);
  ok(
    lista.datos.solicitudes.every((s) => String(s.documento_archivo).startsWith('solicitudes/')),
    'Documentos referenciados en MinIO'
  );

  const primera = lista.datos.solicitudes[0];
  const doc = await pedir(`/admin/solicitudes/${primera.id}/documento`, { token: tokenAccesos });
  ok(doc.estado === 200 && doc.tipo.includes('pdf'), 'Descarga de documento desde MinIO', `${doc.datos.length} bytes`);

  console.log('\n== Registro público con carga a MinIO ==');
  const email = `prueba.${Date.now()}@ejemplo.edu.mx`;
  const formulario = new FormData();
  formulario.append('nombre_completo', 'María Fernanda Prueba Integración');
  formulario.append('titulo', 'Mtra.');
  formulario.append('cargo', 'Coordinadora de Evaluación Institucional');
  formulario.append('numero_empleado', 'TEST-2026-001');
  formulario.append('email', email);
  formulario.append('telefono', '228 000 1122');
  formulario.append('subsistema_id', '1');
  formulario.append('institucion_id', '1');
  formulario.append(
    'documento',
    new Blob([Buffer.from('%PDF-1.4\n1 0 obj<</Type/Catalog>>endobj\n%%EOF\n')], {
      type: 'application/pdf'
    }),
    'validacion-prueba.pdf'
  );

  const registro = await pedir('/solicitudes', { metodo: 'POST', cuerpo: formulario });
  ok(registro.estado === 201, 'Solicitud registrada', `HTTP ${registro.estado}`);
  const folio = registro.datos?.solicitud?.folio;
  ok(Boolean(folio), 'Folio generado', folio);

  const consulta = await pedir(`/solicitudes/folio/${folio}`);
  ok(consulta.estado === 200, 'Consulta pública por folio');

  const pendientes = await pedir('/admin/solicitudes?estado=PENDIENTE', { token: tokenAccesos });
  const nueva = pendientes.datos.solicitudes.find((s) => s.email === email);
  ok(Boolean(nueva), 'Solicitud visible en la bandeja del administrador');
  ok(
    String(nueva?.documento_archivo).startsWith('solicitudes/'),
    'Documento nuevo almacenado en MinIO'
  );
  if (nueva) {
    const docNuevo = await pedir(`/admin/solicitudes/${nueva.id}/documento`, { token: tokenAccesos });
    ok(
      docNuevo.estado === 200 && docNuevo.datos.length > 0,
      'Documento nuevo descargado desde MinIO',
      `${docNuevo.datos.length} bytes`
    );
  }

  console.log('\n== Aprobación y credenciales ==');
  const idSolicitud = nueva?.id;
  const aprobacion = await pedir(`/admin/solicitudes/${idSolicitud}/aprobar`, {
    token: tokenAccesos,
    metodo: 'POST'
  });
  ok(aprobacion.estado === 200, 'Solicitud aprobada', `HTTP ${aprobacion.estado}`);
  ok(aprobacion.datos?.correo?.estado === 'SIMULADO', 'Correo de credenciales simulado');

  const conexion = await mysql.createConnection({
    host: env.db.host,
    port: env.db.port,
    user: env.db.user,
    password: env.db.password,
    database: env.db.database,
    allowPublicKeyRetrieval: true
  });
  const [correos] = await conexion.query(
    "SELECT cuerpo FROM correos WHERE destinatario = ? AND asunto LIKE '%Acceso aprobado%' ORDER BY id DESC LIMIT 1",
    [email]
  );
  await conexion.end();
  const password = correos[0]?.cuerpo.match(/Contraseña temporal\s+(\S+)/)?.[1];
  ok(Boolean(password), 'Contraseña temporal recuperada del correo');
  if (password) {
    const tokenNuevo = await login(email, password);
    ok(Boolean(tokenNuevo), 'Ingreso con credenciales aprobadas');
  }

  console.log('\n== Evaluación institucional ==');
  const cuestionario = await pedir('/evaluacion/cuestionario', { token: tokenInstitucion });
  ok(cuestionario.estado === 200, 'Cuestionario institucional');
  ok(cuestionario.datos.rubros?.length === 7, 'Siete rubros', cuestionario.datos.rubros?.length);
  ok(cuestionario.datos.rubros?.every((r) => r.preguntas?.length === 5), 'Cinco reactivos por rubro');

  const preguntas = cuestionario.datos.rubros.flatMap((rubro) => rubro.preguntas);
  if (!cuestionario.datos.aviso_aceptado) {
    const aviso = await pedir('/evaluacion/aviso', {
      token: tokenInstitucion,
      metodo: 'POST',
      cuerpo: { aviso_id: cuestionario.datos.aviso?.id }
    });
    ok(aviso.estado === 200, 'Aviso de privacidad aceptado');
  }

  const respuestas = preguntas.map((pregunta, indice) => ({
    pregunta_id: pregunta.id,
    valor: (indice % 5) + 1
  }));
  const guardado = await pedir('/evaluacion/respuestas', {
    token: tokenInstitucion,
    metodo: 'POST',
    cuerpo: { respuestas }
  });
  ok(guardado.estado === 200, 'Respuestas de los 7 rubros guardadas', `${respuestas.length} reactivos`);

  const externa = await pedir('/evaluacion/externa', {
    token: tokenInstitucion,
    metodo: 'POST',
    cuerpo: {
      periodo_id: cuestionario.datos.periodo.id,
      participacion_previa: true,
      anio_participacion: 2024,
      acreditaciones: true,
      especificacion_acreditacion: 'Acreditación de programas ante organismos reconocidos por COPAES.',
      comentarios: 'Información registrada por la prueba de integración.'
    }
  });
  ok(externa.estado === 200, 'Evaluación externa (apartado 8) guardada');

  const cierre = await pedir('/evaluacion/cerrar', {
    token: tokenInstitucion,
    metodo: 'POST',
    cuerpo: { periodo_id: cuestionario.datos.periodo.id }
  });
  ok(cierre.estado === 200, 'Cuestionario cerrado');

  const intentoEdicion = await pedir('/evaluacion/respuestas', {
    token: tokenInstitucion,
    metodo: 'POST',
    cuerpo: { respuestas: [respuestas[0]] }
  });
  ok(intentoEdicion.estado === 409, 'Cuestionario cerrado es inmutable', `HTTP ${intentoEdicion.estado}`);

  const resultados = await pedir('/evaluacion/resultados', { token: tokenInstitucion });
  ok(resultados.estado === 200, 'Resultados individuales');
  ok(resultados.datos.resultados?.length === 7, 'Resultados por rubro', resultados.datos.resultados?.length);

  const reapertura = await pedir('/evaluacion/reapertura', {
    token: tokenInstitucion,
    metodo: 'POST',
    cuerpo: {
      motivo: 'Corrección de respuestas detectada en la revisión interna de la institución.',
      periodo_id: cuestionario.datos.periodo.id
    }
  });
  ok(reapertura.estado === 200, 'Reapertura solicitada');

  const bandeja = await pedir('/admin/reaperturas', { token: tokenPrincipal });
  const pendiente = bandeja.datos.reaperturas?.find(
    (item) => item.cuestionario_id === cuestionario.datos.cuestionario?.id
  );
  ok(Boolean(pendiente), 'Reapertura visible para la SEV');
  if (pendiente) {
    const autorizada = await pedir(`/admin/reaperturas/${pendiente.cuestionario_id}/autorizar`, {
      token: tokenPrincipal,
      metodo: 'POST'
    });
    ok(autorizada.estado === 200, 'Reapertura autorizada por la SEV');
  }

  console.log('\n== Administración ==');
  const periodos = await pedir('/admin/periodos', { token: tokenPrincipal });
  ok(periodos.estado === 200 && periodos.datos.periodos?.length >= 2, 'Periodos listados');

  const instrumento = await pedir('/admin/instrumento', { token: tokenPrincipal });
  ok(instrumento.estado === 200 && instrumento.datos.rubros?.length === 7, 'Instrumento administrable');

  const avisoAdmin = await pedir('/admin/aviso', { token: tokenPrincipal });
  ok(avisoAdmin.estado === 200 && avisoAdmin.datos.aviso?.id, 'Aviso de privacidad vigente');

  const usuarios = await pedir('/admin/usuarios', { token: tokenPrincipal });
  ok(usuarios.estado === 200 && Array.isArray(usuarios.datos.usuarios), 'Usuarios listados');

  const bitacora = await pedir('/admin/bitacora', { token: tokenPrincipal });
  ok(bitacora.estado === 200 && bitacora.datos.eventos?.length > 0, 'Bitácora de auditoría');

  console.log('\n== Tableros y exportación ==');
  for (const [rol, token] of [
    ['principal', tokenPrincipal],
    ['consulta', tokenConsulta],
    ['subsistema', tokenSubsistema]
  ]) {
    const tablero = await pedir('/dashboard', { token });
    ok(tablero.estado === 200 && tablero.datos.resumen, `Tablero ${rol}`);
    ok(Array.isArray(tablero.datos.historico), `Histórico ${rol}`);
  }

  const xlsx = await pedir('/dashboard/exportar.xlsx', { token: tokenPrincipal });
  ok(xlsx.estado === 200 && xlsx.datos.length > 5000, 'Exportación XLSX', `${xlsx.datos.length} bytes`);

  console.log(`\nResultado: ${fallos === 0 ? 'TODO CORRECTO' : `${fallos} FALLO(S)`}`);
  process.exit(fallos === 0 ? 0 : 1);
})().catch((error) => {
  console.error('\n[ERROR]', error);
  process.exit(1);
});
