module.exports = {
  USUARIO_POR_EMAIL: `
    SELECT
      u.id, u.nombre_completo, u.titulo, u.cargo, u.numero_empleado, u.telefono,
      u.email, u.password_hash, u.rol, u.subsistema_id, u.institucion_id, u.activo,
      u.debe_cambiar_password, u.ultimo_acceso, u.creado_en,
      s.nombre AS subsistema_nombre, s.estado, s.region, s.tipo_control, s.control_detalle,
      i.nombre AS institucion_nombre, i.clave_cct, i.municipio, i.campus_plantel
    FROM usuarios u
    LEFT JOIN subsistemas s ON s.id = u.subsistema_id
    LEFT JOIN instituciones i ON i.id = u.institucion_id
    WHERE LOWER(u.email) = LOWER($1)
    LIMIT 1
  `,

  USUARIO_POR_ID: `
    SELECT
      u.id, u.nombre_completo, u.titulo, u.cargo, u.numero_empleado, u.telefono,
      u.email, u.rol, u.subsistema_id, u.institucion_id, u.activo,
      u.debe_cambiar_password, u.ultimo_acceso, u.creado_en,
      s.nombre AS subsistema_nombre, s.estado, s.region, s.tipo_control, s.control_detalle,
      i.nombre AS institucion_nombre, i.clave_cct, i.municipio, i.campus_plantel, i.localidad
    FROM usuarios u
    LEFT JOIN subsistemas s ON s.id = u.subsistema_id
    LEFT JOIN instituciones i ON i.id = u.institucion_id
    WHERE u.id = $1
  `,

  ACTUALIZAR_ULTIMO_ACCESO: `
    UPDATE usuarios SET ultimo_acceso = NOW() WHERE id = $1
  `,

  EXISTE_EMAIL: `
    SELECT id FROM usuarios WHERE LOWER(email) = LOWER($1) LIMIT 1
  `,

  PASSWORD_ACTUAL: `
    SELECT password_hash FROM usuarios WHERE id = $1
  `,

  ACTUALIZAR_PASSWORD: `
    UPDATE usuarios
    SET password_hash = $2, debe_cambiar_password = FALSE
    WHERE id = $1
    RETURNING id
  `
};
