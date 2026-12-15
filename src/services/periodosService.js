const db = require('../config/db');
const queries = require('../queries/periodosQueries');
const bitacora = require('./bitacoraService');
const { contextoAuditoria } = require('../middlewares/requestContext');
const { AppError } = require('../utils/AppError');
const { exigirEntero, exigirTexto, textoOpcional, parsearBooleano } = require('../utils/validators');

const ESTADOS = ['PLANEADO', 'ABIERTO', 'CERRADO'];
const TIPOS_RESPUESTA = new Set(['escala', 'opcion', 'anio', 'texto']);

/** Convierte las opciones guardadas (JSON) en una lista legible. */
const normalizarOpciones = (opciones) => {
  if (!opciones) return [];
  if (Array.isArray(opciones)) return opciones.map((opcion) => String(opcion).trim()).filter(Boolean);
  try {
    const parseadas = JSON.parse(opciones);
    if (Array.isArray(parseadas)) {
      return parseadas.map((opcion) => String(opcion).trim()).filter(Boolean);
    }
  } catch {
    // Se admite capturar las opciones como líneas de texto.
  }
  return String(opciones)
    .split(/\r?\n/)
    .map((opcion) => opcion.trim())
    .filter(Boolean);
};

/** Valida y normaliza la configuración de respuesta de un reactivo. */
const configuracionRespuesta = (datos, { requerida = false } = {}) => {
  const tipo = datos.tipo_respuesta
    ? String(datos.tipo_respuesta).trim()
    : requerida
      ? 'escala'
      : null;
  if (tipo && !TIPOS_RESPUESTA.has(tipo)) {
    throw new AppError(400, 'El tipo de respuesta no es válido.', 'TIPO_RESPUESTA_INVALIDO');
  }

  const opciones = datos.opciones !== undefined ? normalizarOpciones(datos.opciones) : null;
  if (tipo === 'opcion' && opciones && opciones.length < 2) {
    throw new AppError(
      400,
      'Un reactivo de opción requiere al menos dos opciones de respuesta.',
      'OPCIONES_INSUFICIENTES'
    );
  }
  if (tipo && tipo !== 'opcion' && tipo !== 'anio' && opciones && opciones.length > 0) {
    throw new AppError(
      400,
      'Solo los reactivos de opción o año admiten un catálogo de opciones.',
      'OPCIONES_NO_APLICAN'
    );
  }

  return {
    tipo,
    opciones: opciones && opciones.length > 0 ? JSON.stringify(opciones) : opciones ? '[]' : null,
    obligatoria:
      datos.obligatoria === undefined ? null : parsearBooleano(datos.obligatoria, 'obligatoria') ? 1 : 0,
    ayuda: datos.ayuda !== undefined ? textoOpcional(datos.ayuda, 'ayuda', { max: 255 }) : null
  };
};

/** Gestión de periodos, avisos e instrumento de evaluación. */
class PeriodosService {
  /** Lista los periodos con su estado. */
  async listar() {
    const { rows } = await db.query(queries.LISTAR);
    return { periodos: rows };
  }

  /** Crea un periodo de evaluación. */
  async crear(datos = {}, adminId) {
    const anio = exigirEntero(datos.anio, 'año', { min: 2000, max: 2100 });
    const numero = exigirEntero(datos.numero, 'número de periodo', { min: 1, max: 4 });
    const nombre = datos.nombre
      ? exigirTexto(datos.nombre, 'nombre del periodo', { min: 4, max: 20 })
      : `${anio}-${numero}`;

    const creado = await db.query(queries.CREAR, [anio, numero, nombre, adminId]);
    const { rows } = await db.query(queries.POR_ID, [creado.insertId]);
    await bitacora.registrar({
      usuarioId: adminId,
      accion: 'PERIODO_CREADO',
      entidad: 'periodos',
      entidadId: rows[0].id,
      detalle: { nombre, anio, numero }
    });
    return { mensaje: 'Periodo creado en estado planeado.', periodo: rows[0] };
  }

  /** Cambia el estado de un periodo. */
  async cambiarEstado(id, estado, adminId) {
    const periodoId = exigirEntero(id, 'periodo', { min: 1 });
    if (!ESTADOS.includes(estado)) {
      throw new AppError(400, 'El estado del periodo no es válido.', 'ESTADO_INVALIDO');
    }

    const periodo = await db.transaccion(async (cliente) => {
      const { rows } = await cliente.query(queries.POR_ID, [periodoId]);
      if (rows.length === 0) {
        throw new AppError(404, 'Periodo no encontrado.', 'PERIODO_NO_ENCONTRADO');
      }
      if (estado === 'ABIERTO') {
        await cliente.query(queries.CERRAR_ABIERTOS, [periodoId]);
      }
      await cliente.query(queries.CAMBIAR_ESTADO, [estado, estado, estado, periodoId]);
      const { rows: actualizado } = await cliente.query(queries.POR_ID, [periodoId]);
      const auditoria = contextoAuditoria();
      await cliente.query(
        `INSERT INTO bitacora (usuario_id, accion, entidad, entidad_id, detalle, ip_origen, user_agent)
         VALUES (?,?,'periodos',?,?,?,?)`,
        [
          adminId,
          estado === 'ABIERTO' ? 'PERIODO_ABIERTO' : 'PERIODO_ESTADO',
          periodoId,
          JSON.stringify({ estado, nombre: rows[0].nombre }),
          auditoria.ip,
          auditoria.userAgent
        ]
      );
      return actualizado[0];
    });

    const mensajes = {
      ABIERTO: 'Periodo abierto. Las instituciones ya pueden capturar su evaluación.',
      CERRADO: 'Periodo cerrado. Los cuestionarios quedan protegidos contra cambios.',
      PLANEADO: 'Periodo marcado como planeado.'
    };
    return { mensaje: mensajes[estado], periodo };
  }

  /** Devuelve el aviso de privacidad vigente. */
  async obtenerAviso() {
    const { rows } = await db.query(queries.AVISO_ACTIVO);
    return { aviso: rows[0] || null };
  }

  /** Publica una nueva versión del aviso. */
  async publicarAviso(datos = {}, adminId) {
    const titulo = exigirTexto(datos.titulo, 'título', { min: 8, max: 180 });
    const contenido = exigirTexto(datos.contenido, 'contenido', { min: 50, max: 30000 });
    const version = datos.version
      ? exigirTexto(datos.version, 'versión', { min: 1, max: 20 })
      : '1.0';

    const aviso = await db.transaccion(async (cliente) => {
      await cliente.query(queries.DESACTIVAR_AVISOS);
      const insertado = await cliente.query(queries.INSERTAR_AVISO, [
        titulo,
        contenido,
        version,
        adminId
      ]);
      const auditoria = contextoAuditoria();
      await cliente.query(
        `INSERT INTO bitacora (usuario_id, accion, entidad, entidad_id, detalle, ip_origen, user_agent)
         VALUES (?,'AVISO_PUBLICADO','avisos_privacidad',?,?,?,?)`,
        [adminId, insertado.insertId, JSON.stringify({ version, titulo }), auditoria.ip, auditoria.userAgent]
      );
      const { rows } = await cliente.query(
        `SELECT id, titulo, contenido, version, actualizado_en
         FROM avisos_privacidad WHERE id = ?`,
        [insertado.insertId]
      );
      return rows[0];
    });

    return { mensaje: 'Aviso de privacidad publicado. Ahora es la versión vigente.', aviso };
  }

  /** Listado del instrumento agrupado por rubro. */
  /** Lista los rubros y preguntas del instrumento. */
  async listarInstrumento() {
    const { rows } = await db.query(queries.INSTRUMENTO);
    const rubros = new Map();
    for (const fila of rows) {
      if (!rubros.has(fila.rubro_id)) {
        rubros.set(fila.rubro_id, {
          id: fila.rubro_id,
          numero: fila.rubro_numero,
          nombre: fila.rubro_nombre,
          descripcion: fila.rubro_descripcion,
          contexto: fila.rubro_contexto || null,
          activo: fila.rubro_activo,
          es_complementario: Boolean(Number(fila.es_complementario)),
          preguntas: []
        });
      }
      if (fila.pregunta_id) {
        rubros.get(fila.rubro_id).preguntas.push({
          id: fila.pregunta_id,
          numero: fila.numero,
          texto: fila.texto,
          tipo_respuesta: fila.tipo_respuesta || 'escala',
          opciones: normalizarOpciones(fila.opciones),
          obligatoria: Boolean(Number(fila.obligatoria)),
          ayuda: fila.ayuda || '',
          version: fila.version,
          activo: fila.pregunta_activa
        });
      }
    }
    return { rubros: [...rubros.values()] };
  }

  /** Agrega una pregunta a un rubro. */
  async agregarPregunta(rubroId, datos = {}, adminId) {
    const id = exigirEntero(rubroId, 'rubro', { min: 1 });
    const texto = exigirTexto(datos.texto, 'texto de la pregunta', { min: 15, max: 1000 });
    const configuracion = configuracionRespuesta(datos, { requerida: true });

    const pregunta = await db.transaccion(async (cliente) => {
      const { rows } = await cliente.query(queries.RUBRO_POR_ID, [id]);
      if (rows.length === 0) {
        throw new AppError(404, 'Rubro no encontrado.', 'RUBRO_NO_ENCONTRADO');
      }
      const { rows: consecutivo } = await cliente.query(queries.SIGUIENTE_NUMERO_PREGUNTA, [id]);
      const numero = consecutivo[0].siguiente;
      const insertada = await cliente.query(queries.INSERTAR_PREGUNTA, [
        id,
        numero,
        texto,
        configuracion.tipo,
        configuracion.opciones,
        configuracion.obligatoria === null ? 1 : configuracion.obligatoria,
        configuracion.ayuda,
        '1.0',
        true
      ]);
      const auditoria = contextoAuditoria();
      await cliente.query(
        `INSERT INTO bitacora (usuario_id, accion, entidad, entidad_id, detalle, ip_origen, user_agent)
         VALUES (?,'PREGUNTA_CREADA','preguntas',?,?,?,?)`,
        [adminId, insertada.insertId, JSON.stringify({ rubro_id: id, numero }), auditoria.ip, auditoria.userAgent]
      );
      const { rows: creada } = await cliente.query(
        'SELECT * FROM preguntas WHERE id = ?',
        [insertada.insertId]
      );
      return creada[0];
    });

    return { mensaje: 'Pregunta agregada al rubro.', pregunta };
  }

  /** Actualiza el texto y la configuración de respuesta de una pregunta. */
  async actualizarPregunta(preguntaId, datos = {}, adminId) {
    const id = exigirEntero(preguntaId, 'pregunta', { min: 1 });
    const texto = datos.texto
      ? exigirTexto(datos.texto, 'texto de la pregunta', { min: 15, max: 1000 })
      : null;
    const configuracion = configuracionRespuesta(datos);
    const activo = parsearBooleano(datos.activo, 'activo');

    const { rows: existentes } = await db.query('SELECT * FROM preguntas WHERE id = ?', [id]);
    if (existentes.length === 0) {
      throw new AppError(404, 'Pregunta no encontrada.', 'PREGUNTA_NO_ENCONTRADA');
    }

    if (configuracion.tipo === 'opcion' && configuracion.opciones === null) {
      const opcionesActuales = normalizarOpciones(existentes[0].opciones);
      if (opcionesActuales.length < 2) {
        throw new AppError(
          400,
          'Un reactivo de opción requiere al menos dos opciones de respuesta.',
          'OPCIONES_INSUFICIENTES'
        );
      }
    }

    await db.query(queries.ACTUALIZAR_PREGUNTA, [
      texto,
      configuracion.tipo,
      configuracion.opciones,
      configuracion.obligatoria,
      configuracion.ayuda,
      activo,
      id
    ]);
    const { rows } = await db.query('SELECT * FROM preguntas WHERE id = ?', [id]);
    await bitacora.registrar({
      usuarioId: adminId,
      accion: 'PREGUNTA_ACTUALIZADA',
      entidad: 'preguntas',
      entidadId: id,
      detalle: { activo, tipo_respuesta: configuracion.tipo }
    });
    return { mensaje: 'Pregunta actualizada.', pregunta: rows[0] };
  }

  /** Devuelve la escala de madurez configurada. */
  async listarEscala() {
    const { rows } = await db.query(queries.ESCALA);
    return { escala: rows };
  }

  /** Actualiza la etiqueta y el significado de un nivel de madurez. */
  async actualizarNivel(valor, datos = {}, adminId) {
    const nivel = exigirEntero(valor, 'nivel de madurez', { min: 1, max: 5 });
    const descripcion = datos.descripcion
      ? exigirTexto(datos.descripcion, 'descripción del nivel', { min: 3, max: 150 })
      : null;
    const significado = datos.significado
      ? exigirTexto(datos.significado, 'significado del nivel', { min: 10, max: 2000 })
      : null;

    const { rows: existentes } = await db.query(
      'SELECT valor FROM niveles_madurez WHERE valor = ?',
      [nivel]
    );
    if (existentes.length === 0) {
      throw new AppError(404, 'Nivel de madurez no encontrado.', 'NIVEL_NO_ENCONTRADO');
    }

    await db.query(queries.ACTUALIZAR_NIVEL, [descripcion, significado, nivel]);
    const { rows } = await db.query(
      'SELECT valor, descripcion, significado FROM niveles_madurez WHERE valor = ?',
      [nivel]
    );
    await bitacora.registrar({
      usuarioId: adminId,
      accion: 'NIVEL_MADUREZ_ACTUALIZADO',
      entidad: 'niveles_madurez',
      entidadId: nivel,
      detalle: { descripcion, significado }
    });
    return { mensaje: 'Nivel de madurez actualizado.', nivel: rows[0] };
  }

  /** Actualiza los datos de un rubro. */
  async actualizarRubro(rubroId, datos = {}, adminId) {
    const id = exigirEntero(rubroId, 'rubro', { min: 1 });
    const nombre = datos.nombre ? exigirTexto(datos.nombre, 'nombre del rubro', { min: 5, max: 180 }) : null;
    const descripcion = datos.descripcion
      ? exigirTexto(datos.descripcion, 'descripción', { min: 10, max: 2000 })
      : null;
    const contexto = datos.contexto
      ? exigirTexto(datos.contexto, 'explicación de la dimensión', { min: 20, max: 4000 })
      : null;
    const activo = parsearBooleano(datos.activo, 'activo');

    const { rows: existentes } = await db.query('SELECT id FROM rubros WHERE id = ?', [id]);
    if (existentes.length === 0) {
      throw new AppError(404, 'Rubro no encontrado.', 'RUBRO_NO_ENCONTRADO');
    }

    await db.query(
      `UPDATE rubros
       SET nombre = COALESCE(?, nombre),
           descripcion = COALESCE(?, descripcion),
           contexto = COALESCE(?, contexto),
           activo = COALESCE(?, activo)
       WHERE id = ?`,
      [nombre, descripcion, contexto, activo, id]
    );
    const { rows } = await db.query('SELECT * FROM rubros WHERE id = ?', [id]);
    await bitacora.registrar({
      usuarioId: adminId,
      accion: 'RUBRO_ACTUALIZADO',
      entidad: 'rubros',
      entidadId: id,
      detalle: { activo }
    });
    return { mensaje: 'Rubro actualizado.', rubro: rows[0] };
  }
}

module.exports = new PeriodosService();
