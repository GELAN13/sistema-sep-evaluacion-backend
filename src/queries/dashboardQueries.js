// Consultas del tablero: el alcance por rol se resuelve en el servicio.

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

  for (const [campo, columna] of Object.entries(COLUMNAS_FILTRO)) {
    const valor = alcance[campo];
    if (valor === null || valor === undefined || valor === '') continue;
    condiciones.push(`${columna} ?`);
    parametros.push(valor);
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
          WHEN s.control_detalle LIKE '%Federal%' THEN 'Federal'
          ELSE 'Estatal'
        END AS sostenimiento,
        c.id AS cuestionario_id,
        c.estado AS cuestionario_estado,
        c.fecha_cierre
      FROM instituciones i
      JOIN subsistemas s ON s.id = i.subsistema_id
      LEFT JOIN cuestionarios c
        ON c.institucion_id = i.id AND c.periodo_id = ?
      WHERE i.activo = TRUE AND s.activo = TRUE
      ${whereExtra}
    )`;

  return { sql, parametros };
};

const CONSULTAS = {
  RESUMEN: `
    SELECT
      CAST(COUNT(*) AS SIGNED) AS total_instituciones,
      CAST(SUM(CASE WHEN cuestionario_estado = 'CERRADO' THEN 1 ELSE 0 END) AS SIGNED) AS respondidas,
      CAST(SUM(CASE WHEN cuestionario_estado IN ('EN_CAPTURA','ABIERTO','REABIERTO') THEN 1 ELSE 0 END) AS SIGNED) AS en_proceso,
      CAST(SUM(CASE WHEN cuestionario_estado IS NULL THEN 1 ELSE 0 END) AS SIGNED) AS pendientes,
      CAST(SUM(CASE WHEN sostenimiento = 'Estatal' THEN 1 ELSE 0 END) AS SIGNED) AS total_estatal,
      CAST(SUM(CASE WHEN sostenimiento = 'Estatal' AND cuestionario_estado = 'CERRADO' THEN 1 ELSE 0 END) AS SIGNED) AS estatal_respondidas,
      CAST(SUM(CASE WHEN sostenimiento = 'Federal' THEN 1 ELSE 0 END) AS SIGNED) AS total_federal,
      CAST(SUM(CASE WHEN sostenimiento = 'Federal' AND cuestionario_estado = 'CERRADO' THEN 1 ELSE 0 END) AS SIGNED) AS federal_respondidas,
      CAST(SUM(CASE WHEN sostenimiento = 'Particular' THEN 1 ELSE 0 END) AS SIGNED) AS total_particular,
      CAST(SUM(CASE WHEN sostenimiento = 'Particular' AND cuestionario_estado = 'CERRADO' THEN 1 ELSE 0 END) AS SIGNED) AS particular_respondidas,
      (
        SELECT ROUND(AVG(r.valor), 2)
        FROM respuestas r
        JOIN base bb ON bb.cuestionario_id = r.cuestionario_id
        WHERE bb.cuestionario_estado = 'CERRADO' AND r.valor IS NOT NULL
      ) AS promedio_global,
      (
        SELECT CAST(COUNT(*) AS SIGNED)
        FROM respuestas r
        JOIN base bb ON bb.cuestionario_id = r.cuestionario_id
        WHERE bb.cuestionario_estado = 'CERRADO' AND r.valor IS NOT NULL
      ) AS total_respuestas
    FROM base
  `,

  DISTRIBUCION_RUBROS: `
    SELECT
      rb.id AS rubro_id,
      rb.numero,
      rb.nombre,
      rb.descripcion,
      CAST(COUNT(r.valor) AS SIGNED) AS total_respuestas,
      CAST(SUM(CASE WHEN r.valor = 1 THEN 1 ELSE 0 END) AS SIGNED) AS nivel_1,
      CAST(SUM(CASE WHEN r.valor = 2 THEN 1 ELSE 0 END) AS SIGNED) AS nivel_2,
      CAST(SUM(CASE WHEN r.valor = 3 THEN 1 ELSE 0 END) AS SIGNED) AS nivel_3,
      CAST(SUM(CASE WHEN r.valor = 4 THEN 1 ELSE 0 END) AS SIGNED) AS nivel_4,
      CAST(SUM(CASE WHEN r.valor = 5 THEN 1 ELSE 0 END) AS SIGNED) AS nivel_5,
      ROUND(AVG(r.valor), 2) AS promedio
    FROM rubros rb
    LEFT JOIN preguntas p ON p.rubro_id = rb.id AND p.activo = TRUE AND p.tipo_respuesta = 'escala'
    LEFT JOIN (
      SELECT res.pregunta_id, res.valor
      FROM respuestas res
      JOIN base b ON b.cuestionario_id = res.cuestionario_id
      WHERE b.cuestionario_estado = 'CERRADO'
    ) r ON r.pregunta_id = p.id
    WHERE rb.activo = TRUE AND rb.es_complementario = 0
    GROUP BY rb.id, rb.numero, rb.nombre, rb.descripcion, rb.orden
    ORDER BY rb.orden ASC, rb.numero ASC
  `,

  DESGLOSE_ENTIDADES: `
    SELECT
      b.institucion_id,
      b.institucion_nombre,
      b.clave_cct,
      b.municipio,
      b.subsistema_id,
      b.subsistema_nombre,
      b.region,
      b.tipo_control,
      b.control_detalle,
      b.sostenimiento,
      b.cuestionario_id,
      b.cuestionario_estado,
      b.fecha_cierre,
      CAST(COUNT(r.valor) AS SIGNED) AS total_respuestas,
      ROUND(AVG(r.valor), 2) AS promedio_general,
      (SELECT CAST(COUNT(*) AS SIGNED) FROM preguntas WHERE activo = TRUE AND tipo_respuesta = 'escala') AS total_reactivos,
      CASE
        WHEN b.cuestionario_id IS NULL THEN 0
        ELSE ROUND(
          COUNT(r.valor) * 100.0 /
          NULLIF((SELECT COUNT(*) FROM preguntas WHERE activo = TRUE AND tipo_respuesta = 'escala'), 0),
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
    ORDER BY (b.cuestionario_estado = 'CERRADO') DESC, AVG(r.valor) IS NULL, AVG(r.valor) DESC, b.institucion_nombre ASC
  `,

  DISTRIBUCION_PREGUNTAS: `
    SELECT
      rb.id AS rubro_id,
      rb.numero AS rubro_numero,
      rb.nombre AS rubro_nombre,
      p.id AS pregunta_id,
      p.numero AS pregunta_numero,
      p.texto,
      CAST(COUNT(r.valor) AS SIGNED) AS total_respuestas,
      CAST(SUM(CASE WHEN r.valor = 1 THEN 1 ELSE 0 END) AS SIGNED) AS nivel_1,
      CAST(SUM(CASE WHEN r.valor = 2 THEN 1 ELSE 0 END) AS SIGNED) AS nivel_2,
      CAST(SUM(CASE WHEN r.valor = 3 THEN 1 ELSE 0 END) AS SIGNED) AS nivel_3,
      CAST(SUM(CASE WHEN r.valor = 4 THEN 1 ELSE 0 END) AS SIGNED) AS nivel_4,
      CAST(SUM(CASE WHEN r.valor = 5 THEN 1 ELSE 0 END) AS SIGNED) AS nivel_5,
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
      AND p.tipo_respuesta = 'escala' AND rb.es_complementario = 0
    GROUP BY rb.id, rb.numero, rb.nombre, rb.orden, p.id, p.numero, p.texto
    ORDER BY rb.orden ASC, p.numero ASC
  `,

  DISTRIBUCION_NIVELES: `
    SELECT
      n.valor,
      n.descripcion,
      CAST(COUNT(r.valor) AS SIGNED) AS total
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
      AND p.tipo_respuesta = 'escala' AND rb.es_complementario = 0
    GROUP BY b.institucion_id, b.institucion_nombre, b.subsistema_nombre,
             rb.id, rb.numero, rb.nombre
    ORDER BY b.institucion_nombre ASC, rb.numero ASC
  `,

  EXTERNA_GLOBAL: `
    SELECT
      p.id AS pregunta_id, p.numero, p.texto, p.tipo_respuesta,
      r.valor_texto,
      CAST(COUNT(*) AS SIGNED) AS total
    FROM base b
    JOIN respuestas r ON r.cuestionario_id = b.cuestionario_id
    JOIN preguntas p ON p.id = r.pregunta_id AND p.activo = TRUE
    JOIN rubros rb ON rb.id = p.rubro_id AND rb.es_complementario = 1
    WHERE b.cuestionario_estado = 'CERRADO'
      AND r.valor_texto IS NOT NULL AND TRIM(r.valor_texto) <> ''
    GROUP BY p.id, p.numero, p.texto, p.tipo_respuesta, r.valor_texto
    ORDER BY p.numero ASC, total DESC
  `,

  EXTERNA_POR_REGION: `
    SELECT
      b.region, p.id AS pregunta_id, p.numero, p.texto, p.tipo_respuesta,
      r.valor_texto,
      CAST(COUNT(*) AS SIGNED) AS total
    FROM base b
    JOIN respuestas r ON r.cuestionario_id = b.cuestionario_id
    JOIN preguntas p ON p.id = r.pregunta_id AND p.activo = TRUE
    JOIN rubros rb ON rb.id = p.rubro_id AND rb.es_complementario = 1
    WHERE b.cuestionario_estado = 'CERRADO'
      AND r.valor_texto IS NOT NULL AND TRIM(r.valor_texto) <> ''
    GROUP BY b.region, p.id, p.numero, p.texto, p.tipo_respuesta, r.valor_texto
    ORDER BY b.region ASC, p.numero ASC, total DESC
  `,

  EXTERNA_POR_INSTITUCION: `
    SELECT
      b.institucion_id, b.institucion_nombre, b.region,
      p.id AS pregunta_id, p.numero, p.texto, p.tipo_respuesta,
      r.valor_texto
    FROM base b
    JOIN respuestas r ON r.cuestionario_id = b.cuestionario_id
    JOIN preguntas p ON p.id = r.pregunta_id AND p.activo = TRUE
    JOIN rubros rb ON rb.id = p.rubro_id AND rb.es_complementario = 1
    WHERE b.cuestionario_estado = 'CERRADO'
      AND r.valor_texto IS NOT NULL AND TRIM(r.valor_texto) <> ''
    ORDER BY b.institucion_nombre ASC, p.numero ASC
  `
};

// Comparativa histórica: recorre todos los periodos, sin el filtro actual.
const construirHistorico = (alcance = {}) => {
  const condiciones = [];
  const parametros = [];

  for (const [campo, columna] of Object.entries(COLUMNAS_FILTRO)) {
    const valor = alcance[campo];
    if (valor === null || valor === undefined || valor === '') continue;
    condiciones.push(`AND ${columna} ?`);
    parametros.push(valor);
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
            AND res.valor IS NOT NULL
            ${filtro}
        ) AS promedio,
        (
          SELECT CAST(COUNT(*) AS SIGNED)
          FROM respuestas res
          JOIN cuestionarios c ON c.id = res.cuestionario_id
          JOIN instituciones i ON i.id = c.institucion_id
          JOIN subsistemas s ON s.id = i.subsistema_id
          WHERE c.periodo_id = per.id
            AND c.estado = 'CERRADO'
            AND res.valor IS NOT NULL
            ${filtro}
        ) AS total_respuestas
      FROM periodos per
      ORDER BY per.anio ASC, per.numero ASC
    `,
    // El filtro se repite por cada subconsulta y MySQL usa marcadores posicionales.
    parametros: [...parametros, ...parametros]
  };
};

module.exports = { construirBase, construirHistorico, CONSULTAS, COLUMNAS_FILTRO };
