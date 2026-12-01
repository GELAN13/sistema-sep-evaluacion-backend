module.exports = {
  LISTAR: `
    SELECT p.*,
      (SELECT COUNT(*)::int FROM cuestionarios c WHERE c.periodo_id = p.id) AS cuestionarios,
      (SELECT COUNT(*)::int FROM cuestionarios c WHERE c.periodo_id = p.id AND c.estado = 'CERRADO') AS cerrados
    FROM periodos p
    ORDER BY p.anio DESC, p.numero DESC
  `,

  POR_ID: `SELECT * FROM periodos WHERE id = $1`,

  ACTIVO: `
    SELECT * FROM periodos WHERE estado = 'ABIERTO' ORDER BY fecha_apertura DESC LIMIT 1
  `,

  CREAR: `
    INSERT INTO periodos (anio, numero, nombre, estado, creado_por)
    VALUES ($1,$2,$3,'PLANEADO',$4)
    RETURNING *
  `,

  CERRAR_ABIERTOS: `
    UPDATE periodos
    SET estado = 'CERRADO', fecha_cierre = COALESCE(fecha_cierre, NOW())
    WHERE estado = 'ABIERTO' AND id <> $1
  `,

  CAMBIAR_ESTADO: `
    UPDATE periodos
    SET estado = $2,
        fecha_apertura = CASE WHEN $2 = 'ABIERTO' THEN COALESCE(fecha_apertura, NOW()) ELSE fecha_apertura END,
        fecha_cierre = CASE WHEN $2 = 'CERRADO' THEN NOW() ELSE NULL END
    WHERE id = $1
    RETURNING *
  `,

  AVISO_ACTIVO: `
    SELECT id, titulo, contenido, version, activo, actualizado_en
    FROM avisos_privacidad
    WHERE activo = TRUE
    ORDER BY actualizado_en DESC
    LIMIT 1
  `,

  DESACTIVAR_AVISOS: `UPDATE avisos_privacidad SET activo = FALSE WHERE activo = TRUE`,

  INSERTAR_AVISO: `
    INSERT INTO avisos_privacidad (titulo, contenido, version, activo, actualizado_por)
    VALUES ($1,$2,$3,TRUE,$4)
    RETURNING id, titulo, contenido, version, actualizado_en
  `,

  INSTRUMENTO: `
    SELECT
      r.id AS rubro_id, r.numero AS rubro_numero, r.nombre AS rubro_nombre,
      r.descripcion AS rubro_descripcion, r.orden, r.activo AS rubro_activo,
      p.id AS pregunta_id, p.numero, p.texto, p.version, p.activo AS pregunta_activa
    FROM rubros r
    LEFT JOIN preguntas p ON p.rubro_id = r.id
    ORDER BY r.orden ASC, p.numero ASC
  `,

  RUBRO_POR_ID: `SELECT * FROM rubros WHERE id = $1`,

  INSERTAR_PREGUNTA: `
    INSERT INTO preguntas (rubro_id, numero, texto, version, activo)
    VALUES ($1,$2,$3,$4,$5)
    RETURNING *
  `,

  SIGUIENTE_NUMERO_PREGUNTA: `
    SELECT COALESCE(MAX(numero), 0) + 1 AS siguiente FROM preguntas WHERE rubro_id = $1
  `,

  ACTUALIZAR_PREGUNTA: `
    UPDATE preguntas
    SET texto = COALESCE($2, texto), activo = COALESCE($3, activo)
    WHERE id = $1
    RETURNING *
  `,

  REAPERTURAS_PENDIENTES: `
    SELECT
      c.id AS cuestionario_id, c.institucion_id, c.periodo_id, c.motivo_reapertura,
      c.reapertura_solicitada_en, c.fecha_cierre, c.veces_reaperturado,
      c.persona_responsable, c.cargo_responsable,
      i.nombre AS institucion_nombre, i.clave_cct, i.municipio,
      s.nombre AS subsistema_nombre, s.control_detalle,
      p.nombre AS periodo_nombre,
      u.nombre_completo AS usuario_nombre, u.email AS usuario_email
    FROM cuestionarios c
    JOIN instituciones i ON i.id = c.institucion_id
    JOIN subsistemas s ON s.id = i.subsistema_id
    JOIN periodos p ON p.id = c.periodo_id
    LEFT JOIN usuarios u ON u.id = c.usuario_id
    WHERE c.reapertura_solicitada_en IS NOT NULL
      AND c.reapertura_autorizada_en IS NULL
      AND c.estado = 'CERRADO'
    ORDER BY c.reapertura_solicitada_en ASC
  `,

  AUTORIZAR_REAPERTURA: `
    UPDATE cuestionarios
    SET estado = 'REABIERTO', reapertura_autorizada_por = $2,
        reapertura_autorizada_en = NOW(), veces_reaperturado = veces_reaperturado + 1,
        actualizado_en = NOW()
    WHERE id = $1 AND estado = 'CERRADO'
    RETURNING id, institucion_id, periodo_id
  `,

  LIMPIAR_REAPERTURA: `
    UPDATE cuestionarios
    SET motivo_reapertura = NULL, reapertura_solicitada_en = NULL,
        reapertura_autorizada_en = NOW(), actualizado_en = NOW()
    WHERE id = $1
    RETURNING id
  `
};
