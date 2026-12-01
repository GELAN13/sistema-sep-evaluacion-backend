module.exports = {
  INSTITUCION: `
    SELECT
      i.id, i.nombre, i.clave_cct, i.campus_plantel, i.municipio, i.localidad,
      s.id AS subsistema_id, s.nombre AS subsistema_nombre, s.region, s.estado,
      s.tipo_control, s.control_detalle
    FROM instituciones i
    JOIN subsistemas s ON s.id = i.subsistema_id
    WHERE i.id = $1 AND i.activo = TRUE AND s.activo = TRUE
  `,

  PERIODO_ACTIVO: `
    SELECT * FROM periodos WHERE estado = 'ABIERTO' ORDER BY fecha_apertura DESC LIMIT 1
  `,

  PERIODO_POR_ID: `SELECT * FROM periodos WHERE id = $1`,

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
    WHERE c.institucion_id = $1 AND c.periodo_id = $2
  `,

  CREAR_CUESTIONARIO: `
    INSERT INTO cuestionarios
      (institucion_id, periodo_id, usuario_id, persona_responsable, cargo_responsable, estado)
    VALUES ($1,$2,$3,$4,$5,'EN_CAPTURA')
    ON CONFLICT (institucion_id, periodo_id) DO NOTHING
    RETURNING id
  `,

  ACTUALIZAR_AVISO_ACEPTADO: `
    UPDATE cuestionarios
    SET aviso_aceptado_en = NOW(), aviso_id = $2,
        usuario_id = $3, persona_responsable = $4, cargo_responsable = $5,
        actualizado_en = NOW()
    WHERE id = $1
    RETURNING *
  `,

  ACTUALIZAR_RESPONSABLE: `
    UPDATE cuestionarios
    SET usuario_id = $2, persona_responsable = $3, cargo_responsable = $4, actualizado_en = NOW()
    WHERE id = $1
  `,

  RUBROS_CON_PREGUNTAS: `
    SELECT
      r.id AS rubro_id, r.numero AS rubro_numero, r.nombre AS rubro_nombre,
      r.descripcion AS rubro_descripcion, r.orden,
      p.id AS pregunta_id, p.numero AS pregunta_numero, p.texto AS pregunta_texto, p.version
    FROM rubros r
    LEFT JOIN preguntas p ON p.rubro_id = r.id AND p.activo = TRUE
    WHERE r.activo = TRUE
    ORDER BY r.orden ASC, p.numero ASC
  `,

  RESPUESTAS: `
    SELECT pregunta_id, valor, fecha_respuesta
    FROM respuestas
    WHERE cuestionario_id = $1
  `,

  TOTAL_PREGUNTAS: `
    SELECT COUNT(*)::int AS total FROM preguntas WHERE activo = TRUE
  `,

  CONTAR_RESPUESTAS: `
    SELECT COUNT(*)::int AS respondidas FROM respuestas WHERE cuestionario_id = $1
  `,

  VALIDAR_PREGUNTAS: `
    SELECT id FROM preguntas WHERE activo = TRUE AND id = ANY($1::int[])
  `,

  UPSERT_RESPUESTA: `
    INSERT INTO respuestas (cuestionario_id, pregunta_id, valor)
    VALUES ($1,$2,$3)
    ON CONFLICT (cuestionario_id, pregunta_id)
    DO UPDATE SET valor = EXCLUDED.valor, fecha_respuesta = NOW()
  `,

  EVALUACION_EXTERNA: `
    SELECT * FROM evaluacion_externa WHERE cuestionario_id = $1
  `,

  UPSERT_EVALUACION_EXTERNA: `
    INSERT INTO evaluacion_externa
      (cuestionario_id, participacion_previa, anio_participacion, acreditaciones,
       especificacion_acreditacion, comentarios)
    VALUES ($1,$2,$3,$4,$5,$6)
    ON CONFLICT (cuestionario_id) DO UPDATE SET
      participacion_previa = EXCLUDED.participacion_previa,
      anio_participacion = EXCLUDED.anio_participacion,
      acreditaciones = EXCLUDED.acreditaciones,
      especificacion_acreditacion = EXCLUDED.especificacion_acreditacion,
      comentarios = EXCLUDED.comentarios,
      actualizado_en = NOW()
    RETURNING *
  `,

  CERRAR_CUESTIONARIO: `
    UPDATE cuestionarios
    SET estado = 'CERRADO', fecha_cierre = NOW(), actualizado_en = NOW(),
        motivo_reapertura = NULL, reapertura_solicitada_en = NULL
    WHERE id = $1
    RETURNING *
  `,

  SOLICITAR_REAPERTURA: `
    UPDATE cuestionarios
    SET motivo_reapertura = $2, reapertura_solicitada_en = NOW(), actualizado_en = NOW()
    WHERE id = $1 AND estado = 'CERRADO'
    RETURNING *
  `,

  RESULTADOS_POR_RUBRO: `
    SELECT
      rb.id AS rubro_id, rb.numero, rb.nombre, rb.descripcion,
      COUNT(res.id)::int AS total_respuestas,
      COUNT(*) FILTER (WHERE res.valor = 1)::int AS nivel_1,
      COUNT(*) FILTER (WHERE res.valor = 2)::int AS nivel_2,
      COUNT(*) FILTER (WHERE res.valor = 3)::int AS nivel_3,
      COUNT(*) FILTER (WHERE res.valor = 4)::int AS nivel_4,
      COUNT(*) FILTER (WHERE res.valor = 5)::int AS nivel_5,
      ROUND(AVG(res.valor), 2) AS promedio
    FROM rubros rb
    LEFT JOIN preguntas p ON p.rubro_id = rb.id AND p.activo = TRUE
    LEFT JOIN respuestas res ON res.pregunta_id = p.id AND res.cuestionario_id = $1
    WHERE rb.activo = TRUE
    GROUP BY rb.id, rb.numero, rb.nombre, rb.descripcion, rb.orden
    ORDER BY rb.orden ASC, rb.numero ASC
  `,

  RESPUESTAS_DETALLE: `
    SELECT
      rb.numero AS rubro_numero, rb.nombre AS rubro_nombre,
      p.id AS pregunta_id, p.numero AS pregunta_numero, p.texto,
      res.valor
    FROM respuestas res
    JOIN preguntas p ON p.id = res.pregunta_id
    JOIN rubros rb ON rb.id = p.rubro_id
    WHERE res.cuestionario_id = $1
    ORDER BY rb.orden ASC, p.numero ASC
  `,

  HISTORICO_INSTITUCION: `
    SELECT
      per.id AS periodo_id, per.nombre AS periodo, per.anio, per.numero,
      rb.id AS rubro_id, rb.numero AS rubro_numero, rb.nombre AS rubro_nombre,
      ROUND(AVG(res.valor), 2) AS promedio,
      COUNT(res.id)::int AS total_respuestas
    FROM cuestionarios c
    JOIN periodos per ON per.id = c.periodo_id
    JOIN respuestas res ON res.cuestionario_id = c.id
    JOIN preguntas p ON p.id = res.pregunta_id
    JOIN rubros rb ON rb.id = p.rubro_id
    WHERE c.institucion_id = $1 AND c.estado = 'CERRADO' AND p.activo = TRUE
    GROUP BY per.id, per.nombre, per.anio, per.numero, rb.id, rb.numero, rb.nombre
    ORDER BY per.anio ASC, per.numero ASC, rb.numero ASC
  `,

  CUESTIONARIO_CERRADO_MAS_RECIENTE: `
    SELECT c.*, per.nombre AS periodo_nombre
    FROM cuestionarios c
    JOIN periodos per ON per.id = c.periodo_id
    WHERE c.institucion_id = $1 AND c.estado = 'CERRADO'
    ORDER BY c.fecha_cierre DESC NULLS LAST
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
      ON c.periodo_id = per.id AND c.institucion_id = $1
    ORDER BY per.anio DESC, per.numero DESC
  `,

  PREGUNTAS_ACTIVAS_IDS: `
    SELECT id FROM preguntas WHERE activo = TRUE ORDER BY id
  `,

  INSERTAR_RESPUESTA: `
    INSERT INTO respuestas (cuestionario_id, pregunta_id, valor)
    VALUES ($1,$2,$3)
    ON CONFLICT (cuestionario_id, pregunta_id)
    DO UPDATE SET valor = EXCLUDED.valor, fecha_respuesta = NOW()
  `,

  REAPERTURA_PENDIENTE: `
    SELECT id FROM cuestionarios
    WHERE id = $1 AND reapertura_solicitada_en IS NOT NULL
      AND reapertura_autorizada_en IS NULL AND estado = 'CERRADO'
  `,

  RECHAZAR_REAPERTURA: `
    UPDATE cuestionarios
    SET motivo_reapertura = NULL, reapertura_solicitada_en = NULL, actualizado_en = NOW()
    WHERE id = $1 AND estado = 'CERRADO'
    RETURNING id
  `
};
