module.exports = {
  BUSCAR_USUARIO_POR_EMAIL_Y_ROL: `
    SELECT
      u.id,
      u.nombre_completo,
      u.email,
      u.password_hash,
      u.rol,
      u.subsistema_id,
      u.institucion_id,
      u.activo,
      s.nombre AS subsistema_nombre,
      s.estado,
      s.region,
      i.nombre AS institucion_nombre,
      i.municipio
    FROM usuarios u
    LEFT JOIN subsistemas s ON u.subsistema_id = s.id
    LEFT JOIN instituciones i ON u.institucion_id = i.id
    WHERE u.email = ? AND u.rol = ? AND u.activo = TRUE
    LIMIT 1
  `,

  BUSCAR_USUARIO_POR_ID: `
    SELECT
      u.id,
      u.nombre_completo,
      u.email,
      u.rol,
      u.subsistema_id,
      u.institucion_id,
      u.activo,
      s.nombre AS subsistema_nombre,
      s.estado,
      s.region,
      i.nombre AS institucion_nombre,
      i.municipio
    FROM usuarios u
    LEFT JOIN subsistemas s ON u.subsistema_id = s.id
    LEFT JOIN instituciones i ON u.institucion_id = i.id
    WHERE u.id = ?
    LIMIT 1
  `,

  EXISTE_EMAIL: `
    SELECT id FROM usuarios WHERE email = ? LIMIT 1
  `,

  INSERTAR_USUARIO: `
    INSERT INTO usuarios
      (nombre_completo, email, password_hash, rol, subsistema_id, institucion_id)
    VALUES (?, ?, ?, ?, ?, ?)
  `,

  ACTUALIZAR_ULTIMO_ACCESO: `
    UPDATE usuarios SET ultimo_acceso = CURRENT_TIMESTAMP WHERE id = ?
  `,

  LISTAR_USUARIOS: `
    SELECT
      u.id,
      u.nombre_completo,
      u.email,
      u.rol,
      u.subsistema_id,
      u.institucion_id,
      u.activo,
      u.ultimo_acceso,
      u.creado_en,
      s.nombre AS subsistema_nombre,
      i.nombre AS institucion_nombre
    FROM usuarios u
    LEFT JOIN subsistemas s ON u.subsistema_id = s.id
    LEFT JOIN instituciones i ON u.institucion_id = i.id
    ORDER BY
      FIELD(u.rol, 'ROL_PRINCIPAL', 'SUBSISTEMA', 'INSTITUCION'),
      u.nombre_completo ASC
  `,

  CAMBIAR_ESTADO_USUARIO: `
    UPDATE usuarios SET activo = ? WHERE id = ?
  `
};
