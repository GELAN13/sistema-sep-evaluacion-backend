module.exports = {
  SELECT_BASE: `
    SELECT
      sa.id, sa.folio, sa.nombre_completo, sa.titulo, sa.cargo, sa.numero_empleado,
      sa.email, sa.telefono, sa.estado, sa.motivo_rechazo, sa.documento_archivo,
      sa.documento_nombre, sa.documento_mime, sa.usuario_id, sa.revisado_en,
      sa.correo_enviado_en, sa.creado_en, sa.subsistema_id, sa.institucion_id,
      s.nombre AS subsistema_nombre, s.tipo_control, s.control_detalle, s.region,
      i.nombre AS institucion_nombre, i.clave_cct, i.municipio,
      u.nombre_completo AS revisado_por_nombre
    FROM solicitudes_acceso sa
    JOIN subsistemas s ON s.id = sa.subsistema_id
    JOIN instituciones i ON i.id = sa.institucion_id
    LEFT JOIN usuarios u ON u.id = sa.revisado_por
  `,

  POR_ID: `
    SELECT *
    FROM solicitudes_acceso
    WHERE id = $1
  `,

  POR_ID_BLOQUEO: `
    SELECT *
    FROM solicitudes_acceso
    WHERE id = $1
    FOR UPDATE
  `,

  POR_FOLIO: `
    SELECT folio, nombre_completo, email, estado, motivo_rechazo, creado_en, revisado_en
    FROM solicitudes_acceso
    WHERE UPPER(folio) = UPPER($1)
  `,

  INSERTAR: `
    INSERT INTO solicitudes_acceso
      (folio, nombre_completo, titulo, cargo, numero_empleado, email, telefono,
       subsistema_id, institucion_id, documento_archivo, documento_nombre, documento_mime)
    VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12)
    RETURNING id, folio, estado, creado_en
  `,

  SIGUIENTE_FOLIO: `
    SELECT COALESCE(MAX(id), 0) + 1 AS consecutivo FROM solicitudes_acceso
  `,

  APROBAR: `
    UPDATE solicitudes_acceso
    SET estado = 'APROBADA', usuario_id = $2, revisado_por = $3,
        revisado_en = NOW(), correo_enviado_en = $4
    WHERE id = $1
    RETURNING id, estado, usuario_id, folio
  `,

  MARCAR_CORREO: `
    UPDATE solicitudes_acceso SET correo_enviado_en = NOW() WHERE id = $1
  `,

  RECHAZAR: `
    UPDATE solicitudes_acceso
    SET estado = 'RECHAZADA', motivo_rechazo = $2, revisado_por = $3, revisado_en = NOW()
    WHERE id = $1
    RETURNING id, estado, folio
  `,

  INSERTAR_USUARIO: `
    INSERT INTO usuarios
      (nombre_completo, titulo, cargo, numero_empleado, telefono, email, password_hash, rol,
       subsistema_id, institucion_id, debe_cambiar_password)
    VALUES ($1,$2,$3,$4,$5,$6,$7,'INSTITUCION',$8,$9,TRUE)
    RETURNING id, nombre_completo, titulo, cargo, email, rol, institucion_id, subsistema_id
  `,

  CONTAR_PENDIENTES: `
    SELECT COUNT(*)::int AS total FROM solicitudes_acceso WHERE estado = 'PENDIENTE'
  `,

  CONTAR_REAPERTURAS: `
    SELECT COUNT(*)::int AS total
    FROM cuestionarios
    WHERE reapertura_solicitada_en IS NOT NULL
      AND reapertura_autorizada_en IS NULL
      AND estado = 'CERRADO'
  `,

  ADMINS: `
    SELECT email FROM usuarios
    WHERE rol IN ('ROL_PRINCIPAL','ADMIN_ACCESOS') AND activo = TRUE
  `
};
