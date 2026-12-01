module.exports = {
  SELECT_USUARIOS: `
    SELECT
      u.id, u.nombre_completo, u.titulo, u.cargo, u.numero_empleado, u.telefono,
      u.email, u.rol, u.subsistema_id, u.institucion_id, u.activo,
      u.debe_cambiar_password, u.ultimo_acceso, u.creado_en,
      s.nombre AS subsistema_nombre,
      i.nombre AS institucion_nombre,
      i.clave_cct
    FROM usuarios u
    LEFT JOIN subsistemas s ON s.id = u.subsistema_id
    LEFT JOIN instituciones i ON i.id = u.institucion_id
  `,

  POR_ID: `
    SELECT id, nombre_completo, titulo, email, rol, activo, subsistema_id, institucion_id
    FROM usuarios WHERE id = $1
  `,

  CAMBIAR_ESTADO: `
    UPDATE usuarios SET activo = $2 WHERE id = $1 RETURNING id, activo
  `,

  INSERTAR_USUARIO: `
    INSERT INTO usuarios
      (nombre_completo, titulo, cargo, numero_empleado, telefono, email, password_hash, rol,
       subsistema_id, institucion_id, debe_cambiar_password)
    VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,TRUE)
    RETURNING id, nombre_completo, email, rol, activo
  `,

  ACTUALIZAR_PASSWORD: `
    UPDATE usuarios SET password_hash = $2, debe_cambiar_password = TRUE
    WHERE id = $1 RETURNING id
  `,

  INSERTAR_BITACORA: `
    INSERT INTO bitacora (usuario_id, accion, entidad, entidad_id, detalle)
    VALUES ($1,$2,$3,$4,$5)
  `,

  LISTAR_BITACORA: `
    SELECT b.id, b.accion, b.entidad, b.entidad_id, b.detalle, b.creado_en,
           u.nombre_completo AS usuario_nombre
    FROM bitacora b
    LEFT JOIN usuarios u ON u.id = b.usuario_id
    ORDER BY b.creado_en DESC
    LIMIT 300
  `,

  ADMINS: `
    SELECT email FROM usuarios
    WHERE rol IN ('ROL_PRINCIPAL','ADMIN_ACCESOS') AND activo = TRUE
  `,

  RESUMEN_USUARIOS: `
    SELECT
      COUNT(*)::int AS total,
      COUNT(*) FILTER (WHERE activo = TRUE)::int AS activos,
      COUNT(*) FILTER (WHERE rol = 'INSTITUCION')::int AS instituciones,
      COUNT(*) FILTER (WHERE rol = 'SUBSISTEMA')::int AS subsistemas
    FROM usuarios
  `
};
