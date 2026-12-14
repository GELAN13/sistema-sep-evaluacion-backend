const jwt = require('jsonwebtoken');

const env = require('../src/config/env');

if (env.esProduccion) {
  console.error(
    'Esta validación usa datos y cuentas de demostración; no debe ejecutarse contra una base de producción.'
  );
  process.exit(1);
}

const BASE = `http://localhost:${env.port}/api`;
let ok = 0;
let fallos = 0;

const check = (nombre, condicion, detalle = '') => {
  if (condicion) {
    ok += 1;
    console.log(`  OK   ${nombre}`);
  } else {
    fallos += 1;
    console.log(`  FALLO ${nombre}${detalle ? ' -> ' + detalle : ''}`);
  }
};

const pedir = async (ruta, opciones = {}) => {
  const { method = 'GET', token, body, headers = {}, raw } = opciones;
  const finales = { ...headers };
  if (token) finales.Authorization = `Bearer ${token}`;
  if (body !== undefined) finales['Content-Type'] = 'application/json';

  const respuesta = await fetch(BASE + ruta, {
    method,
    headers: finales,
    body: raw !== undefined ? raw : body !== undefined ? JSON.stringify(body) : undefined
  });

  const texto = await respuesta.text();
  let datos = texto;
  try {
    datos = JSON.parse(texto);
  } catch {
    /* respuesta no JSON */
  }
  return { status: respuesta.status, datos, headers: respuesta.headers };
};

const pdf = (texto = 'validacion') =>
  Buffer.from(
    `%PDF-1.4\n1 0 obj<</Type/Catalog/Pages 2 0 R>>endobj\n2 0 obj<</Type/Pages/Kids[]/Count 0>>endobj\ntrailer<</Root 1 0 R>>\n%${texto}\n%%EOF`
  );

const formulario = (campos, archivo, tipo = 'application/pdf', nombre = 'validacion.pdf') => {
  const form = new FormData();
  for (const [clave, valor] of Object.entries(campos)) form.append(clave, String(valor));
  if (archivo) form.append('documento', new Blob([archivo], { type: tipo }), nombre);
  return form;
};

const main = async () => {
  console.log('\n== Salud y cabeceras ==');
  const salud = await pedir('/health');
  check('health responde 200', salud.status === 200, salud.status);
  check('base de datos conectada', salud.datos.base_datos === 'conectada', salud.datos.base_datos);
  check('MinIO conectado', salud.datos.almacenamiento === 'conectado', salud.datos.almacenamiento);
  check('sin cabecera x-powered-by', !salud.headers.get('x-powered-by'));
  check('sin caché en /api', salud.headers.get('cache-control') === 'no-store', salud.headers.get('cache-control'));

  console.log('\n== Autenticación y JWT ==');
  const login = await pedir('/auth/login', {
    method: 'POST',
    body: { email: 'admin@sev.gob.mx', password: '123456' }
  });
  check('login admin 200', login.status === 200, login.status);
  check('devuelve token', Boolean(login.datos.token));
  const tokenAdmin = login.datos.token;

  const payload = jwt.decode(tokenAdmin);
  check('token con issuer correcto', payload.iss === env.jwt.issuer, payload.iss);
  check('token sin datos sensibles', !('password_hash' in payload) && !('password' in payload));

  const malaClave = await pedir('/auth/login', {
    method: 'POST',
    body: { email: 'admin@sev.gob.mx', password: 'incorrecta' }
  });
  check('contraseña incorrecta 401', malaClave.status === 401, malaClave.status);

  const sqliLogin = await pedir('/auth/login', {
    method: 'POST',
    body: { email: "' OR 1=1 --", password: "' OR 1=1 --" }
  });
  check("inyección SQL en login rechazada", sqliLogin.status === 400 || sqliLogin.status === 401, sqliLogin.status);

  const objetoLogin = await pedir('/auth/login', {
    method: 'POST',
    body: { email: { $ne: null }, password: ['123456'] }
  });
  check('tipos no válidos en login rechazados', objetoLogin.status === 400 || objetoLogin.status === 401, objetoLogin.status);

  const sinToken = await pedir('/auth/perfil');
  check('sin token 401', sinToken.status === 401 && sinToken.datos.codigo === 'TOKEN_NO_PROPORCIONADO', sinToken.datos.codigo);

  const tokenRoto = await pedir('/auth/perfil', { token: 'abc.def.ghi' });
  check('token malformado 401', tokenRoto.status === 401 && tokenRoto.datos.codigo === 'TOKEN_INVALIDO', tokenRoto.datos.codigo);

  const alterado = tokenAdmin.slice(0, -3) + 'abc';
  const tokenAlterado = await pedir('/auth/perfil', { token: alterado });
  check('token alterado 401', tokenAlterado.status === 401, tokenAlterado.status);

  const otraFirma = jwt.sign({ sub: 7, rol: 'ROL_PRINCIPAL' }, 'clave_incorrecta', {
    issuer: 'sistema-sep-evaluacion',
    expiresIn: '5m'
  });
  const tokenFalso = await pedir('/auth/perfil', { token: otraFirma });
  check('firma incorrecta 401', tokenFalso.status === 401, tokenFalso.status);

  const expirado = jwt.sign({ sub: 7, rol: 'ROL_PRINCIPAL' }, env.jwt.secret, {
    issuer: 'sistema-sep-evaluacion',
    expiresIn: -10
  });
  const tokenExpirado = await pedir('/auth/perfil', { token: expirado });
  check('token expirado 401', tokenExpirado.status === 401 && tokenExpirado.datos.codigo === 'TOKEN_EXPIRADO', tokenExpirado.datos.codigo);

  const sinAlgoritmo = [
    Buffer.from(JSON.stringify({ alg: 'none', typ: 'JWT' })).toString('base64url'),
    Buffer.from(JSON.stringify({ sub: 7, rol: 'ROL_PRINCIPAL', iss: 'sistema-sep-evaluacion' })).toString('base64url'),
    ''
  ].join('.');
  const tokenNone = await pedir('/auth/perfil', { token: sinAlgoritmo });
  check('algoritmo none rechazado', tokenNone.status === 401, tokenNone.status);

  const perfil = await pedir('/auth/perfil', { token: tokenAdmin });
  check('perfil con token 200', perfil.status === 200 && perfil.datos.usuario.id === 7, perfil.status);

  console.log('\n== Roles ==');
  const loginInstitucion = await pedir('/auth/login', {
    method: 'POST',
    body: { email: 'fca@uv.mx', password: '123456' }
  });
  check('login institución 200', loginInstitucion.status === 200, loginInstitucion.status);
  const tokenInstitucion = loginInstitucion.datos.token;

  const adminComoInstitucion = await pedir('/admin/solicitudes', { token: tokenInstitucion });
  check('institución no entra a /admin 403', adminComoInstitucion.status === 403, adminComoInstitucion.status);

  const admin = await pedir('/admin/solicitudes', { token: tokenAdmin });
  check('admin lista solicitudes 200', admin.status === 200, admin.status);

  console.log('\n== Inyección y filtros ==');
  const filtroSqli = await pedir('/admin/solicitudes?busqueda=%27%20OR%201%3D1%20--', { token: tokenAdmin });
  check('filtro con SQLi no rompe', filtroSqli.status === 200, filtroSqli.status);

  const filtroXss = await pedir('/admin/solicitudes?busqueda=%3Cscript%3Ealert(1)%3C%2Fscript%3E', { token: tokenAdmin });
  check('filtro con HTML no rompe', filtroXss.status === 200, filtroXss.status);

  const folioSqli = await pedir('/solicitudes/folio/%27%20OR%201%3D1%20--');
  check('folio con SQLi rechazado', folioSqli.status === 400 || folioSqli.status === 404, folioSqli.status);

  console.log('\n== Registro y validación de documentos ==');
  const sinArchivo = await pedir('/solicitudes', {
    method: 'POST',
    body: { nombre_completo: 'Prueba Seguridad' }
  });
  check('registro sin archivo 400', sinArchivo.status === 400, sinArchivo.status);

  const base = {
    nombre_completo: 'Prueba de Seguridad Automatizada',
    titulo: 'Lic.',
    cargo: 'Responsable de Validación',
    numero_empleado: 'SEG-001',
    email: `prueba.seguridad.${Date.now()}@uv.mx`,
    telefono: '2281234567',
    subsistema_id: 1,
    institucion_id: 1
  };

  const correoMalo = await fetch(`${BASE}/solicitudes`, {
    method: 'POST',
    body: formulario({ ...base, email: 'correo-invalido' }, pdf())
  });
  check('correo inválido 400', correoMalo.status === 400, correoMalo.status);

  const tipoMalo = await fetch(`${BASE}/solicitudes`, {
    method: 'POST',
    body: formulario(base, Buffer.from('texto plano'), 'text/plain', 'archivo.txt')
  });
  check('tipo de archivo inválido 400', tipoMalo.status === 400, tipoMalo.status);

  const grande = await fetch(`${BASE}/solicitudes`, {
    method: 'POST',
    body: formulario(base, Buffer.alloc(9 * 1024 * 1024, 0x25), 'application/pdf', 'grande.pdf')
  });
  check('archivo mayor al límite 413', grande.status === 413, grande.status);

  const valido = await fetch(`${BASE}/solicitudes`, { method: 'POST', body: formulario(base, pdf()) });
  const validoDatos = await valido.json().catch(() => ({}));
  check('registro válido 201', valido.status === 201, `${valido.status} ${JSON.stringify(validoDatos).slice(0, 120)}`);
  const folioNuevo = validoDatos.solicitud?.folio;

  const duplicado = await fetch(`${BASE}/solicitudes`, { method: 'POST', body: formulario(base, pdf()) });
  check('correo duplicado rechazado', duplicado.status === 409 || duplicado.status === 400, duplicado.status);

  console.log('\n== Previsualización de documentos ==');
  const solicitudes = await pedir('/admin/solicitudes', { token: tokenAdmin });
  const lista = solicitudes.datos.solicitudes || solicitudes.datos.rows || [];
  const conDocumento = lista.find((item) => item.documento_clave || item.documento_nombre) || lista[0];
  check('hay una solicitud con documento', Boolean(conDocumento), lista.length);

  if (conDocumento) {
    const doc = await fetch(`${BASE}/admin/solicitudes/${conDocumento.id}/documento`, {
      headers: { Authorization: `Bearer ${tokenAdmin}` }
    });
    const disposicion = doc.headers.get('content-disposition') || '';
    const tipo = doc.headers.get('content-type') || '';
    check('documento responde 200', doc.status === 200, doc.status);
    check('se envía en línea (inline)', disposicion.startsWith('inline'), disposicion);
    check('incluye filename*', disposicion.includes("filename*=UTF-8''"), disposicion);
    check('tipo MIME de documento', /pdf|image/.test(tipo), tipo);
    check('documento no vacío', (await doc.arrayBuffer()).byteLength > 0);

    const docSinToken = await fetch(`${BASE}/admin/solicitudes/${conDocumento.id}/documento`);
    check('documento sin token 401', docSinToken.status === 401, docSinToken.status);

    const docInstitucion = await fetch(`${BASE}/admin/solicitudes/${conDocumento.id}/documento`, {
      headers: { Authorization: `Bearer ${tokenInstitucion}` }
    });
    check('documento con otro rol 403', docInstitucion.status === 403, docInstitucion.status);
  }

  console.log('\n== CORS y cuerpo ==');
  const cors = await pedir('/health', { headers: { Origin: 'https://sitio-no-autorizado.mx' } });
  check('origen no permitido rechazado', cors.status === 403, cors.status);

  const cuerpoGrande = await pedir('/auth/login', {
    method: 'POST',
    body: { email: 'a@b.mx', password: 'x'.repeat(200 * 1024) }
  });
  check('cuerpo demasiado grande rechazado', cuerpoGrande.status === 413, cuerpoGrande.status);

  console.log(`\nRESULTADO: ${ok} correctas, ${fallos} fallidas.`);
  if (fallos > 0) process.exitCode = 1;
};

main().catch((error) => {
  console.error('Error en la validación:', error);
  process.exit(1);
});
