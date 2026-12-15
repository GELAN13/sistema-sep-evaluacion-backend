/** Consultas SQL de la evaluación institucional. */
module.exports = {
  INSTITUCION: `
    SELECT
      i.id, i.nombre, i.clave_cct, i.campus_plantel, i.municipio, i.localidad,
      s.id AS subsistema_id, s.nombre AS subsistema_nombre, s.region, s.estado,
      s.tipo_control, s.control_detalle
    FROM instituciones i
    JOIN subsistemas s ON s.id = i.subsistema_id
    WHERE i.id = ? AND i.activo = TRUE AND s.activo = TRUE
  `,

  PERIODO_ACTIVO: `
    SELECT * FROM periodos WHERE estado = 'ABIERTO' ORDER BY fecha_apertura DESC LIMIT 1
  `,

  PERIODO_POR_ID: `SELECT * FROM periodos WHERE id = ?`,

  AVISO_ACTIVO: `
    SELECT id, titulo, contenido, version, actualizado_en
    FROM avisos_privacidad
    WHERE activo = TRUE
    ORDER BY actualizado_en DESC
    LIMIT 1
  `,

  CUESTIONARIO: `
    SELECT
      c.*,
      per.nombre AS periodo_nombre, per.estado AS periodo_estado,
      per.fecha_apertura, per.fecha_cierre AS periodo_fecha_cierre
    FROM cuestionarios c
    JOIN periodos per ON per.id = c.periodo_id
    WHERE c.institucion_id = ? AND c.periodo_id = ?
  `,

  CUESTIONARIO_POR_ID: `
    SELECT
      c.*,
      per.nombre AS periodo_nombre, per.estado AS periodo_estado,
      per.fecha_apertura, per.fecha_cierre AS periodo_fecha_cierre
    FROM cuestionarios c
    JOIN periodos per ON per.id = c.periodo_id
    WHERE c.id = ?
  `,

  CREAR_CUESTIONARIO: `
    INSERT INTO cuestionarios
      (institucion_id, periodo_id, usuario_id, persona_responsable, cargo_responsable, estado)
    VALUES (?,?,?,?,?,'EN_CAPTURA')
    ON DUPLICATE KEY UPDATE id = id
  `,

  ACTUALIZAR_AVISO_ACEPTADO: `
    UPDATE cuestionarios
    SET aviso_aceptado_en = UTC_TIMESTAMP(), aviso_id = ?,
        usuario_id = ?, persona_responsable = ?, cargo_responsable = ?,
        actualizado_en = UTC_TIMESTAMP()
    WHERE id = ?
  `,

  ACTUALIZAR_RESPONSABLE: `
    UPDATE cuestionarios
    SET usuario_id = ?, persona_responsable = ?, cargo_responsable = ?, actualizado_en = UTC_TIMESTAMP()
    WHERE id = ?
  `,

  RUBROS_CON_PREGUNTAS: `
    SELECT
      r.id AS rubro_id, r.numero AS rubro_numero, r.nombre AS rubro_nombre,
      r.descripcion AS rubro_descripcion, r.contexto AS rubro_contexto, r.orden,
      r.es_complementario,
      p.id AS pregunta_id, p.numero AS pregunta_numero, p.texto AS pregunta_texto,
      p.tipo_respuesta, p.opciones, p.obligatoria, p.ayuda, p.version
    FROM rubros r
    LEFT JOIN preguntas p ON p.rubro_id = r.id AND p.activo = TRUE
    WHERE r.activo = TRUE
    ORDER BY r.orden ASC, p.numero ASC
  `,

  ESCALA: `
    SELECT valor, descripcion, significado
    FROM niveles_madurez
    ORDER BY valor ASC
  `,

  RESPUESTAS: `
    SELECT pregunta_id, valor, valor_texto, fecha_respuesta
    FROM respuestas
    WHERE cuestionario_id = ?
  `,

  TOTAL_PREGUNTAS: `
    SELECT CAST(COUNT(*) AS SIGNED) AS total FROM preguntas WHERE activo = TRUE
  `,

  TOTAL_OBLIGATORIAS: `
    SELECT CAST(COUNT(*) AS SIGNED) AS total
    FROM preguntas
    WHERE activo = TRUE AND obligatoria = TRUE
  `,

  CONTAR_RESPUESTAS: `
    SELECT CAST(COUNT(*) AS SIGNED) AS respondidas
    FROM respuestas r
    JOIN preguntas p ON p.id = r.pregunta_id AND p.activo = TRUE
    WHERE r.cuestionario_id = ?
  `,

  CONTAR_OBLIGATORIAS_RESPONDIDAS: `
    SELECT CAST(COUNT(*) AS SIGNED) AS respondidas
    FROM respuestas r
    JOIN preguntas p ON p.id = r.pregunta_id AND p.activo = TRUE AND p.obligatoria = TRUE
    WHERE r.cuestionario_id = ?
      AND (
        (r.valor IS NOT NULL AND r.valor BETWEEN 1 AND 5)
        OR (r.valor_texto IS NOT NULL AND TRIM(r.valor_texto) <> '')
      )
  `,

  VALIDAR_PREGUNTAS: `
    SELECT id FROM preguntas WHERE activo = TRUE AND id IN (?)
  `,

  PREGUNTAS_POR_IDS: `
    SELECT id, numero, texto, tipo_respuesta, opciones, obligatoria, rubro_id
    FROM preguntas
    WHERE activo = TRUE AND id IN (?)
  `,

  UPSERT_RESPUESTA: `
    INSERT INTO respuestas (cuestionario_id, pregunta_id, valor, valor_texto)
    VALUES (?,?,?,?)
    ON DUPLICATE KEY UPDATE
      valor = VALUES(valor),
      valor_texto = VALUES(valor_texto),
      fecha_respuesta = UTC_TIMESTAMP()
  `,

  EVALUACION_EXTERNA: `
    SELECT * FROM evaluacion_externa WHERE cuestionario_id = ?
  `,

  UPSERT_EVALUACION_EXTERNA: `
    INSERT INTO evaluacion_externa
      (cuestionario_id, participacion_seaes, participacion_previa, anio_participacion,
       acreditaciones, especificacion_acreditacion, comentarios)
    VALUES (?,?,?,?,?,?,?)
    ON DUPLICATE KEY UPDATE
      participacion_seaes = VALUES(participacion_seaes),
      participacion_previa = VALUES(participacion_previa),
      anio_participacion = VALUES(anio_participacion),
      acreditaciones = VALUES(acreditaciones),
      especificacion_acreditacion = VALUES(especificacion_acreditacion),
      comentarios = VALUES(comentarios),
      actualizado_en = UTC_TIMESTAMP()
  `,

  CERRAR_CUESTIONARIO: `
    UPDATE cuestionarios
    SET estado = 'CERRADO', fecha_cierre = UTC_TIMESTAMP(), actualizado_en = UTC_TIMESTAMP(),
        motivo_reapertura = NULL, reapertura_solicitada_en = NULL
    WHERE id = ?
  `,

  SOLICITAR_REAPERTURA: `
    UPDATE cuestionarios
    SET motivo_reapertura = ?, reapertura_solicitada_en = UTC_TIMESTAMP(), actualizado_en = UTC_TIMESTAMP()
    WHERE id = ? AND estado = 'CERRADO'
  `,

  RESULTADOS_POR_RUBRO: `
    SELECT
      rb.id AS rubro_id, rb.numero, rb.nombre, rb.descripcion, rb.contexto,
      CAST(COUNT(res.id) AS SIGNED) AS total_respuestas,
      CAST(SUM(CASE WHEN res.valor = 1 THEN 1 ELSE 0 END) AS SIGNED) AS nivel_1,
      CAST(SUM(CASE WHEN res.valor = 2 THEN 1 ELSE 0 END) AS SIGNED) AS nivel_2,
      CAST(SUM(CASE WHEN res.valor = 3 THEN 1 ELSE 0 END) AS SIGNED) AS nivel_3,
      CAST(SUM(CASE WHEN res.valor = 4 THEN 1 ELSE 0 END) AS SIGNED) AS nivel_4,
      CAST(SUM(CASE WHEN res.valor = 5 THEN 1 ELSE 0 END) AS SIGNED) AS nivel_5,
      ROUND(AVG(res.valor), 2) AS promedio
    FROM rubros rb
    LEFT JOIN preguntas p ON p.rubro_id = rb.id AND p.activo = TRUE AND p.tipo_respuesta = 'escala'
    LEFT JOIN respuestas res ON res.pregunta_id = p.id AND res.cuestionario_id = ?
    WHERE rb.activo = TRUE AND rb.es_complementario = 0
    GROUP BY rb.id, rb.numero, rb.nombre, rb.descripcion, rb.contexto, rb.orden
    ORDER BY rb.orden ASC, rb.numero ASC
  `,

  RESPUESTAS_DETALLE: `
    SELECT
      rb.numero AS rubro_numero, rb.nombre AS rubro_nombre,
      p.id AS pregunta_id, p.numero AS pregunta_numero, p.texto,
      p.tipo_respuesta, res.valor, res.valor_texto
    FROM respuestas res
    JOIN preguntas p ON p.id = res.pregunta_id
    JOIN rubros rb ON rb.id = p.rubro_id
    WHERE res.cuestionario_id = ?
    ORDER BY rb.orden ASC, p.numero ASC
  `,

  HISTORICO_INSTITUCION: `
    SELECT
      per.id AS periodo_id, per.nombre AS periodo, per.anio, per.numero,
      rb.id AS rubro_id, rb.numero AS rubro_numero, rb.nombre AS rubro_nombre,
      ROUND(AVG(res.valor), 2) AS promedio,
      CAST(COUNT(res.id) AS SIGNED) AS total_respuestas
    FROM cuestionarios c
    JOIN periodos per ON per.id = c.periodo_id
    JOIN respuestas res ON res.cuestionario_id = c.id
    JOIN preguntas p ON p.id = res.pregunta_id
    JOIN rubros rb ON rb.id = p.rubro_id
    WHERE c.institucion_id = ? AND c.estado = 'CERRADO' AND p.activo = TRUE
      AND rb.es_complementario = 0 AND p.tipo_respuesta = 'escala'
    GROUP BY per.id, per.nombre, per.anio, per.numero, rb.id, rb.numero, rb.nombre
    ORDER BY per.anio ASC, per.numero ASC, rb.numero ASC
  `,

  CUESTIONARIO_CERRADO_MAS_RECIENTE: `
    SELECT c.*, per.nombre AS periodo_nombre
    FROM cuestionarios c
    JOIN periodos per ON per.id = c.periodo_id
    WHERE c.institucion_id = ? AND c.estado = 'CERRADO'
    ORDER BY c.fecha_cierre IS NULL, c.fecha_cierre DESC
    LIMIT 1
  `,

  LISTAR_PERIODOS: `
    SELECT id, anio, numero, nombre, estado, fecha_apertura, fecha_cierre
    FROM periodos
    ORDER BY anio DESC, numero DESC
  `,

  PERIODOS_CON_CUESTIONARIO: `
    SELECT
      per.id, per.anio, per.numero, per.nombre, per.estado,
      per.fecha_apertura, per.fecha_cierre,
      c.id AS cuestionario_id, c.estado AS cuestionario_estado,
      c.fecha_cierre AS cuestionario_cierre
    FROM periodos per
    LEFT JOIN cuestionarios c
      ON c.periodo_id = per.id AND c.institucion_id = ?
    ORDER BY per.anio DESC, per.numero DESC
  `,

  PREGUNTAS_ACTIVAS_IDS: `
    SELECT id FROM preguntas WHERE activo = TRUE ORDER BY id
  `,

  INSERTAR_RESPUESTA: `
    INSERT INTO respuestas (cuestionario_id, pregunta_id, valor, valor_texto)
    VALUES (?,?,?,?)
    ON DUPLICATE KEY UPDATE
      valor = VALUES(valor),
      valor_texto = VALUES(valor_texto),
      fecha_respuesta = UTC_TIMESTAMP()
  `,

  REAPERTURA_PENDIENTE: `
    SELECT id FROM cuestionarios
    WHERE id = ? AND reapertura_solicitada_en IS NOT NULL
      AND reapertura_autorizada_en IS NULL AND estado = 'CERRADO'
  `,

  RECHAZAR_REAPERTURA: `
    UPDATE cuestionarios
    SET motivo_reapertura = NULL, reapertura_solicitada_en = NULL, actualizado_en = UTC_TIMESTAMP()
    WHERE id = ? AND estado = 'CERRADO'
  `
};
