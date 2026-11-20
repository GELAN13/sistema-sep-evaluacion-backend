const db = require('../config/db');
const queries = require('../queries/evaluacionQueries');
const { AppError } = require('../utils/AppError');
const {
  ROLES,
  parsearEnteroPositivo,
  parsearTextoFiltro
} = require('../utils/validators');

const leerFiltroId = (valor, campo) => {
  if (Array.isArray(valor)) {
    throw new AppError(400, `El filtro ${campo} no es válido.`, 'FILTRO_INVALIDO');
  }
  return parsearEnteroPositivo(valor, campo);
};

const leerFiltroTexto = (valor, campo) => {
  if (Array.isArray(valor)) {
    throw new AppError(400, `El filtro ${campo} no es válido.`, 'FILTRO_INVALIDO');
  }
  return parsearTextoFiltro(valor, campo);
};

class EvaluacionService {
  /**
   * Devuelve los 6 módulos con sus 5 preguntas y las respuestas previamente
   * guardadas por la institución, además del avance del cuestionario.
   */
  async obtenerCuestionarioConRespuestas(institucionId) {
    if (!institucionId) {
      throw new AppError(
        403,
        'La cuenta no está vinculada a una institución educativa.',
        'SIN_INSTITUCION'
      );
    }

    const [filasResult, respuestasResult, totalResult] = await Promise.all([
      db.query(queries.OBTENER_CUESTIONARIO_COMPLETO),
      db.query(queries.OBTENER_RESPUESTAS_INSTITUCION, [institucionId]),
      db.query(queries.CONTAR_REACTIVOS_ACTIVOS)
    ]);

    const filas = filasResult[0];
    const respuestas = respuestasResult[0];
    const totalReactivos = totalResult[0][0]?.total || 0;

    const mapaRespuestas = new Map();
    respuestas.forEach((r) => mapaRespuestas.set(r.pregunta_id, r.valor));

    const modulosMap = new Map();
    filas.forEach((fila) => {
      if (!modulosMap.has(fila.modulo_id)) {
        modulosMap.set(fila.modulo_id, {
          id: fila.modulo_id,
          nombre: fila.modulo_nombre,
          descripcion: fila.descripcion,
          preguntas: []
        });
      }
      modulosMap.get(fila.modulo_id).preguntas.push({
        id: fila.pregunta_id,
        numero: fila.numero_pregunta,
        texto: fila.texto_pregunta,
        valor: mapaRespuestas.get(fila.pregunta_id) || null
      });
    });

    const modulos = Array.from(modulosMap.values());
    const respondidas = respuestas.length;

    return {
      modulos,
      progreso: {
        respondidas,
        total: totalReactivos,
        porcentaje: totalReactivos > 0 ? Math.round((respondidas / totalReactivos) * 100) : 0,
        ultima_actualizacion:
          respuestas.length > 0
            ? respuestas.reduce(
                (max, r) => (r.fecha_respuesta > max ? r.fecha_respuesta : max),
                respuestas[0].fecha_respuesta
              )
            : null
      }
    };
  }

  /**
   * Guarda o actualiza respuestas en una transacción. La institución siempre
   * se toma del token, nunca del cuerpo de la petición.
   */
  async guardarRespuestas(institucionId, listaRespuestas) {
    if (!institucionId) {
      throw new AppError(
        403,
        'Solo una institución puede registrar respuestas.',
        'SIN_INSTITUCION'
      );
    }
    if (!Array.isArray(listaRespuestas) || listaRespuestas.length === 0) {
      throw new AppError(400, 'Debe enviar al menos una respuesta.', 'SIN_RESPUESTAS');
    }
    if (listaRespuestas.length > 30) {
      throw new AppError(400, 'El cuestionario tiene un máximo de 30 reactivos.', 'DEMASIADAS_RESPUESTAS');
    }

    const idsVistos = new Set();
    const normalizadas = listaRespuestas.map((item, indice) => {
      const preguntaId = Number(item?.pregunta_id);
      const valor = Number(item?.valor);

      if (!Number.isInteger(preguntaId) || preguntaId <= 0) {
        throw new AppError(
          400,
          `La respuesta ${indice + 1} tiene un identificador de pregunta inválido.`,
          'RESPUESTA_INVALIDA'
        );
      }
      if (!Number.isInteger(valor) || valor < 1 || valor > 5) {
        throw new AppError(
          400,
          `El valor de la pregunta ${preguntaId} debe estar entre 1 y 5.`,
          'VALOR_INVALIDO'
        );
      }
      if (idsVistos.has(preguntaId)) {
        throw new AppError(
          400,
          `La pregunta ${preguntaId} está repetida en el envío.`,
          'PREGUNTA_DUPLICADA'
        );
      }

      idsVistos.add(preguntaId);
      return { pregunta_id: preguntaId, valor };
    });

    const ids = normalizadas.map((r) => r.pregunta_id);
    const [existentes] = await db.query(queries.VALIDAR_PREGUNTAS_EXISTENTES, [ids]);
    if (existentes.length !== ids.length) {
      throw new AppError(
        400,
        'Una o más preguntas no existen o están inactivas.',
        'PREGUNTA_INEXISTENTE'
      );
    }

    const conexion = await db.getConnection();
    try {
      await conexion.beginTransaction();

      for (const respuesta of normalizadas) {
        await conexion.query(queries.GUARDAR_RESPUESTA_UPSERT, [
          institucionId,
          respuesta.pregunta_id,
          respuesta.valor,
          respuesta.valor
        ]);
      }

      await conexion.commit();
    } catch (error) {
      await conexion.rollback();
      throw error;
    } finally {
      conexion.release();
    }

    const [conteo] = await db.query(
      'SELECT COUNT(*) AS respondidas FROM respuestas WHERE institucion_id = ?',
      [institucionId]
    );
    const [total] = await db.query(queries.CONTAR_REACTIVOS_ACTIVOS);
    const respondidas = conteo[0].respondidas;
    const totalReactivos = total[0].total;

    return {
      mensaje: 'Evaluación guardada correctamente.',
      guardadas: normalizadas.length,
      progreso: {
        respondidas,
        total: totalReactivos,
        porcentaje: totalReactivos > 0 ? Math.round((respondidas / totalReactivos) * 100) : 0
      }
    };
  }

  /**
   * Resuelve el alcance de datos permitido según el rol autenticado.
   * Un usuario de subsistema solo puede ver su universidad y uno de
   * institución solo su propia facultad, aunque manipule los query params.
   */
  resolverAlcance(usuario, filtros = {}) {
    let tipoControl = leerFiltroTexto(filtros.tipo_control, 'tipo_control');
    let controlDetalle = leerFiltroTexto(filtros.control_detalle, 'control_detalle');
    let region = leerFiltroTexto(filtros.region, 'region');
    let municipio = leerFiltroTexto(filtros.municipio, 'municipio');
    let subsistemaId = leerFiltroId(filtros.subsistema_id, 'subsistema_id');
    let institucionId = leerFiltroId(filtros.institucion_id, 'institucion_id');

    if (usuario.rol === ROLES.SUBSISTEMA) {
      if (!usuario.subsistema_id) {
        throw new AppError(403, 'La cuenta no está vinculada a un subsistema.', 'SIN_SUBSISTEMA');
      }
      subsistemaId = usuario.subsistema_id;
      tipoControl = null;
      controlDetalle = null;
      region = null;
    }

    if (usuario.rol === ROLES.INSTITUCION) {
      if (!usuario.institucion_id) {
        throw new AppError(403, 'La cuenta no está vinculada a una institución.', 'SIN_INSTITUCION');
      }
      institucionId = usuario.institucion_id;
      subsistemaId = usuario.subsistema_id;
      tipoControl = null;
      controlDetalle = null;
      region = null;
      municipio = null;
    }

    return { tipoControl, controlDetalle, region, municipio, subsistemaId, institucionId };
  }

  async obtenerDashboard(usuario, filtros = {}) {
    const alcance = this.resolverAlcance(usuario, filtros);

    const parametros = [
      alcance.tipoControl,
      alcance.tipoControl,
      alcance.controlDetalle,
      alcance.controlDetalle,
      alcance.region,
      alcance.region,
      alcance.municipio,
      alcance.municipio,
      alcance.subsistemaId,
      alcance.subsistemaId,
      alcance.institucionId,
      alcance.institucionId
    ];

    const [indicadoresResult, resumenResult, reactivosResult] = await Promise.all([
      db.query(queries.OBTENER_INDICADORES_POR_MODULO, parametros),
      db.query(queries.OBTENER_RESUMEN_DASHBOARD, parametros),
      db.query(queries.CONTAR_REACTIVOS_ACTIVOS)
    ]);

    const indicadoresModulos = indicadoresResult[0];
    const resumenFila = resumenResult[0][0] || {};
    const totalReactivos = reactivosResult[0][0]?.total || 0;

    const esInstitucion = usuario.rol === ROLES.INSTITUCION;
    const desgloseEntidades = [];
    const comparativoEntidades = [];

    if (!esInstitucion) {
      const [desglose] = await db.query(queries.OBTENER_DESGLOSE_ENTIDADES, [
        alcance.tipoControl,
        alcance.tipoControl,
        alcance.controlDetalle,
        alcance.controlDetalle,
        alcance.subsistemaId,
        alcance.subsistemaId,
        alcance.municipio,
        alcance.municipio,
        alcance.institucionId,
        alcance.institucionId,
        alcance.region,
        alcance.region
      ]);
      desgloseEntidades.push(...desglose);

      const [comparativo] = await db.query(queries.OBTENER_COMPARATIVO_POR_ENTIDAD, [
        alcance.subsistemaId,
        alcance.subsistemaId,
        alcance.institucionId,
        alcance.institucionId
      ]);

      const entidadesMap = new Map();
      comparativo.forEach((fila) => {
        if (!entidadesMap.has(fila.institucion_id)) {
          entidadesMap.set(fila.institucion_id, {
            institucion_id: fila.institucion_id,
            facultad_institucion: fila.facultad_institucion,
            modulos: {}
          });
        }
        entidadesMap.get(fila.institucion_id).modulos[fila.modulo_id] = fila.promedio;
      });
      comparativoEntidades.push(...entidadesMap.values());
    }

    const totalInstituciones = esInstitucion ? 1 : desgloseEntidades.length;
    const totalRespuestas = Number(resumenFila.total_respuestas || 0);
    const institucionesEvaluadas = Number(resumenFila.instituciones_evaluadas || 0);
    const avanceGlobal =
      totalInstituciones > 0 && totalReactivos > 0
        ? Math.round((totalRespuestas / (totalInstituciones * totalReactivos)) * 100)
        : 0;

    return {
      resumen: {
        promedio_global: resumenFila.promedio_global ?? null,
        total_respuestas: totalRespuestas,
        instituciones_evaluadas: institucionesEvaluadas,
        total_instituciones: totalInstituciones,
        total_reactivos: totalReactivos,
        avance_global: Math.min(avanceGlobal, 100)
      },
      alcance,
      indicadoresModulos,
      desgloseEntidades,
      comparativoEntidades
    };
  }
}

module.exports = new EvaluacionService();
