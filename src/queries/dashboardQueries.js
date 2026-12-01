/**
 * Construcción de consultas del tablero.
 *
 * El alcance por rol se resuelve en el servicio y se traduce a filtros fijos.
 * Los nombres de columna provienen de un catálogo interno, nunca del cliente,
 * y los valores siempre viajan como parámetros de PostgreSQL.
 */

const COLUMNAS_FILTRO = {
  tipo_control: 's.tipo_control =',
  control_detalle: 's.control_detalle =',
  region: 's.region =',
  municipio: 'i.municipio =',
  subsistema_id: 's.id =',
  institucion_id: 'i.id ='
};

const construirBase = (periodoId, alcance = {}) => {
  const condiciones = [];
  const parametros = [periodoId];
  let indice = 2;

  for (const [campo, columna] of Object.entries(COLUMNAS_FILTRO)) {
    const valor = alcance[campo];
    if (valor === null || valor === undefined || valor === '') continue;
    condiciones.push(`${columna} $${indice}`);
    parametros.push(valor);
    indice += 1;
  }

  const whereExtra = condiciones.length ? `AND ${condiciones.join(' AND ')}` : '';

  const sql = `
    WITH base AS (
      SELECT
        i.id AS institucion_id,
        i.nombre AS institucion_nombre,
        i.clave_cct,
        i.municipio,
        s.id AS subsistema_id,
        s.nombre AS subsistema_nombre,
        s.region,
        s.tipo_control,
        s.control_detalle,
        CASE
          WHEN s.tipo_control = 'PRIVADA' THEN 'Particular'
          WHEN s.control_detalle ILIKE '%Federal%' THEN 'Federal'
          ELSE 'Estatal'
        END AS sostenimiento,
        c.id AS cuestionario_id,
        c.estado AS cuestionario_estado,
        c.fecha_cierre
      FROM instituciones i
      JOIN subsistemas s ON s.id = i.subsistema_id
      LEFT JOIN cuestionarios c
        ON c.institucion_id = i.id AND c.periodo_id = $1
      WHERE i.activo = TRUE AND s.activo = TRUE
      ${whereExtra}
    )`;

  return { sql, parametros };
};

const CONSULTAS = {
  RESUMEN: `
    SELECT
      COUNT(*)::int AS total_instituciones,
      COUNT(*) FILTER (WHERE cuestionario_estado = 'CERRADO')::int AS respondidas,
      COUNT(*) FILTER (WHERE cuestionario_estado IN ('EN_CAPTURA','ABIERTO','REABIERTO'))::int AS en_proceso,
      COUNT(*) FILTER (WHERE cuestionario_estado IS NULL)::int AS pendientes,
      COUNT(*) FILTER (WHERE sostenimiento = 'Estatal')::int AS total_estatal,
      COUNT(*) FILTER (WHERE sostenimiento = 'Estatal' AND cuestionario_estado = 'CERRADO')::int AS estatal_respondidas,
      COUNT(*) FILTER (WHERE sostenimiento = 'Federal')::int AS total_federal,
      COUNT(*) FILTER (WHERE sostenimiento = 'Federal' AND cuestionario_estado = 'CERRADO')::int AS federal_respondidas,
      COUNT(*) FILTER (WHERE sostenimiento = 'Particular')::int AS total_particular,
      COUNT(*) FILTER (WHERE sostenimiento = 'Particular' AND cuestionario_estado = 'CERRADO')::int AS particular_respondidas,
      (
        SELECT ROUND(AVG(r.valor), 2)
        FROM respuestas r
        JOIN base bb ON bb.cuestionario_id = r.cuestionario_id
        WHERE bb.cuestionario_estado = 'CERRADO'
      ) AS promedio_global,
      (
        SELECT COUNT(*)::int
        FROM respuestas r
        JOIN base bb ON bb.cuestionario_id = r.cuestionario_id
        WHERE bb.cuestionario_estado = 'CERRADO'
      ) AS total_respuestas
    FROM base
  `,

  DISTRIBUCION_RUBROS: `
    SELECT
      rb.id AS rubro_id,
      rb.numero,
      rb.nombre,
      rb.descripcion,
      COUNT(r.valor)::int AS total_respuestas,
      COUNT(*) FILTER (WHERE r.valor = 1)::int AS nivel_1,
      COUNT(*) FILTER (WHERE r.valor = 2)::int AS nivel_2,
      COUNT(*) FILTER (WHERE r.valor = 3)::int AS nivel_3,
      COUNT(*) FILTER (WHERE r.valor = 4)::int AS nivel_4,
      COUNT(*) FILTER (WHERE r.valor = 5)::int AS nivel_5,
      ROUND(AVG(r.valor), 2) AS promedio
    FROM rubros rb
    LEFT JOIN preguntas p ON p.rubro_id = rb.id AND p.activo = TRUE
    LEFT JOIN (
      SELECT res.pregunta_id, res.valor
      FROM respuestas res
      JOIN base b ON b.cuestionario_id = res.cuestionario_id
      WHERE b.cuestionario_estado = 'CERRADO'
    ) r ON r.pregunta_id = p.id
    WHERE rb.activo = TRUE
    GROUP BY rb.id, rb.numero, rb.nombre, rb.descripcion, rb.orden
    ORDER BY rb.orden ASC, rb.numero ASC
  `,

  DESGLOSE_ENTIDADES: `
    SELECT
      b.*,
      COUNT(r.valor)::int AS total_respuestas,
      ROUND(AVG(r.valor), 2) AS promedio_general,
      (SELECT COUNT(*)::int FROM preguntas WHERE activo = TRUE) AS total_reactivos,
      CASE
        WHEN b.cuestionario_id IS NULL THEN 0
        ELSE ROUND(
          COUNT(r.valor) * 100.0 /
          NULLIF((SELECT COUNT(*) FROM preguntas WHERE activo = TRUE), 0),
          0
        )
      END AS avance
    FROM base b
    LEFT JOIN respuestas r ON r.cuestionario_id = b.cuestionario_id
    GROUP BY
      b.institucion_id, b.institucion_nombre, b.clave_cct, b.municipio,
      b.subsistema_id, b.subsistema_nombre, b.region, b.tipo_control,
      b.control_detalle, b.sostenimiento, b.cuestionario_id,
      b.cuestionario_estado, b.fecha_cierre
    ORDER BY (b.cuestionario_estado = 'CERRADO') DESC, AVG(r.valor) DESC NULLS LAST, b.institucion_nombre ASC
  `,

  DISTRIBUCION_PREGUNTAS: `
    SELECT
      rb.id AS rubro_id,
      rb.numero AS rubro_numero,
      rb.nombre AS rubro_nombre,
      p.id AS pregunta_id,
      p.numero AS pregunta_numero,
      p.texto,
      COUNT(r.valor)::int AS total_respuestas,
      COUNT(*) FILTER (WHERE r.valor = 1)::int AS nivel_1,
      COUNT(*) FILTER (WHERE r.valor = 2)::int AS nivel_2,
      COUNT(*) FILTER (WHERE r.valor = 3)::int AS nivel_3,
      COUNT(*) FILTER (WHERE r.valor = 4)::int AS nivel_4,
      COUNT(*) FILTER (WHERE r.valor = 5)::int AS nivel_5,
      ROUND(AVG(r.valor), 2) AS promedio
    FROM preguntas p
    JOIN rubros rb ON rb.id = p.rubro_id
    LEFT JOIN (
      SELECT res.pregunta_id, res.valor
      FROM respuestas res
      JOIN base b ON b.cuestionario_id = res.cuestionario_id
      WHERE b.cuestionario_estado = 'CERRADO'
    ) r ON r.pregunta_id = p.id
    WHERE p.activo = TRUE AND rb.activo = TRUE
    GROUP BY rb.id, rb.numero, rb.nombre, rb.orden, p.id, p.numero, p.texto
    ORDER BY rb.orden ASC, p.numero ASC
  `,

  DISTRIBUCION_NIVELES: `
    SELECT
      n.valor,
      n.descripcion,
      COUNT(r.valor)::int AS total
    FROM niveles_madurez n
    LEFT JOIN (
      SELECT res.valor
      FROM respuestas res
      JOIN base b ON b.cuestionario_id = res.cuestionario_id
      WHERE b.cuestionario_estado = 'CERRADO'
    ) r ON r.valor = n.valor
    GROUP BY n.valor, n.descripcion
    ORDER BY n.valor ASC
  `,

  COMPARATIVO_ENTIDADES: `
    SELECT
      b.institucion_id,
      b.institucion_nombre,
      b.subsistema_nombre,
      rb.id AS rubro_id,
      rb.numero AS rubro_numero,
      rb.nombre AS rubro_nombre,
      ROUND(AVG(r.valor), 2) AS promedio
    FROM base b
    JOIN respuestas r ON r.cuestionario_id = b.cuestionario_id
    JOIN preguntas p ON p.id = r.pregunta_id AND p.activo = TRUE
    JOIN rubros rb ON rb.id = p.rubro_id AND rb.activo = TRUE
    WHERE b.cuestionario_estado = 'CERRADO'
    GROUP BY b.institucion_id, b.institucion_nombre, b.subsistema_nombre,
             rb.id, rb.numero, rb.nombre
    ORDER BY b.institucion_nombre ASC, rb.numero ASC
  `
};

/**
 * Comparativa histórica por periodo para el alcance del usuario.
 * No depende del periodo seleccionado: recorre todos los periodos.
 */
const construirHistorico = (alcance = {}) => {
  const condiciones = [];
  const parametros = [];
  let indice = 1;

  for (const [campo, columna] of Object.entries(COLUMNAS_FILTRO)) {
    const valor = alcance[campo];
    if (valor === null || valor === undefined || valor === '') continue;
    condiciones.push(`AND ${columna} $${indice}`);
    parametros.push(valor);
    indice += 1;
  }

  const filtro = condiciones.join(' ');

  return {
    sql: `
      SELECT
        per.id AS periodo_id,
        per.nombre AS periodo,
        per.anio,
        per.numero,
        per.estado,
        (
          SELECT ROUND(AVG(res.valor), 2)
          FROM respuestas res
          JOIN cuestionarios c ON c.id = res.cuestionario_id
          JOIN instituciones i ON i.id = c.institucion_id
          JOIN subsistemas s ON s.id = i.subsistema_id
          WHERE c.periodo_id = per.id
            AND c.estado = 'CERRADO'
            ${filtro}
        ) AS promedio,
        (
          SELECT COUNT(*)::int
          FROM respuestas res
          JOIN cuestionarios c ON c.id = res.cuestionario_id
          JOIN instituciones i ON i.id = c.institucion_id
          JOIN subsistemas s ON s.id = i.subsistema_id
          WHERE c.periodo_id = per.id
            AND c.estado = 'CERRADO'
            ${filtro}
        ) AS total_respuestas
      FROM periodos per
      ORDER BY per.anio ASC, per.numero ASC
    `,
    parametros
  };
};

module.exports = { construirBase, construirHistorico, CONSULTAS, COLUMNAS_FILTRO };
