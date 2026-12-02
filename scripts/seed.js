/**
 * Datos iniciales del sistema.
 *
 * - Recupera subsistemas, instituciones, usuarios y respuestas del respaldo
 *   MySQL original (database/dump-extraido.json).
 * - Crea el instrumento vigente: 7 rubros con 5 reactivos cada uno.
 * - Crea periodos, aviso de privacidad, solicitudes de acceso de ejemplo y
 *   cuestionarios cerrados de demostración para el tablero.
 */
const fs = require('fs');
const path = require('path');
const bcrypt = require('bcryptjs');
const { RUBROS_BASE, ESCALA } = require('../src/config/constants');
const documentos = require('../src/services/documentosService');

const RUTA_DUMP = path.resolve(__dirname, '../database/dump-extraido.json');
const RUTA_UPLOADS = path.resolve(__dirname, '../uploads/validaciones');

const PREGUNTAS = [
  // Rubro 1 - Gobernanza y gestión institucional
  '¿La institución cuenta con órganos colegiados activos y reglamentos actualizados que orientan la toma de decisiones?',
  '¿Se publican de manera transparente los informes de gestión, presupuesto y resultados institucionales?',
  '¿Existen mecanismos formales de rendición de cuentas y contraloría ante la comunidad educativa?',
  '¿Los procesos de designación de autoridades se realizan conforme a la normatividad vigente?',
  '¿Se aplican protocolos de ética, integridad y prevención de conflictos de interés?',
  // Rubro 2 - Desarrollo académico y formación profesional
  '¿Los programas educativos cuentan con planes de estudio pertinentes y actualizados?',
  '¿La planta docente posee el perfil y la habilitación requeridos para los programas que imparte?',
  '¿Existen mecanismos de tutoría y acompañamiento para las trayectorias escolares del estudiantado?',
  '¿Se evalúa de forma sistemática la satisfacción y el logro de aprendizaje de las personas estudiantes?',
  '¿La institución promueve la formación continua y la profesionalización del personal docente?',
  // Rubro 3 - Investigación y generación de conocimiento
  '¿La institución cuenta con líneas de investigación y cuerpos académicos consolidados?',
  '¿Se destina financiamiento institucional o externo a proyectos de investigación?',
  '¿Los productos de investigación se difunden en revistas, congresos o repositorios institucionales?',
  '¿Existe vinculación entre la investigación y la solución de problemáticas del entorno?',
  '¿Se reconoce y estimula la producción científica del personal académico?',
  // Rubro 4 - Vinculación y responsabilidad social
  '¿La institución cuenta con convenios activos con los sectores productivo, social y gubernamental?',
  '¿El servicio social y las prácticas profesionales se vinculan con la formación y el entorno?',
  '¿Se desarrollan proyectos de extensión y responsabilidad social con la comunidad?',
  '¿Existe seguimiento a la inserción laboral y el desarrollo profesional de las personas egresadas?',
  '¿La institución rinde cuentas del impacto social de sus programas y proyectos?',
  // Rubro 5 - Inclusión, equidad e interculturalidad
  '¿Las instalaciones y servicios institucionales cuentan con condiciones de accesibilidad universal?',
  '¿Existen programas de becas y apoyos para estudiantes en situación de vulnerabilidad?',
  '¿Se implementan protocolos de igualdad de género y erradicación de la violencia?',
  '¿La institución atiende la diversidad cultural y lingüística de su comunidad?',
  '¿Se ofrece acompañamiento psicopedagógico para prevenir el abandono escolar?',
  // Rubro 6 - Evaluación institucional y mejora continua
  '¿La institución cuenta con un sistema de información para la gestión y el seguimiento de indicadores?',
  '¿Los programas educativos cuentan con acreditaciones o evaluaciones externas vigentes?',
  '¿Se evalúa periódicamente el desempeño institucional y de los procesos académicos?',
  '¿Los resultados de la evaluación se utilizan para implementar planes de mejora?',
  '¿Se da seguimiento y se documenta el cumplimiento de los planes de mejora?',
  // Rubro 7 - Vanguardia, innovación social y desarrollo tecnológico
  '¿La institución incorpora tecnologías digitales en los procesos de enseñanza-aprendizaje?',
  '¿Existen laboratorios, talleres o espacios de innovación y prototipado?',
  '¿Se apoya el emprendimiento social y la transferencia de tecnología?',
  '¿La institución participa en redes de innovación y cooperación académica?',
  '¿Se evalúa el impacto de la innovación en la calidad educativa?'
];

const AVISO_PRIVACIDAD = `AVISO DE PRIVACIDAD PARA LA EVALUACIÓN DIAGNÓSTICA DE INSTITUCIONES DE EDUCACIÓN SUPERIOR

La Secretaría de Educación de Veracruz (SEV), a través de la Dirección General de Evaluación, es responsable del tratamiento de los datos personales que usted proporcione al registrar su cuenta institucional y al responder el instrumento de evaluación diagnóstica.

Finalidades del tratamiento:
1. Verificar la identidad y el carácter de responsable de la institución de educación superior.
2. Administrar el acceso al Portal IES y dar seguimiento a la participación institucional.
3. Integrar, resguardar y analizar las respuestas de cada periodo de evaluación.
4. Generar indicadores, reportes y comparativas para la toma de decisiones educativas.

Datos que se recaban: nombre completo, cargo, número de empleado o matrícula, correo electrónico, teléfono y documento de validación institucional, así como las respuestas del cuestionario.

Transferencias: la información agregada podrá compartirse con las áreas competentes de la SEV y, en su caso, con autoridades educativas federales, únicamente para fines estadísticos y de evaluación. No se comercializan datos personales.

Conservación y seguridad: los datos se conservan durante el tiempo necesario para cumplir con las finalidades señaladas y se protegen mediante controles de acceso, cifrado de contraseñas y registros de auditoría.

Derechos ARCO: usted puede solicitar el acceso, rectificación, cancelación u oposición al tratamiento de sus datos personales a través de la unidad de transparencia de la Secretaría de Educación de Veracruz.

Al marcar la opción de aceptación, usted manifiesta que ha leído y comprendido este aviso y otorga su consentimiento para el tratamiento de sus datos personales en los términos descritos.`;

const textoAscii = (texto) =>
  String(texto || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[()\\]/g, ' ')
    .replace(/[^\x20-\x7E]/g, ' ');

/** Genera un PDF mínimo válido, útil para los documentos de demostración. */
const crearPdfDemo = (ruta, lineas) => {
  const contenido = lineas
    .map((linea, indice) => `BT /F1 11 Tf 60 ${740 - indice * 20} Td (${textoAscii(linea)}) Tj ET`)
    .join('\n');
  const objetos = [
    '<< /Type /Catalog /Pages 2 0 R >>',
    '<< /Type /Pages /Kids [3 0 R] /Count 1 >>',
    '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Contents 4 0 R /Resources << /Font << /F1 5 0 R >> >> >>',
    `<< /Length ${Buffer.byteLength(contenido, 'latin1')} >>\nstream\n${contenido}\nendstream`,
    '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>'
  ];
  let pdf = '%PDF-1.4\n';
  const offsets = [0];
  objetos.forEach((objeto, indice) => {
    offsets.push(Buffer.byteLength(pdf, 'latin1'));
    pdf += `${indice + 1} 0 obj\n${objeto}\nendobj\n`;
  });
  const inicioXref = Buffer.byteLength(pdf, 'latin1');
  pdf += `xref\n0 ${objetos.length + 1}\n0000000000 65535 f \n`;
  offsets.slice(1).forEach((offset) => {
    pdf += `${String(offset).padStart(10, '0')} 00000 n \n`;
  });
  pdf += `trailer\n<< /Size ${objetos.length + 1} /Root 1 0 R >>\nstartxref\n${inicioXref}\n%%EOF\n`;
  fs.mkdirSync(path.dirname(ruta), { recursive: true });
  fs.writeFileSync(ruta, Buffer.from(pdf, 'latin1'));
};

const existeTabla = async (cliente, tabla) => {
  const { rows } = await cliente.query('SELECT to_regclass($1) AS existe', [`public.${tabla}`]);
  return Boolean(rows[0]?.existe);
};

const sembrar = async (cliente) => {
  const dump = JSON.parse(fs.readFileSync(RUTA_DUMP, 'utf8'));

  // ---------------------------------------------------------------- niveles
  for (const nivel of ESCALA) {
    await cliente.query(
      'INSERT INTO niveles_madurez (valor, descripcion) VALUES ($1, $2)',
      [nivel.valor, nivel.descripcion]
    );
  }

  // ------------------------------------------------------------- subsistemas
  for (const fila of dump.subsistemas) {
    const [id, nombre, clave, estado, region, activo, creado, tipoControl, controlDetalle] = fila;
    await cliente.query(
      `INSERT INTO subsistemas
        (id, nombre, clave_oficial, estado, region, tipo_control, control_detalle, activo, creado_en)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9)`,
      [Number(id), nombre, clave, estado, region, tipoControl, controlDetalle, activo === '1', creado]
    );
  }
  await cliente.query("SELECT setval('subsistemas_id_seq', (SELECT MAX(id) FROM subsistemas))");

  // ------------------------------------------------------------ instituciones
  for (const fila of dump.instituciones) {
    const [id, subsistemaId, nombre, cct, municipio, activo, creado] = fila;
    await cliente.query(
      `INSERT INTO instituciones
        (id, subsistema_id, nombre, clave_cct, campus_plantel, municipio, localidad, direccion, contacto, activo, creado_en)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11)`,
      [
        Number(id),
        Number(subsistemaId),
        nombre,
        cct,
        nombre,
        municipio,
        municipio,
        `Av. de la Educación s/n, ${municipio}, Veracruz`,
        `contacto@${cct.toLowerCase()}.edu.mx`,
        activo === '1',
        creado
      ]
    );
  }
  await cliente.query("SELECT setval('instituciones_id_seq', (SELECT MAX(id) FROM instituciones))");

  // ------------------------------------------------------------------ usuarios
  const hashDemo = '$2b$10$WBfHZZrinl5fMbZtdYv1WuLNe5UaBAv/LbHTW0M0VIDlXm0kuoO4u'; // 123456
  const tituloPorRol = {
    ROL_PRINCIPAL: 'Dr.',
    ADMIN_ACCESOS: 'Lic.',
    CONSULTA: 'Mtra.',
    SUBSISTEMA: 'Dr.',
    INSTITUCION: 'Dra.'
  };
  const cargoPorRol = {
    ROL_PRINCIPAL: 'Dirección General de Evaluación',
    ADMIN_ACCESOS: 'Administración de accesos institucionales',
    CONSULTA: 'Consulta gerencial',
    SUBSISTEMA: 'Rectoría / Dirección general',
    INSTITUCION: 'Responsable institucional'
  };

  // El respaldo original guardaba el nombre del área en lugar del nombre de la
  // persona. Para la demostración se usan nombres de responsables verosímiles,
  // de modo que el panel muestre "Dra. Nombre Apellido" y su institución.
  const personasDemo = {
    'admin@sev.gob.mx': {
      nombre: 'Ricardo Alberto Méndez Fuentes',
      titulo: 'Dr.',
      cargo: 'Director General de Evaluación'
    },
    'admin@sep.gob.mx': {
      nombre: 'Patricia Elena Castillo Romero',
      titulo: 'Mtra.',
      cargo: 'Directora de Evaluación Institucional'
    },
    'fca@uv.mx': {
      nombre: 'Laura Patricia Hernández Cruz',
      titulo: 'Dra.',
      cargo: 'Directora de la Facultad de Contaduría y Administración'
    },
    'ingenieria@uv.mx': {
      nombre: 'Jorge Alberto Martínez Ruiz',
      titulo: 'Dr.',
      cargo: 'Director de la Facultad de Ingeniería'
    },
    'sistemas@xalapa.tecnm.mx': {
      nombre: 'María Fernanda López Sánchez',
      titulo: 'Mtra.',
      cargo: 'Jefa del Departamento de Sistemas Computacionales'
    },
    'rectoria@uv.mx': {
      nombre: 'Martín Gerardo Aguilar Ramírez',
      titulo: 'Dr.',
      cargo: 'Rector de la Universidad Veracruzana'
    },
    'rectoria@ucc.mx': {
      nombre: 'Claudia Ivonne Pérez Domínguez',
      titulo: 'Dra.',
      cargo: 'Rectora de la Universidad Cristóbal Colón'
    }
  };

  for (const fila of dump.usuarios) {
    const [id, nombre, email, hash, rol, subsistemaId, institucionId, activo, ultimoAcceso, creado] = fila;
    const persona = personasDemo[email];
    await cliente.query(
      `INSERT INTO usuarios
        (id, nombre_completo, titulo, cargo, numero_empleado, telefono, email, password_hash, rol,
         subsistema_id, institucion_id, activo, ultimo_acceso, creado_en)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14)`,
      [
        Number(id),
        persona?.nombre || nombre,
        persona?.titulo || tituloPorRol[rol] || 'Lic.',
        persona?.cargo || cargoPorRol[rol] || 'Responsable',
        `EMP-${String(id).padStart(4, '0')}`,
        '228 000 0000',
        email,
        hash,
        rol,
        subsistemaId ? Number(subsistemaId) : null,
        institucionId ? Number(institucionId) : null,
        activo === '1',
        ultimoAcceso || null,
        creado
      ]
    );
  }
  await cliente.query("SELECT setval('usuarios_id_seq', (SELECT MAX(id) FROM usuarios))");

  // Usuarios nuevos para los dos roles de la SEV y demostración
  const usuariosExtra = [
    [
      'Gabriela Ortiz Mendoza',
      'Lic.',
      'Administradora de accesos institucionales',
      'accesos@sev.gob.mx',
      'ADMIN_ACCESOS',
      null,
      null
    ],
    [
      'Rocío del Carmen Salazar Vega',
      'Mtra.',
      'Analista de consulta gerencial',
      'consulta@sev.gob.mx',
      'CONSULTA',
      null,
      null
    ]
  ];
  for (const [nombre, titulo, cargo, email, rol, subsistemaId, institucionId] of usuariosExtra) {
    await cliente.query(
      `INSERT INTO usuarios
        (nombre_completo, titulo, cargo, numero_empleado, telefono, email, password_hash, rol, subsistema_id, institucion_id)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10)`,
      [nombre, titulo, cargo, 'EMP-SEV', '228 000 0000', email, hashDemo, rol, subsistemaId, institucionId]
    );
  }

  // -------------------------------------------------------------- aviso
  const aviso = await cliente.query(
    `INSERT INTO avisos_privacidad (titulo, contenido, version, activo)
     VALUES ($1, $2, '1.0', TRUE) RETURNING id`,
    ['Aviso de Privacidad de la Evaluación Diagnóstica IES 2026', AVISO_PRIVACIDAD]
  );
  const avisoId = aviso.rows[0].id;

  // -------------------------------------------------------------- periodos
  const periodoAnterior = await cliente.query(
    `INSERT INTO periodos (anio, numero, nombre, estado, fecha_apertura, fecha_cierre)
     VALUES (2025, 1, '2025-1', 'CERRADO', '2025-02-01', '2025-05-30') RETURNING id`
  );
  const periodoActual = await cliente.query(
    `INSERT INTO periodos (anio, numero, nombre, estado, fecha_apertura)
     VALUES (2026, 1, '2026-1', 'ABIERTO', NOW()) RETURNING id`
  );
  const periodoActualId = periodoActual.rows[0].id;
  const periodoAnteriorId = periodoAnterior.rows[0].id;

  // ---------------------------------------------------------- instrumento
  const idsPreguntas = [];
  for (const rubro of RUBROS_BASE) {
    const insertado = await cliente.query(
      `INSERT INTO rubros (numero, nombre, descripcion, orden)
       VALUES ($1,$2,$3,$4) RETURNING id`,
      [rubro.numero, rubro.nombre, rubro.descripcion, rubro.numero]
    );
    const rubroId = insertado.rows[0].id;
    for (let numero = 1; numero <= 5; numero += 1) {
      const texto = PREGUNTAS[(rubro.numero - 1) * 5 + (numero - 1)];
      const pregunta = await cliente.query(
        `INSERT INTO preguntas (rubro_id, numero, texto, version)
         VALUES ($1,$2,$3,'1.0') RETURNING id`,
        [rubroId, numero, texto]
      );
      idsPreguntas.push(pregunta.rows[0].id);
    }
  }

  // -------------------------------------------------- respuestas del respaldo
  // Las respuestas del prototipo pertenecen a 6 módulos con 5 reactivos.
  // Se mapean a los rubros 1 a 6 del instrumento vigente y se completa el
  // rubro 7 de forma determinista para conservar el volumen de demostración.
  const porInstitucion = new Map();
  for (const fila of dump.respuestas) {
    const [, institucionId, preguntaVieja, valor] = fila;
    if (!porInstitucion.has(Number(institucionId))) {
      porInstitucion.set(Number(institucionId), new Map());
    }
    porInstitucion.get(Number(institucionId)).set(Number(preguntaVieja), Number(valor));
  }

  const institucionUsuario = new Map();
  const usuariosInstitucion = await cliente.query(
    `SELECT DISTINCT ON (institucion_id) institucion_id, id, nombre_completo, cargo
     FROM usuarios WHERE institucion_id IS NOT NULL ORDER BY institucion_id, id`
  );
  for (const fila of usuariosInstitucion.rows) {
    institucionUsuario.set(fila.institucion_id, fila);
  }

  for (const [institucionId, respuestasViejas] of porInstitucion.entries()) {
    // La Facultad de Contaduría y Administración (institución 1) se deja sin
    // cuestionario en el periodo vigente para poder demostrar el flujo
    // completo: aviso de privacidad, captura, cierre y resultados.
    if (institucionId === 1) continue;

    const usuario = institucionUsuario.get(institucionId);
    const persona = usuario?.nombre_completo || 'Responsable institucional';
    const cargo = usuario?.cargo || 'Responsable institucional';

    const cuestionario = await cliente.query(
      `INSERT INTO cuestionarios
        (institucion_id, periodo_id, usuario_id, persona_responsable, cargo_responsable,
         estado, aviso_aceptado_en, aviso_id, fecha_inicio, fecha_cierre)
       VALUES ($1,$2,$3,$4,$5,'CERRADO', NOW(), $6, NOW() - INTERVAL '20 days', NOW() - INTERVAL '5 days')
       RETURNING id`,
      [institucionId, periodoActualId, usuario?.id || null, persona, cargo, avisoId]
    );
    const cuestionarioId = cuestionario.rows[0].id;

    const valores = [];
    let suma = 0;
    let conteo = 0;
    for (const [preguntaVieja, valor] of respuestasViejas.entries()) {
      const rubro = Math.ceil(preguntaVieja / 5);
      const numero = ((preguntaVieja - 1) % 5) + 1;
      if (rubro > 6) continue;
      const indice = (rubro - 1) * 5 + (numero - 1);
      valores.push([idsPreguntas[indice], valor]);
      suma += valor;
      conteo += 1;
    }
    const promedio = conteo > 0 ? Math.max(1, Math.min(5, Math.round(suma / conteo))) : 3;
    for (let numero = 1; numero <= 5; numero += 1) {
      const indice = 6 * 5 + (numero - 1);
      const valorRubro7 = Math.max(1, Math.min(5, promedio + (numero % 2 === 0 ? 0 : -1) + (numero === 5 ? 1 : 0)));
      valores.push([idsPreguntas[indice], valorRubro7]);
    }

    for (const [preguntaId, valor] of valores) {
      await cliente.query(
        `INSERT INTO respuestas (cuestionario_id, pregunta_id, valor)
         VALUES ($1,$2,$3)`,
        [cuestionarioId, preguntaId, valor]
      );
    }

    await cliente.query(
      `INSERT INTO evaluacion_externa
        (cuestionario_id, participacion_previa, anio_participacion, acreditaciones,
         especificacion_acreditacion, comentarios)
       VALUES ($1,$2,$3,$4,$5,$6)`,
      [
        cuestionarioId,
        true,
        2024,
        true,
        'Acreditación de programas educativos ante organismos reconocidos por COPAES.',
        'Información de demostración proveniente del prototipo original.'
      ]
    );
  }

  // Cuestionario cerrado del periodo anterior para la comparativa histórica
  const institucionesConDatos = [...porInstitucion.keys()].slice(0, 6);
  for (const institucionId of institucionesConDatos) {
    const usuario = institucionUsuario.get(institucionId);
    const cuestionario = await cliente.query(
      `INSERT INTO cuestionarios
        (institucion_id, periodo_id, usuario_id, persona_responsable, cargo_responsable,
         estado, aviso_aceptado_en, aviso_id, fecha_inicio, fecha_cierre)
       VALUES ($1,$2,$3,$4,$5,'CERRADO', '2025-02-05', $6, '2025-02-01', '2025-05-30')
       RETURNING id`,
      [
        institucionId,
        periodoAnteriorId,
        usuario?.id || null,
        usuario?.nombre_completo || 'Responsable institucional',
        usuario?.cargo || 'Responsable institucional',
        avisoId
      ]
    );
    const cuestionarioId = cuestionario.rows[0].id;
    for (let indice = 0; indice < idsPreguntas.length; indice += 1) {
      const base = 2 + ((institucionId + indice) % 3);
      await cliente.query(
        `INSERT INTO respuestas (cuestionario_id, pregunta_id, valor)
         VALUES ($1,$2,$3)`,
        [cuestionarioId, idsPreguntas[indice], Math.max(1, Math.min(4, base))]
      );
    }
  }

  // ------------------------------------------------ solicitudes de ejemplo
  const solicitudesDemo = [
    {
      nombre: 'Luis Fernando Ramírez Ortega',
      titulo: 'Mtro.',
      cargo: 'Secretario Académico de la Facultad de Contaduría y Administración',
      numero: 'UV-20451',
      email: 'luis.ramirez@uv.mx',
      telefono: '228 123 4567',
      subsistema: 1,
      institucion: 1,
      archivo: 'demo-solicitud-uv.pdf'
    },
    {
      nombre: 'Ana Karen Morales Salas',
      titulo: 'Lic.',
      cargo: 'Jefa del Departamento de Sistemas Computacionales',
      numero: 'TEC-11092',
      email: 'ana.morales@xalapa.tecnm.mx',
      telefono: '228 765 4321',
      subsistema: 2,
      institucion: 5,
      archivo: 'demo-solicitud-tecnm.pdf'
    }
  ];

  let consecutivo = 1;
  for (const solicitud of solicitudesDemo) {
    const archivo = path.join(RUTA_UPLOADS, solicitud.archivo);
    crearPdfDemo(archivo, [
      'SECRETARIA DE EDUCACION DE VERACRUZ',
      'Documento de validacion institucional (demostracion)',
      '',
      `Nombre: ${solicitud.nombre}`,
      `Cargo: ${solicitud.cargo}`,
      `Numero de empleado / matricula: ${solicitud.numero}`,
      `Correo: ${solicitud.email}`,
      '',
      'La institucion hace constar que la persona registrada es responsable',
      'de responder el instrumento de evaluacion diagnostica IES.'
    ]);
    const folio = `SOL-2026-${String(consecutivo).padStart(4, '0')}`;
    consecutivo += 1;

    // El documento de ejemplo se resguarda en MinIO; si el servicio no está
    // activo se conserva la referencia al archivo local como respaldo.
    let claveDocumento = solicitud.archivo;
    try {
      const subido = await documentos.subir({
        buffer: fs.readFileSync(archivo),
        mime: 'application/pdf',
        nombreOriginal: solicitud.archivo,
        folio
      });
      claveDocumento = subido.clave;
    } catch (error) {
      console.warn(`[MinIO] No se pudo subir ${solicitud.archivo}: ${error.message}`);
    }

    await cliente.query(
      `INSERT INTO solicitudes_acceso
        (folio, nombre_completo, titulo, cargo, numero_empleado, email, telefono,
         subsistema_id, institucion_id, documento_archivo, documento_nombre, documento_mime)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,'application/pdf')`,
      [
        folio,
        solicitud.nombre,
        solicitud.titulo,
        solicitud.cargo,
        solicitud.numero,
        solicitud.email,
        solicitud.telefono,
        solicitud.subsistema,
        solicitud.institucion,
        claveDocumento,
        `validacion-${solicitud.archivo}`
      ]
    );
  }

  const conteos = await cliente.query(`
    SELECT
      (SELECT COUNT(*) FROM subsistemas) AS subsistemas,
      (SELECT COUNT(*) FROM instituciones) AS instituciones,
      (SELECT COUNT(*) FROM usuarios) AS usuarios,
      (SELECT COUNT(*) FROM rubros) AS rubros,
      (SELECT COUNT(*) FROM preguntas) AS preguntas,
      (SELECT COUNT(*) FROM cuestionarios) AS cuestionarios,
      (SELECT COUNT(*) FROM respuestas) AS respuestas,
      (SELECT COUNT(*) FROM solicitudes_acceso) AS solicitudes
  `);
  return conteos.rows[0];
};

module.exports = { sembrar, PREGUNTAS, AVISO_PRIVACIDAD };
