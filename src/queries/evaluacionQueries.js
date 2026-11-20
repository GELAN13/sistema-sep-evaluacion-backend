/**
 * Consultas del módulo de evaluación.
 *
 * Los filtros de dashboard se implementan con el patrón
 * (? IS NULL OR columna = ?) para enviar siempre el mismo número de
 * parámetros y evitar concatenar SQL. El alcance por rol se fuerza en el
 * servicio, nunca se confía en lo que envía el cliente.
 */
module.exports = {
  OBTENER_CUESTIONARIO_COMPLETO: `
    SELECT
      m.id AS modulo_id,
      m.nombre AS modulo_nombre,
      m.descripcion,
      m.orden,
      p.id AS pregunta_id,
      p.numero_pregunta,
      p.texto_pregunta
    FROM modulos m
    JOIN preguntas p ON p.modulo_id = m.id AND p.activo = TRUE
    ORDER BY m.orden ASC, m.id ASC, p.numero_pregunta ASC
  `,

  OBTENER_RESPUESTAS_INSTITUCION: `
    SELECT pregunta_id, valor, fecha_respuesta
    FROM respuestas
    WHERE institucion_id = ?
  `,

  CONTAR_REACTIVOS_ACTIVOS: `
    SELECT COUNT(*) AS total FROM preguntas WHERE activo = TRUE
  `,

  GUARDAR_RESPUESTA_UPSERT: `
    INSERT INTO respuestas (institucion_id, pregunta_id, valor)
    VALUES (?, ?, ?)
    ON DUPLICATE KEY UPDATE
      valor = ?,
      fecha_respuesta = CURRENT_TIMESTAMP
  `,

  VALIDAR_PREGUNTAS_EXISTENTES: `
    SELECT id
    FROM preguntas
    WHERE activo = TRUE AND id IN (?)
  `,

  OBTENER_PROMEDIOS_INSTITUCION: `
    SELECT
      m.id AS modulo_id,
      m.nombre AS modulo,
      ROUND(AVG(r.valor), 2) AS promedio,
      COUNT(r.id) AS total_respuestas
    FROM modulos m
    LEFT JOIN preguntas p ON p.modulo_id = m.id AND p.activo = TRUE
    LEFT JOIN respuestas r ON r.pregunta_id = p.id AND r.institucion_id = ?
    GROUP BY m.id, m.nombre, m.orden
    ORDER BY m.orden ASC, m.id ASC
  `,

  // Indicadores agregados por módulo con filtros opcionales.
  // El filtro se aplica en una subconsulta para que los 6 módulos siempre se
  // muestren aunque el alcance seleccionado no tenga respuestas.
  OBTENER_INDICADORES_POR_MODULO: `
    SELECT
      m.id AS modulo_id,
      m.nombre AS modulo,
      m.descripcion,
      ROUND(AVG(fr.valor), 2) AS promedio,
      COUNT(DISTINCT fr.institucion_id) AS instituciones_evaluadas,
      COUNT(fr.id) AS total_respuestas
    FROM modulos m
    LEFT JOIN preguntas p ON m.id = p.modulo_id AND p.activo = TRUE
    LEFT JOIN (
      SELECT r.id, r.pregunta_id, r.institucion_id, r.valor
      FROM respuestas r
      JOIN instituciones i ON i.id = r.institucion_id AND i.activo = TRUE
      JOIN subsistemas s ON s.id = i.subsistema_id AND s.activo = TRUE
      WHERE (? IS NULL OR s.tipo_control = ?)
        AND (? IS NULL OR s.control_detalle = ?)
        AND (? IS NULL OR s.region = ?)
        AND (? IS NULL OR i.municipio = ?)
        AND (? IS NULL OR s.id = ?)
        AND (? IS NULL OR i.id = ?)
    ) fr ON fr.pregunta_id = p.id
    GROUP BY m.id, m.nombre, m.descripcion, m.orden
    ORDER BY m.orden ASC, m.id ASC
  `,

  // Promedio general, volumen y cobertura del alcance consultado.
  OBTENER_RESUMEN_DASHBOARD: `
    SELECT
      ROUND(AVG(r.valor), 2) AS promedio_global,
      COUNT(r.id) AS total_respuestas,
      COUNT(DISTINCT r.institucion_id) AS instituciones_evaluadas
    FROM respuestas r
    JOIN instituciones i ON i.id = r.institucion_id AND i.activo = TRUE
    JOIN subsistemas s ON s.id = i.subsistema_id AND s.activo = TRUE
    WHERE (? IS NULL OR s.tipo_control = ?)
      AND (? IS NULL OR s.control_detalle = ?)
      AND (? IS NULL OR s.region = ?)
      AND (? IS NULL OR i.municipio = ?)
      AND (? IS NULL OR s.id = ?)
      AND (? IS NULL OR i.id = ?)
  `,

  OBTENER_DESGLOSE_ENTIDADES: `
    SELECT
      s.id AS subsistema_id,
      s.nombre AS universidad,
      s.estado,
      s.region,
      s.tipo_control,
      s.control_detalle,
      i.id AS institucion_id,
      i.nombre AS facultad_institucion,
      i.municipio,
      i.clave_cct,
      ROUND(AVG(r.valor), 2) AS promedio_general,
      COUNT(r.id) AS total_respuestas,
      (SELECT COUNT(*) FROM preguntas p WHERE p.activo = TRUE) AS total_reactivos,
      ROUND(
        COUNT(r.id) * 100.0 / NULLIF((SELECT COUNT(*) FROM preguntas p WHERE p.activo = TRUE), 0),
        0
      ) AS avance
    FROM instituciones i
    JOIN subsistemas s ON i.subsistema_id = s.id
    LEFT JOIN respuestas r ON i.id = r.institucion_id
    WHERE i.activo = TRUE
      AND s.activo = TRUE
      AND (? IS NULL OR s.tipo_control = ?)
      AND (? IS NULL OR s.control_detalle = ?)
      AND (? IS NULL OR s.id = ?)
      AND (? IS NULL OR i.municipio = ?)
      AND (? IS NULL OR i.id = ?)
      AND (? IS NULL OR s.region = ?)
    GROUP BY
      i.id, i.nombre, i.municipio, i.clave_cct,
      s.id, s.nombre, s.estado, s.region, s.tipo_control, s.control_detalle
    ORDER BY (AVG(r.valor) IS NULL) ASC, AVG(r.valor) DESC, s.nombre ASC, i.nombre ASC
  `,

  // Comparativo por módulo para cada entidad (usado en el panel de universidad).
  OBTENER_COMPARATIVO_POR_ENTIDAD: `
    SELECT
      i.id AS institucion_id,
      i.nombre AS facultad_institucion,
      m.id AS modulo_id,
      m.nombre AS modulo,
      ROUND(AVG(r.valor), 2) AS promedio
    FROM instituciones i
    JOIN subsistemas s ON s.id = i.subsistema_id
    JOIN preguntas p ON p.activo = TRUE
    JOIN modulos m ON m.id = p.modulo_id
    LEFT JOIN respuestas r ON r.pregunta_id = p.id AND r.institucion_id = i.id
    WHERE i.activo = TRUE
      AND s.activo = TRUE
      AND (? IS NULL OR s.id = ?)
      AND (? IS NULL OR i.id = ?)
    GROUP BY i.id, i.nombre, m.id, m.nombre, m.orden
    ORDER BY i.nombre ASC, m.orden ASC
  `
};
