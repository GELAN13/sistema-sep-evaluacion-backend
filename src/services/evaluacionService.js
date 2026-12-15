const db = require('../config/db');
const queries = require('../queries/evaluacionQueries');
const bitacora = require('./bitacoraService');
const { AppError } = require('../utils/AppError');
const { ROLES, ESCALA } = require('../config/constants');
const {
  exigirEntero,
  exigirTexto,
  parsearBooleano
} = require('../utils/validators');

const TIPOS_RESPUESTA = new Set(['escala', 'opcion', 'anio', 'texto']);

/** Convierte las opciones guardadas (JSON o texto) en un arreglo legible. */
const normalizarOpciones = (opciones) => {
  if (!opciones) return [];
  if (Array.isArray(opciones)) return opciones.map((opcion) => String(opcion));
  try {
    const parseadas = JSON.parse(opciones);
    if (Array.isArray(parseadas)) return parseadas.map((opcion) => String(opcion));
  } catch {
    // Las opciones también pueden capturarse como una lista separada por líneas.
  }
  return String(opciones)
    .split(/\r?\n/)
    .map((opcion) => opcion.trim())
    .filter(Boolean);
};

/** Identificador válido para cualquier reactivo del instrumento. */
const identificadorPregunta = (item, indice) => {
  const preguntaId = Number(item?.pregunta_id);
  if (!Number.isInteger(preguntaId) || preguntaId <= 0) {
    throw new AppError(
      400,
      `La respuesta ${indice + 1} tiene un identificador de pregunta inválido.`,
      'RESPUESTA_INVALIDA'
    );
  }
  return preguntaId;
};

/** Normaliza y valida una respuesta según el tipo configurado del reactivo. */
const respuestaSegunTipo = (item, pregunta) => {
  const tipo = TIPOS_RESPUESTA.has(pregunta.tipo_respuesta) ? pregunta.tipo_respuesta : 'escala';
  const preguntaId = Number(pregunta.id);
  const obligatoria = Boolean(Number(pregunta.obligatoria));

  if (tipo === 'escala') {
    const valor = Number(item?.valor);
    if (!Number.isInteger(valor) || valor < 1 || valor > 5) {
      throw new AppError(
        400,
        `El valor del reactivo ${pregunta.numero} debe ser un entero entre 1 y 5.`,
        'VALOR_INVALIDO'
      );
    }
    return { pregunta_id: preguntaId, valor, valor_texto: null };
  }

  const texto = String(item?.valor_texto ?? item?.valor ?? '').trim();
  if (!texto) {
    if (obligatoria) {
      throw new AppError(
        400,
        `El reactivo ${pregunta.numero} es obligatorio y no puede quedar vacío.`,
        'RESPUESTA_OBLIGATORIA'
      );
    }
    return null;
  }

  if (tipo === 'opcion') {
    const opciones = normalizarOpciones(pregunta.opciones);
    if (opciones.length > 0 && !opciones.includes(texto)) {
      throw new AppError(
        400,
        `La opción seleccionada en el reactivo ${pregunta.numero} no es válida.`,
        'OPCION_INVALIDA'
      );
    }
  }

  if (tipo === 'anio') {
    const anio = Number(texto);
    const anioMaximo = new Date().getFullYear() + 1;
    if (!Number.isInteger(anio) || anio < 1900 || anio > anioMaximo) {
      throw new AppError(
        400,
        `El año del reactivo ${pregunta.numero} no es válido.`,
        'ANIO_INVALIDO'
      );
    }
  }

  if (texto.length > 2000) {
    throw new AppError(
      400,
      `La respuesta del reactivo ${pregunta.numero} excede 2000 caracteres.`,
      'RESPUESTA_LARGA'
    );
  }

  return { pregunta_id: preguntaId, valor: null, valor_texto: texto };
};

/** Flujo de evaluación institucional: aviso, captura, cierre y resultados. */
class EvaluacionService {
  /** Devuelve los datos de la institución del usuario. */
  async perfilInstitucion(usuario) {
    if (!usuario?.institucion_id) {
      throw new AppError(
        403,
        'La cuenta no está vinculada a una institución educativa.',
        'SIN_INSTITUCION'
      );
    }
    const { rows } = await db.query(queries.INSTITUCION, [usuario.institucion_id]);
    if (rows.length === 0) {
      throw new AppError(404, 'La institución no existe o está inactiva.', 'INSTITUCION_NO_ENCONTRADA');
    }
    return rows[0];
  }

  /** Determina el periodo solicitado o el vigente. */
  async resolverPeriodo(periodoId) {
    if (periodoId) {
      const id = exigirEntero(periodoId, 'periodo', { min: 1 });
      const { rows } = await db.query(queries.PERIODO_POR_ID, [id]);
      if (rows.length === 0) {
        throw new AppError(404, 'Periodo no encontrado.', 'PERIODO_NO_ENCONTRADO');
      }
      return rows[0];
    }

    const { rows: abiertos } = await db.query(queries.PERIODO_ACTIVO);
    if (abiertos.length > 0) return abiertos[0];

    const { rows } = await db.query(
      'SELECT * FROM periodos ORDER BY anio DESC, numero DESC LIMIT 1'
    );
    if (rows.length === 0) {
      throw new AppError(
        404,
        'Aún no hay periodos de evaluación configurados por la SEV.',
        'SIN_PERIODOS'
      );
    }
    return rows[0];
  }

  /** Devuelve el cuestionario con las respuestas guardadas. */
  async obtenerCuestionario(usuario, periodoId) {
    const institucion = await this.perfilInstitucion(usuario);
    const periodo = await this.resolverPeriodo(periodoId);

    const [{ rows: existentes }, { rows: periodos }, { rows: avisos }] = await Promise.all([
      db.query(queries.CUESTIONARIO, [institucion.id, periodo.id]),
      db.query(queries.PERIODOS_CON_CUESTIONARIO, [institucion.id]),
      db.query(queries.AVISO_ACTIVO)
    ]);

    let cuestionario = existentes[0] || null;

    if (!cuestionario && periodo.estado === 'ABIERTO') {
      const creado = await db.query(queries.CREAR_CUESTIONARIO, [
        institucion.id,
        periodo.id,
        usuario.id,
        `${usuario.titulo || ''} ${usuario.nombre_completo}`.trim(),
        usuario.cargo || 'Responsable institucional'
      ]);
      if (creado.insertId) {
        const { rows: nuevo } = await db.query(queries.CUESTIONARIO, [institucion.id, periodo.id]);
        cuestionario = nuevo[0] || null;
        await bitacora.registrar({
          usuarioId: usuario.id,
          accion: 'CUESTIONARIO_INICIADO',
          entidad: 'cuestionarios',
          entidadId: cuestionario?.id,
          detalle: { periodo: periodo.nombre }
        });
      }
    }

    const estado = cuestionario?.estado || 'SIN_INICIAR';
    const cerrado = estado === 'CERRADO';
    const periodoAbierto = periodo.estado === 'ABIERTO';
    const puedeEditar = Boolean(
      cuestionario && !cerrado && (periodoAbierto || estado === 'REABIERTO')
    );

    const [
      { rows: filas },
      { rows: respuestas },
      { rows: total },
      { rows: obligatorias },
      { rows: externa }
    ] = await Promise.all([
      db.query(queries.RUBROS_CON_PREGUNTAS),
      cuestionario
        ? db.query(queries.RESPUESTAS, [cuestionario.id])
        : Promise.resolve({ rows: [] }),
      db.query(queries.TOTAL_PREGUNTAS),
      cuestionario
        ? db.query(queries.CONTAR_OBLIGATORIAS_RESPONDIDAS, [cuestionario.id])
        : Promise.resolve({ rows: [{ respondidas: 0 }] }),
      cuestionario
        ? db.query(queries.EVALUACION_EXTERNA, [cuestionario.id])
        : Promise.resolve({ rows: [] })
    ]);

    const mapa = new Map(
      respuestas.map((r) => [
        r.pregunta_id,
        {
          valor: r.valor === null || r.valor === undefined ? null : Number(r.valor),
          texto: r.valor_texto ?? null
        }
      ])
    );
    const rubros = new Map();
    for (const fila of filas) {
      if (!rubros.has(fila.rubro_id)) {
        rubros.set(fila.rubro_id, {
          id: fila.rubro_id,
          numero: fila.rubro_numero,
          nombre: fila.rubro_nombre,
          descripcion: fila.rubro_descripcion,
          contexto: fila.rubro_contexto || null,
          es_complementario: Boolean(Number(fila.es_complementario)),
          preguntas: []
        });
      }
      if (fila.pregunta_id) {
        const guardada = mapa.get(fila.pregunta_id);
        rubros.get(fila.rubro_id).preguntas.push({
          id: fila.pregunta_id,
          numero: fila.pregunta_numero,
          texto: fila.pregunta_texto,
          tipo_respuesta: fila.tipo_respuesta || 'escala',
          opciones: normalizarOpciones(fila.opciones),
          obligatoria: Boolean(Number(fila.obligatoria)),
          ayuda: fila.ayuda || null,
          version: fila.version,
          valor: guardada?.valor ?? null,
          valor_texto: guardada?.texto ?? null
        });
      }
    }

    const totalReactivos = Number(total[0]?.total || 0);
    const respondidas = respuestas.length;

    const { rows: totalObligatorias } = await db.query(queries.TOTAL_OBLIGATORIAS);
    const obligatoriasTotal = Number(totalObligatorias[0]?.total || 0);
    const obligatoriasRespondidas = Number(obligatorias[0]?.respondidas || 0);

    // La escala de madurez se administra desde la base de datos para que sus
    // etiquetas y significados puedan actualizarse sin tocar el código.
    const escalaConsultada = await Promise.resolve(db.query(queries.ESCALA)).catch(() => null);

    return {
      institucion,
      periodo,
      periodos,
      escala:
        escalaConsultada?.rows?.length > 0
          ? escalaConsultada.rows
          : ESCALA.map((nivel) => ({ ...nivel })),
      aviso: avisos[0] || null,
      aviso_aceptado: Boolean(cuestionario?.aviso_aceptado_en),
      cuestionario: cuestionario
        ? {
            id: cuestionario.id,
            estado: cuestionario.estado,
            fecha_inicio: cuestionario.fecha_inicio,
            fecha_cierre: cuestionario.fecha_cierre,
            motivo_reapertura: cuestionario.motivo_reapertura,
            reapertura_solicitada_en: cuestionario.reapertura_solicitada_en,
            veces_reaperturado: cuestionario.veces_reaperturado,
            persona_responsable: cuestionario.persona_responsable,
            cargo_responsable: cuestionario.cargo_responsable
          }
        : null,
      rubros: [...rubros.values()],
      evaluacion_externa: externa[0] || null,
      progreso: {
        respondidas,
        total: totalReactivos,
        porcentaje: totalReactivos > 0 ? Math.round((respondidas / totalReactivos) * 100) : 0,
        obligatorias_respondidas: obligatoriasRespondidas,
        obligatorias_total: obligatoriasTotal,
        completo: obligatoriasTotal > 0 && obligatoriasRespondidas >= obligatoriasTotal
      },
      puede_editar: puedeEditar,
      cerrado
    };
  }

  /** Registra la aceptación del aviso de privacidad. */
  async aceptarAviso(usuario, { aviso_id: avisoId }) {
    const institucion = await this.perfilInstitucion(usuario);
    const { rows: abiertos } = await db.query(queries.PERIODO_ACTIVO);
    if (abiertos.length === 0) {
      throw new AppError(409, 'No hay un periodo de evaluación abierto.', 'PERIODO_NO_ABIERTO');
    }
    const periodo = abiertos[0];
    const { rows } = await db.query(queries.CUESTIONARIO, [institucion.id, periodo.id]);
    let cuestionario = rows[0];

    if (!cuestionario) {
      await db.query(queries.CREAR_CUESTIONARIO, [
        institucion.id,
        periodo.id,
        usuario.id,
        `${usuario.titulo || ''} ${usuario.nombre_completo}`.trim(),
        usuario.cargo || 'Responsable institucional'
      ]);
      const { rows: nuevo } = await db.query(queries.CUESTIONARIO, [institucion.id, periodo.id]);
      cuestionario = nuevo[0];
      if (!cuestionario) {
        throw new AppError(409, 'No fue posible iniciar el cuestionario.', 'CUESTIONARIO_EXISTENTE');
      }
    }

    if (cuestionario.estado === 'CERRADO') {
      throw new AppError(409, 'El cuestionario está cerrado.', 'CUESTIONARIO_CERRADO');
    }

    let idAviso = avisoId ? exigirEntero(avisoId, 'aviso', { min: 1 }) : null;
    if (!idAviso) {
      const { rows: avisos } = await db.query(queries.AVISO_ACTIVO);
      idAviso = avisos[0]?.id || null;
    }

    await db.query(queries.ACTUALIZAR_AVISO_ACEPTADO, [
      idAviso,
      usuario.id,
      `${usuario.titulo || ''} ${usuario.nombre_completo}`.trim(),
      usuario.cargo || 'Responsable institucional',
      cuestionario.id
    ]);
    const { rows: actualizado } = await db.query(queries.CUESTIONARIO_POR_ID, [cuestionario.id]);

    await bitacora.registrar({
      usuarioId: usuario.id,
      accion: 'AVISO_ACEPTADO',
      entidad: 'cuestionarios',
      entidadId: cuestionario.id,
      detalle: { aviso_id: idAviso }
    });

    return { mensaje: 'Aviso de privacidad aceptado. Puede iniciar la captura.', cuestionario: actualizado[0] };
  }

  /** Guarda o actualiza las respuestas del cuestionario. */
  async guardarRespuestas(usuario, respuestas) {
    const institucion = await this.perfilInstitucion(usuario);
    const { rows: abiertos } = await db.query(queries.PERIODO_ACTIVO);
    const periodo = abiertos[0] || (await this.resolverPeriodo());

    const { rows } = await db.query(queries.CUESTIONARIO, [institucion.id, periodo.id]);
    const cuestionario = rows[0];
    if (!cuestionario) {
      throw new AppError(409, 'Primero acepte el aviso de privacidad.', 'SIN_CUESTIONARIO');
    }
    if (!cuestionario.aviso_aceptado_en) {
      throw new AppError(409, 'Debe aceptar el aviso de privacidad antes de responder.', 'AVISO_NO_ACEPTADO');
    }
    if (cuestionario.estado === 'CERRADO') {
      throw new AppError(409, 'El cuestionario está cerrado y no admite cambios.', 'CUESTIONARIO_CERRADO');
    }
    if (periodo.estado !== 'ABIERTO' && cuestionario.estado !== 'REABIERTO') {
      throw new AppError(409, 'El periodo de evaluación no está abierto.', 'PERIODO_NO_ABIERTO');
    }

    if (!Array.isArray(respuestas) || respuestas.length === 0) {
      throw new AppError(400, 'Debe enviar al menos una respuesta.', 'SIN_RESPUESTAS');
    }
    if (respuestas.length > 60) {
      throw new AppError(400, 'El instrumento tiene un máximo de 60 reactivos.', 'DEMASIADAS_RESPUESTAS');
    }

    const vistos = new Set();
    const ids = respuestas.map((item, indice) => {
      const preguntaId = identificadorPregunta(item, indice);
      if (vistos.has(preguntaId)) {
        throw new AppError(
          400,
          `La pregunta ${preguntaId} está repetida en el envío.`,
          'PREGUNTA_DUPLICADA'
        );
      }
      vistos.add(preguntaId);
      return preguntaId;
    });

    const { rows: preguntas } = await db.query(queries.PREGUNTAS_POR_IDS, [ids]);
    if (preguntas.length !== ids.length) {
      throw new AppError(
        400,
        'Una o más preguntas no existen o están inactivas.',
        'PREGUNTA_INEXISTENTE'
      );
    }

    const porId = new Map(preguntas.map((pregunta) => [Number(pregunta.id), pregunta]));
    const normalizadas = respuestas
      .map((item, indice) => respuestaSegunTipo(item, porId.get(ids[indice])))
      .filter(Boolean);

    if (normalizadas.length === 0) {
      throw new AppError(400, 'Debe enviar al menos una respuesta con contenido.', 'SIN_RESPUESTAS');
    }

    await db.transaccion(async (cliente) => {
      for (const respuesta of normalizadas) {
        await cliente.query(queries.UPSERT_RESPUESTA, [
          cuestionario.id,
          respuesta.pregunta_id,
          respuesta.valor,
          respuesta.valor_texto
        ]);
      }
      if (cuestionario.estado === 'EN_CAPTURA') {
        await cliente.query(
          "UPDATE cuestionarios SET estado = 'ABIERTO', actualizado_en = UTC_TIMESTAMP() WHERE id = ?",
          [cuestionario.id]
        );
      }
    });

    const [{ rows: conteo }, { rows: total }, { rows: obligatorias }, { rows: totalObligatorias }] =
      await Promise.all([
        db.query(queries.CONTAR_RESPUESTAS, [cuestionario.id]),
        db.query(queries.TOTAL_PREGUNTAS),
        db.query(queries.CONTAR_OBLIGATORIAS_RESPONDIDAS, [cuestionario.id]),
        db.query(queries.TOTAL_OBLIGATORIAS)
      ]);
    const respondidas = conteo[0].respondidas;
    const totalReactivos = total[0].total;
    const obligatoriasTotal = Number(totalObligatorias[0]?.total || 0);
    const obligatoriasRespondidas = Number(obligatorias[0]?.respondidas || 0);

    return {
      mensaje: 'Avance guardado correctamente.',
      guardadas: normalizadas.length,
      progreso: {
        respondidas,
        total: totalReactivos,
        porcentaje: totalReactivos > 0 ? Math.round((respondidas / totalReactivos) * 100) : 0,
        obligatorias_respondidas: obligatoriasRespondidas,
        obligatorias_total: obligatoriasTotal,
        completo: obligatoriasTotal > 0 && obligatoriasRespondidas >= obligatoriasTotal
      }
    };
  }

  /** Registra la evaluación externa de una institución. */
  async guardarEvaluacionExterna(usuario, datos = {}) {
    const institucion = await this.perfilInstitucion(usuario);
    const periodo = await this.resolverPeriodo(datos.periodo_id);
    const { rows } = await db.query(queries.CUESTIONARIO, [institucion.id, periodo.id]);
    const cuestionario = rows[0];

    if (!cuestionario) {
      throw new AppError(409, 'Primero acepte el aviso de privacidad.', 'SIN_CUESTIONARIO');
    }
    if (cuestionario.estado === 'CERRADO') {
      throw new AppError(409, 'El cuestionario está cerrado.', 'CUESTIONARIO_CERRADO');
    }
    if (periodo.estado !== 'ABIERTO' && cuestionario.estado !== 'REABIERTO') {
      throw new AppError(409, 'El periodo de evaluación no está abierto.', 'PERIODO_NO_ABIERTO');
    }

    const participacion = parsearBooleano(datos.participacion_previa, 'participación previa');
    const acreditaciones = parsearBooleano(datos.acreditaciones, 'acreditaciones');
    let anio = null;
    if (participacion) {
      anio = exigirEntero(datos.anio_participacion, 'año de participación', {
        min: 1950,
        max: new Date().getFullYear()
      });
    }
    const especificacion = acreditaciones
      ? exigirTexto(datos.especificacion_acreditacion, 'especificación de la acreditación', {
          min: 10,
          max: 1000
        })
      : null;
    const comentarios = datos.comentarios
      ? exigirTexto(datos.comentarios, 'comentarios', { min: 5, max: 2000 })
      : null;

    await db.query(queries.UPSERT_EVALUACION_EXTERNA, [
      cuestionario.id,
      participacion === true,
      anio,
      acreditaciones === true,
      especificacion,
      comentarios
    ]);
    const { rows: externa } = await db.query(queries.EVALUACION_EXTERNA, [cuestionario.id]);

    await bitacora.registrar({
      usuarioId: usuario.id,
      accion: 'EVALUACION_EXTERNA_GUARDADA',
      entidad: 'evaluacion_externa',
      entidadId: externa[0].id,
      detalle: { cuestionario_id: cuestionario.id }
    });

    return { mensaje: 'Información de evaluación externa guardada.', evaluacion_externa: externa[0] };
  }

  /** Cierra el cuestionario y lo deja inmutable. */
  async cerrarCuestionario(usuario, periodoId) {
    const institucion = await this.perfilInstitucion(usuario);
    const periodo = await this.resolverPeriodo(periodoId);
    const { rows } = await db.query(queries.CUESTIONARIO, [institucion.id, periodo.id]);
    const cuestionario = rows[0];

    if (!cuestionario) {
      throw new AppError(404, 'No hay cuestionario iniciado.', 'SIN_CUESTIONARIO');
    }
    if (cuestionario.estado === 'CERRADO') {
      throw new AppError(409, 'El cuestionario ya está cerrado.', 'CUESTIONARIO_CERRADO');
    }
    if (!cuestionario.aviso_aceptado_en) {
      throw new AppError(409, 'Debe aceptar el aviso de privacidad.', 'AVISO_NO_ACEPTADO');
    }

    const [{ rows: conteo }, { rows: totalObligatorias }] = await Promise.all([
      db.query(queries.CONTAR_OBLIGATORIAS_RESPONDIDAS, [cuestionario.id]),
      db.query(queries.TOTAL_OBLIGATORIAS)
    ]);
    const respondidas = Number(conteo[0]?.respondidas || 0);
    const totalReactivos = Number(totalObligatorias[0]?.total || 0);

    if (totalReactivos > 0 && respondidas < totalReactivos) {
      throw new AppError(
        400,
        `No es posible cerrar: faltan ${totalReactivos - respondidas} de ${totalReactivos} reactivos obligatorios por responder.`,
        'CUESTIONARIO_INCOMPLETO'
      );
    }

    await db.query(queries.CERRAR_CUESTIONARIO, [cuestionario.id]);
    const { rows: cerrado } = await db.query(queries.CUESTIONARIO_POR_ID, [cuestionario.id]);
    await bitacora.registrar({
      usuarioId: usuario.id,
      accion: 'CUESTIONARIO_CERRADO',
      entidad: 'cuestionarios',
      entidadId: cuestionario.id,
      detalle: { periodo: periodo.nombre, respondidas }
    });

    return {
      mensaje:
        'Evaluación cerrada correctamente. A partir de este momento el cuestionario es inmutable; para modificarlo deberá solicitar una reapertura.',
      cuestionario: cerrado[0]
    };
  }

  /** Crea una solicitud de reapertura del cuestionario. */
  async solicitarReapertura(usuario, { motivo, periodo_id: periodoId }) {
    const institucion = await this.perfilInstitucion(usuario);
    const texto = exigirTexto(motivo, 'motivo de reapertura', { min: 15, max: 1000 });

    let cuestionario;
    if (periodoId) {
      const periodo = await this.resolverPeriodo(periodoId);
      const { rows } = await db.query(queries.CUESTIONARIO, [institucion.id, periodo.id]);
      cuestionario = rows[0];
      if (!cuestionario) {
        throw new AppError(404, 'No hay un cuestionario para el periodo seleccionado.', 'SIN_CUESTIONARIO');
      }
      if (cuestionario.estado !== 'CERRADO') {
        throw new AppError(
          409,
          'Solo puede solicitar la reapertura de un cuestionario cerrado.',
          'CUESTIONARIO_NO_CERRADO'
        );
      }
    } else {
      const { rows } = await db.query(queries.CUESTIONARIO_CERRADO_MAS_RECIENTE, [institucion.id]);
      cuestionario = rows[0];
    }

    if (!cuestionario) {
      throw new AppError(404, 'No hay un cuestionario cerrado para reabrir.', 'SIN_CUESTIONARIO_CERRADO');
    }

    const { rows: pendiente } = await db.query(queries.REAPERTURA_PENDIENTE, [cuestionario.id]);
    if (pendiente.length > 0) {
      throw new AppError(409, 'Ya existe una solicitud de reapertura pendiente.', 'REAPERTURA_PENDIENTE');
    }

    await db.query(queries.SOLICITAR_REAPERTURA, [texto, cuestionario.id]);
    const { rows: actualizado } = await db.query(queries.CUESTIONARIO_POR_ID, [cuestionario.id]);
    await bitacora.registrar({
      usuarioId: usuario.id,
      accion: 'REAPERTURA_SOLICITADA',
      entidad: 'cuestionarios',
      entidadId: cuestionario.id,
      detalle: { periodo: cuestionario.periodo_nombre, motivo: texto }
    });

    return {
      mensaje: 'Solicitud de reapertura enviada a la SEV. Recibirá una notificación por correo.',
      cuestionario: actualizado[0]
    };
  }

  /** Devuelve los resultados del cuestionario. */
  async resultados(usuario, periodoId) {
    const institucion = await this.perfilInstitucion(usuario);
    const periodo = await this.resolverPeriodo(periodoId);
    const { rows } = await db.query(queries.CUESTIONARIO, [institucion.id, periodo.id]);
    const cuestionario = rows[0];

    if (!cuestionario) {
      return {
        institucion,
        periodo,
        cuestionario: null,
        resultados: [],
        respuestas: [],
        evaluacion_externa: null,
        historico: []
      };
    }

    const [{ rows: resultados }, { rows: respuestas }, { rows: externa }, { rows: historico }] =
      await Promise.all([
        db.query(queries.RESULTADOS_POR_RUBRO, [cuestionario.id]),
        db.query(queries.RESPUESTAS_DETALLE, [cuestionario.id]),
        db.query(queries.EVALUACION_EXTERNA, [cuestionario.id]),
        db.query(queries.HISTORICO_INSTITUCION, [institucion.id])
      ]);

    return {
      institucion,
      periodo,
      cuestionario,
      resultados,
      respuestas,
      evaluacion_externa: externa[0] || null,
      historico
    };
  }

  /** Devuelve el histórico de evaluaciones de la institución. */
  async historico(usuario) {
    const institucion = await this.perfilInstitucion(usuario);
    const [{ rows: periodos }, { rows: historico }] = await Promise.all([
      db.query(queries.PERIODOS_CON_CUESTIONARIO, [institucion.id]),
      db.query(queries.HISTORICO_INSTITUCION, [institucion.id])
    ]);
    return { institucion, periodos, historico };
  }
}

module.exports = new EvaluacionService();
