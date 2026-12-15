/**
 * Datos iniciales del sistema.
 *
 * - Recupera subsistemas, instituciones, usuarios y respuestas del respaldo
 *   MySQL original (database/dump-extraido.json).
 * - Crea el instrumento oficial vigente: 7 dimensiones con los reactivos
 *   definidos en `RUBROS_BASE`.
 * - Crea periodos, aviso de privacidad, solicitudes de acceso de ejemplo y
 *   cuestionarios cerrados de demostración para el tablero.
 */
const fs = require('fs');
const path = require('path');
const bcrypt = require('bcryptjs');
const { RUBROS_BASE, ESCALA, AVISO_PRIVACIDAD } = require('../src/config/constants');
const documentos = require('../src/services/documentosService');

const RUTA_DUMP = path.resolve(__dirname, '../database/dump-extraido.json');
const RUTA_UPLOADS = path.resolve(__dirname, '../uploads/validaciones');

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

const sembrar = async (cliente) => {
  const dump = JSON.parse(fs.readFileSync(RUTA_DUMP, 'utf8'));

  // Niveles de madurez
  for (const nivel of ESCALA) {
    await cliente.query(
      'INSERT INTO niveles_madurez (valor, descripcion, significado) VALUES (?, ?, ?)',
      [nivel.valor, nivel.descripcion, nivel.significado || null]
    );
  }

  // Subsistemas
  for (const fila of dump.subsistemas) {
    const [id, nombre, clave, estado, region, activo, creado, tipoControl, controlDetalle] = fila;
    await cliente.query(
      `INSERT INTO subsistemas
        (id, nombre, clave_oficial, estado, region, tipo_control, control_detalle, activo, creado_en)
       VALUES (?,?,?,?,?,?,?,?,?)`,
      [Number(id), nombre, clave, estado, region, tipoControl, controlDetalle, activo === '1', creado]
    );
  }

  // Instituciones
  for (const fila of dump.instituciones) {
    const [id, subsistemaId, nombre, cct, municipio, activo, creado] = fila;
    await cliente.query(
      `INSERT INTO instituciones
        (id, subsistema_id, nombre, clave_cct, campus_plantel, municipio, localidad, direccion, contacto, activo, creado_en)
       VALUES (?,?,?,?,?,?,?,?,?,?,?)`,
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

  // Usuarios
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
       VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?)`,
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
       VALUES (?,?,?,?,?,?,?,?,?,?)`,
      [nombre, titulo, cargo, 'EMP-SEV', '228 000 0000', email, hashDemo, rol, subsistemaId, institucionId]
    );
  }

  // Aviso de privacidad
  const aviso = await cliente.query(
    `INSERT INTO avisos_privacidad (titulo, contenido, version, activo)
     VALUES (?, ?, '2.0', TRUE)`,
    ['Aviso de Privacidad Integral de la Evaluación Diagnóstica IES 2026', AVISO_PRIVACIDAD]
  );
  const avisoId = aviso.insertId;

  // Periodos
  const periodoAnterior = await cliente.query(
    `INSERT INTO periodos (anio, numero, nombre, estado, fecha_apertura, fecha_cierre)
     VALUES (2025, 1, '2025-1', 'CERRADO', '2025-02-01', '2025-05-30')`
  );
  const periodoActual = await cliente.query(
    `INSERT INTO periodos (anio, numero, nombre, estado, fecha_apertura)
     VALUES (2026, 1, '2026-1', 'ABIERTO', UTC_TIMESTAMP())`
  );
  const periodoActualId = periodoActual.insertId;
  const periodoAnteriorId = periodoAnterior.insertId;

  // Instrumento
  const idsPreguntas = [];
  const preguntasPorRubro = new Map();
  const reactivosComplementarios = [];
  for (const rubro of RUBROS_BASE) {
    const insertado = await cliente.query(
      `INSERT INTO rubros (numero, nombre, descripcion, contexto, orden, es_complementario)
       VALUES (?,?,?,?,?,?)`,
      [
        rubro.numero,
        rubro.nombre,
        rubro.descripcion,
        rubro.contexto || null,
        rubro.numero,
        rubro.es_complementario ? 1 : 0
      ]
    );
    const rubroId = insertado.insertId;
    const idsRubro = [];
    for (const pregunta of rubro.preguntas) {
      const insertada = await cliente.query(
        `INSERT INTO preguntas
           (rubro_id, numero, texto, tipo_respuesta, opciones, obligatoria, ayuda, version)
         VALUES (?,?,?,?,?,?,?,'2.0')`,
        [
          rubroId,
          pregunta.numero,
          pregunta.texto,
          pregunta.tipo_respuesta || 'escala',
          pregunta.opciones ? JSON.stringify(pregunta.opciones) : null,
          pregunta.obligatoria === false ? 0 : 1,
          pregunta.ayuda || null
        ]
      );
      idsRubro.push(insertada.insertId);
      idsPreguntas.push(insertada.insertId);
      if (rubro.es_complementario) {
        reactivosComplementarios.push({
          id: insertada.insertId,
          tipo: pregunta.tipo_respuesta || 'escala',
          opciones: pregunta.opciones || []
        });
      }
    }
    preguntasPorRubro.set(rubro.numero, idsRubro);
  }
  const idsEscala = idsPreguntas.filter(
    (id) => !reactivosComplementarios.some((reactivo) => reactivo.id === id)
  );

  // Respuestas del respaldo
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
    `SELECT u.institucion_id, u.id, u.nombre_completo, u.cargo
     FROM usuarios u
     JOIN (
       SELECT institucion_id, MIN(id) AS id
       FROM usuarios
       WHERE institucion_id IS NOT NULL
       GROUP BY institucion_id
     ) primero ON primero.id = u.id
     ORDER BY u.institucion_id, u.id`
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
       VALUES (?,?,?,?,?,'CERRADO', UTC_TIMESTAMP(), ?, DATE_SUB(UTC_TIMESTAMP(), INTERVAL 20 DAY), DATE_SUB(UTC_TIMESTAMP(), INTERVAL 5 DAY))`,
      [institucionId, periodoActualId, usuario?.id || null, persona, cargo, avisoId]
    );
    const cuestionarioId = cuestionario.insertId;

    const valores = [];
    const respondidas = new Set();
    let suma = 0;
    let conteo = 0;
    for (const [preguntaVieja, valor] of respuestasViejas.entries()) {
      const rubro = Math.ceil(preguntaVieja / 5);
      const numero = ((preguntaVieja - 1) % 5) + 1;
      if (rubro > 6) continue;
      const idsRubro = preguntasPorRubro.get(rubro) || [];
      const preguntaId = idsRubro[numero - 1];
      if (!preguntaId || respondidas.has(preguntaId)) continue;
      valores.push([preguntaId, valor]);
      respondidas.add(preguntaId);
      suma += valor;
      conteo += 1;
    }
    const promedio = conteo > 0 ? Math.max(1, Math.min(5, Math.round(suma / conteo))) : 3;
    // Completa los reactivos nuevos que no existían en el respaldo original.
    for (let indice = 0; indice < idsEscala.length; indice += 1) {
      const preguntaId = idsEscala[indice];
      if (respondidas.has(preguntaId)) continue;
      const valor = Math.max(1, Math.min(5, promedio + (indice % 2 === 0 ? 0 : -1)));
      valores.push([preguntaId, valor]);
      respondidas.add(preguntaId);
    }

    for (const [preguntaId, valor] of valores) {
      await cliente.query(
        `INSERT INTO respuestas (cuestionario_id, pregunta_id, valor)
         VALUES (?,?,?)`,
        [cuestionarioId, preguntaId, valor]
      );
    }

    // Respuestas de demostración para el Historial de Evaluación Externa.
    for (const reactivo of reactivosComplementarios) {
      let valorTexto = 'Información de demostración.';
      if (reactivo.tipo === 'opcion') {
        valorTexto = reactivo.opciones[reactivo.id % reactivo.opciones.length] || 'Sí';
      } else if (reactivo.tipo === 'anio') {
        valorTexto = String(2022 + (reactivo.id % 5));
      }
      await cliente.query(
        `INSERT INTO respuestas (cuestionario_id, pregunta_id, valor_texto)
         VALUES (?,?,?)`,
        [cuestionarioId, reactivo.id, valorTexto]
      );
    }

    await cliente.query(
      `INSERT INTO evaluacion_externa
        (cuestionario_id, participacion_previa, anio_participacion, acreditaciones,
         especificacion_acreditacion, comentarios)
       VALUES (?,?,?,?,?,?)`,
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
       VALUES (?,?,?,?,?,'CERRADO', '2025-02-05', ?, '2025-02-01', '2025-05-30')`,
      [
        institucionId,
        periodoAnteriorId,
        usuario?.id || null,
        usuario?.nombre_completo || 'Responsable institucional',
        usuario?.cargo || 'Responsable institucional',
        avisoId
      ]
    );
    const cuestionarioId = cuestionario.insertId;
    for (let indice = 0; indice < idsEscala.length; indice += 1) {
      const base = 2 + ((institucionId + indice) % 3);
      await cliente.query(
        `INSERT INTO respuestas (cuestionario_id, pregunta_id, valor)
         VALUES (?,?,?)`,
        [cuestionarioId, idsEscala[indice], Math.max(1, Math.min(4, base))]
      );
    }
  }

  // Solicitudes de ejemplo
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
       VALUES (?,?,?,?,?,?,?,?,?,?,?,'application/pdf')`,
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
