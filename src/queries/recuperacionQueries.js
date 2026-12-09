/** Consultas SQL de solicitudes de recuperación de contraseña. */
module.exports = {
  SELECT_BASE: `
    SELECT
      sr.id, sr.folio, sr.usuario_id, sr.email, sr.motivo, sr.estado,
      sr.motivo_rechazo, sr.revisado_por, sr.revisado_en, sr.correo_enviado_en,
      sr.creado_en,
      u.nombre_completo, u.titulo, u.cargo, u.numero_empleado, u.telefono,
      u.rol, u.activo, u.debe_cambiar_password,
      s.nombre AS subsistema_nombre,
      i.nombre AS institucion_nombre,
      r.nombre_completo AS revisado_por_nombre
    FROM solicitudes_recuperacion sr
    LEFT JOIN usuarios u ON u.id = sr.usuario_id
    LEFT JOIN subsistemas s ON s.id = u.subsistema_id
    LEFT JOIN instituciones i ON i.id = u.institucion_id
    LEFT JOIN usuarios r ON r.id = sr.revisado_por
  `,

  POR_ID: `
    SELECT *
    FROM solicitudes_recuperacion
    WHERE id = ?
  `,

  POR_ID_BLOQUEO: `
    SELECT *
    FROM solicitudes_recuperacion
    WHERE id = ?
    FOR UPDATE
  `,

  POR_FOLIO: `
    SELECT folio, email, estado, motivo_rechazo, creado_en, revisado_en, correo_enviado_en
    FROM solicitudes_recuperacion
    WHERE UPPER(folio) = UPPER(?)
  `,

  USUARIO_POR_EMAIL: `
    SELECT id, nombre_completo, titulo, cargo, numero_empleado, telefono, email, rol,
           activo, subsistema_id, institucion_id
    FROM usuarios
    WHERE LOWER(email) = LOWER(?)
    LIMIT 1
  `,

  PENDIENTE_POR_EMAIL: `
    SELECT id, folio
    FROM solicitudes_recuperacion
    WHERE LOWER(email) = LOWER(?) AND estado = 'PENDIENTE'
    LIMIT 1
  `,

  INSERTAR: `
    INSERT INTO solicitudes_recuperacion
      (folio, usuario_id, email, motivo, estado, motivo_rechazo)
    VALUES (?,?,?,?,?,?)
  `,

  SIGUIENTE_FOLIO: `
    SELECT COALESCE(MAX(id), 0) + 1 AS consecutivo FROM solicitudes_recuperacion
  `,

  APROBAR: `
    UPDATE solicitudes_recuperacion
    SET estado = 'APROBADA', revisado_por = ?, revisado_en = UTC_TIMESTAMP(),
        correo_enviado_en = ?
    WHERE id = ?
  `,

  MARCAR_CORREO: `
    UPDATE solicitudes_recuperacion
    SET correo_enviado_en = UTC_TIMESTAMP()
    WHERE id = ?
  `,

  RECHAZAR: `
    UPDATE solicitudes_recuperacion
    SET estado = 'RECHAZADA', motivo_rechazo = ?, revisado_por = ?,
        revisado_en = UTC_TIMESTAMP()
    WHERE id = ?
  `,

  ACTUALIZAR_PASSWORD_TEMPORAL: `
    UPDATE usuarios
    SET password_hash = ?, debe_cambiar_password = TRUE
    WHERE id = ?
  `,

  RESUMEN: `
    SELECT
      CAST(COUNT(*) AS SIGNED) AS total,
      CAST(SUM(CASE WHEN estado = 'PENDIENTE' THEN 1 ELSE 0 END) AS SIGNED) AS pendientes,
      CAST(SUM(CASE WHEN estado = 'APROBADA' THEN 1 ELSE 0 END) AS SIGNED) AS aprobadas,
      CAST(SUM(CASE WHEN estado = 'RECHAZADA' THEN 1 ELSE 0 END) AS SIGNED) AS rechazadas
    FROM solicitudes_recuperacion
  `,

  ADMINS: `
    SELECT email FROM usuarios
    WHERE rol IN ('ROL_PRINCIPAL','ADMIN_ACCESOS') AND activo = TRUE
  `
};
