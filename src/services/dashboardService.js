const db = require('../config/db');
const evaluacionQueries = require('../queries/evaluacionQueries');
const dashboardQueries = require('../queries/dashboardQueries');
const { AppError } = require('../utils/AppError');
const { ROLES } = require('../config/constants');
const {
  parsearEnteroPositivo,
  parsearTextoFiltro,
  exigirEntero
} = require('../utils/validators');

const leerTexto = (valor, campo) => {
  if (Array.isArray(valor)) {
    throw new AppError(400, `El filtro ${campo} no es válido.`, 'FILTRO_INVALIDO');
  }
  return parsearTextoFiltro(valor, campo, 100);
};

/** Indicadores del tablero según el rol del usuario. */
class DashboardService {
  /** Determina el periodo solicitado o el vigente. */
  async resolverPeriodo(periodoId) {
    if (periodoId) {
      const id = exigirEntero(periodoId, 'periodo', { min: 1 });
      const { rows } = await db.query(evaluacionQueries.PERIODO_POR_ID, [id]);
      if (rows.length === 0) {
        throw new AppError(404, 'Periodo no encontrado.', 'PERIODO_NO_ENCONTRADO');
      }
      return rows[0];
    }
    const { rows: abiertos } = await db.query(evaluacionQueries.PERIODO_ACTIVO);
    if (abiertos.length > 0) return abiertos[0];
    const { rows } = await db.query(
      'SELECT * FROM periodos ORDER BY anio DESC, numero DESC LIMIT 1'
    );
    if (rows.length === 0) {
      throw new AppError(404, 'No hay periodos configurados.', 'SIN_PERIODOS');
    }
    return rows[0];
  }

  resolverAlcance(usuario, filtros = {}) {
    const alcance = {
      tipo_control: leerTexto(filtros.tipo_control, 'tipo_control'),
      control_detalle: leerTexto(filtros.control_detalle, 'control_detalle'),
      region: leerTexto(filtros.region, 'región'),
      municipio: leerTexto(filtros.municipio, 'municipio'),
      subsistema_id: parsearEnteroPositivo(filtros.subsistema_id, 'subsistema'),
      institucion_id: parsearEnteroPositivo(filtros.institucion_id, 'institución')
    };

    if (usuario.rol === ROLES.SUBSISTEMA) {
      if (!usuario.subsistema_id) {
        throw new AppError(403, 'La cuenta no está vinculada a un subsistema.', 'SIN_SUBSISTEMA');
      }
      alcance.subsistema_id = usuario.subsistema_id;
      alcance.tipo_control = null;
      alcance.control_detalle = null;
      alcance.region = null;
      alcance.municipio = null;
    }

    if (usuario.rol === ROLES.INSTITUCION) {
      if (!usuario.institucion_id) {
        throw new AppError(403, 'La cuenta no está vinculada a una institución.', 'SIN_INSTITUCION');
      }
      alcance.institucion_id = usuario.institucion_id;
      alcance.subsistema_id = usuario.subsistema_id;
      alcance.tipo_control = null;
      alcance.control_detalle = null;
      alcance.region = null;
      alcance.municipio = null;
    }

    return alcance;
  }

  esInstitucion(usuario) {
    return usuario.rol === ROLES.INSTITUCION;
  }

  /** Calcula los indicadores del tablero con los filtros recibidos. */
  async obtener(usuario, filtros = {}) {
    const periodo = await this.resolverPeriodo(filtros.periodo_id);
    const alcance = this.resolverAlcance(usuario, filtros);
    const { sql: base, parametros } = dashboardQueries.construirBase(periodo.id, alcance);
    const { CONSULTAS } = dashboardQueries;

    const [
      { rows: resumen },
      { rows: rubros },
      { rows: niveles },
      { rows: preguntas },
      { rows: desglose },
      { rows: comparativo },
      { rows: externaGlobal },
      { rows: externaRegion },
      { rows: externaInstitucion }
    ] = await Promise.all([
      db.query(`${base} ${CONSULTAS.RESUMEN}`, parametros),
      db.query(`${base} ${CONSULTAS.DISTRIBUCION_RUBROS}`, parametros),
      db.query(`${base} ${CONSULTAS.DISTRIBUCION_NIVELES}`, parametros),
      db.query(`${base} ${CONSULTAS.DISTRIBUCION_PREGUNTAS}`, parametros),
      db.query(`${base} ${CONSULTAS.DESGLOSE_ENTIDADES}`, parametros),
      db.query(`${base} ${CONSULTAS.COMPARATIVO_ENTIDADES}`, parametros),
      db.query(`${base} ${CONSULTAS.EXTERNA_GLOBAL}`, parametros),
      db.query(`${base} ${CONSULTAS.EXTERNA_POR_REGION}`, parametros),
      db.query(`${base} ${CONSULTAS.EXTERNA_POR_INSTITUCION}`, parametros)
    ]);

    const historicoSql = dashboardQueries.construirHistorico(alcance);
    const { rows: historico } = await db.query(historicoSql.sql, historicoSql.parametros);

    const { rows: periodos } = await db.query(evaluacionQueries.LISTAR_PERIODOS);

    const resumenFila = resumen[0] || {};
    const totalReactivos = preguntas.length;
    const totalInstituciones = Number(resumenFila.total_instituciones || 0);
    const totalRespuestas = Number(resumenFila.total_respuestas || 0);
    const institucionesEvaluadas = Number(resumenFila.respondidas || 0);

    const avanceGlobal =
      totalInstituciones > 0 && totalReactivos > 0
        ? Math.min(
            100,
            Math.round((totalRespuestas / (totalInstituciones * totalReactivos)) * 100)
          )
        : 0;

    const indicadoresModulos = rubros.map((rubro) => ({
      modulo_id: rubro.rubro_id,
      modulo: rubro.nombre,
      rubro_id: rubro.rubro_id,
      rubro_numero: rubro.numero,
      rubro_nombre: rubro.nombre,
      descripcion: rubro.descripcion,
      promedio: rubro.promedio,
      total_respuestas: rubro.total_respuestas,
      nivel_1: rubro.nivel_1,
      nivel_2: rubro.nivel_2,
      nivel_3: rubro.nivel_3,
      nivel_4: rubro.nivel_4,
      nivel_5: rubro.nivel_5
    }));

    const entidades = desglose.map((entidad) => ({
      ...entidad,
      universidad: entidad.subsistema_nombre,
      facultad_institucion: entidad.institucion_nombre
    }));

    const entidadesMap = new Map();
    comparativo.forEach((fila) => {
      if (!entidadesMap.has(fila.institucion_id)) {
        entidadesMap.set(fila.institucion_id, {
          institucion_id: fila.institucion_id,
          facultad_institucion: fila.institucion_nombre,
          universidad: fila.subsistema_nombre,
          modulos: {}
        });
      }
      entidadesMap.get(fila.institucion_id).modulos[fila.rubro_id] = fila.promedio;
    });

    const agruparExterna = (filas) => {
      const mapa = new Map();
      filas.forEach((fila) => {
        if (!mapa.has(fila.pregunta_id)) {
          mapa.set(fila.pregunta_id, {
            pregunta_id: fila.pregunta_id,
            numero: fila.numero,
            texto: fila.texto,
            tipo_respuesta: fila.tipo_respuesta,
            respuestas: []
          });
        }
        mapa.get(fila.pregunta_id).respuestas.push({
          valor: fila.valor_texto,
          total: Number(fila.total || 0)
        });
      });
      return [...mapa.values()];
    };

    const regionesMap = new Map();
    externaRegion.forEach((fila) => {
      if (!regionesMap.has(fila.region)) regionesMap.set(fila.region, []);
      regionesMap.get(fila.region).push(fila);
    });

    const institucionesMap = new Map();
    externaInstitucion.forEach((fila) => {
      if (!institucionesMap.has(fila.institucion_id)) {
        institucionesMap.set(fila.institucion_id, {
          institucion_id: fila.institucion_id,
          institucion_nombre: fila.institucion_nombre,
          region: fila.region,
          respuestas: []
        });
      }
      institucionesMap.get(fila.institucion_id).respuestas.push({
        pregunta_id: fila.pregunta_id,
        numero: fila.numero,
        texto: fila.texto,
        tipo_respuesta: fila.tipo_respuesta,
        valor: fila.valor_texto
      });
    });

    const evaluacionExterna = {
      global: agruparExterna(externaGlobal),
      porRegion: [...regionesMap.entries()]
        .map(([region, filas]) => ({ region, preguntas: agruparExterna(filas) }))
        .sort((a, b) => String(a.region).localeCompare(String(b.region), 'es')),
      porInstitucion: [...institucionesMap.values()].sort((a, b) =>
        String(a.institucion_nombre).localeCompare(String(b.institucion_nombre), 'es')
      )
    };

    return {
      periodo,
      periodos,
      alcance,
      resumen: {
        promedio_global: resumenFila.promedio_global ?? null,
        total_respuestas: totalRespuestas,
        instituciones_evaluadas: institucionesEvaluadas,
        total_instituciones: totalInstituciones,
        total_reactivos: totalReactivos,
        avance_global: avanceGlobal,
        pendientes: Number(resumenFila.pendientes || 0),
        en_proceso: Number(resumenFila.en_proceso || 0)
      },
      indicadoresModulos,
      distribucionNiveles: niveles.map((nivel) => ({
        valor: nivel.valor,
        etiqueta: nivel.descripcion,
        total: nivel.total
      })),
      distribucionPreguntas: preguntas.map((pregunta) => ({
        rubro_id: pregunta.rubro_id,
        rubro_numero: pregunta.rubro_numero,
        rubro_nombre: pregunta.rubro_nombre,
        pregunta_id: pregunta.pregunta_id,
        pregunta_numero: pregunta.pregunta_numero,
        texto: pregunta.texto,
        promedio: pregunta.promedio,
        total_respuestas: pregunta.total_respuestas,
        niveles: {
          1: pregunta.nivel_1,
          2: pregunta.nivel_2,
          3: pregunta.nivel_3,
          4: pregunta.nivel_4,
          5: pregunta.nivel_5
        }
      })),
      desgloseEntidades: entidades,
      comparativoEntidades: [...entidadesMap.values()],
      evaluacionExterna,
      historico
    };
  }
}

module.exports = new DashboardService();
