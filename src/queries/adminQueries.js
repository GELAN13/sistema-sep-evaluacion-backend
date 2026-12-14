/** Consultas SQL del panel administrativo. */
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
    FROM usuarios WHERE id = ?
  `,

  CAMBIAR_ESTADO: `
    UPDATE usuarios SET activo = ? WHERE id = ?
  `,

  INSERTAR_USUARIO: `
    INSERT INTO usuarios
      (nombre_completo, titulo, cargo, numero_empleado, telefono, email, password_hash, rol,
       subsistema_id, institucion_id, debe_cambiar_password)
    VALUES (?,?,?,?,?,?,?,?,?,?,1)
  `,

  ACTUALIZAR_PASSWORD: `
    UPDATE usuarios SET password_hash = ?, debe_cambiar_password = TRUE
    WHERE id = ?
  `,

  INSERTAR_BITACORA: `
    INSERT INTO bitacora (usuario_id, accion, entidad, entidad_id, detalle, ip_origen, user_agent)
    VALUES (?,?,?,?,?,?,?)
  `,

  LISTAR_BITACORA: `
    SELECT b.id, b.accion, b.entidad, b.entidad_id, b.detalle, b.ip_origen,
           b.user_agent, b.creado_en,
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
      CAST(COUNT(*) AS SIGNED) AS total,
      CAST(SUM(CASE WHEN activo = TRUE THEN 1 ELSE 0 END) AS SIGNED) AS activos,
      CAST(SUM(CASE WHEN rol = 'INSTITUCION' THEN 1 ELSE 0 END) AS SIGNED) AS instituciones,
      CAST(SUM(CASE WHEN rol = 'SUBSISTEMA' THEN 1 ELSE 0 END) AS SIGNED) AS subsistemas
    FROM usuarios
  `
};
