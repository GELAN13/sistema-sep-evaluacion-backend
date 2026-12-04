/** Consultas SQL de catálogos. */
module.exports = {
  LISTAR_SUBSISTEMAS_ACTIVOS: `
    SELECT id, nombre, clave_oficial, estado, region, tipo_control, control_detalle
    FROM subsistemas
    WHERE activo = TRUE
    ORDER BY nombre ASC
  `,

  LISTAR_INSTITUCIONES_ACTIVAS: `
    SELECT
      i.id, i.subsistema_id, i.nombre, i.clave_cct, i.campus_plantel, i.municipio,
      i.localidad, i.direccion, i.contacto,
      s.nombre AS subsistema_nombre, s.estado, s.region, s.tipo_control, s.control_detalle
    FROM instituciones i
    JOIN subsistemas s ON s.id = i.subsistema_id
    WHERE i.activo = TRUE AND s.activo = TRUE
    ORDER BY s.nombre ASC, i.nombre ASC
  `,

  INSTITUCION_POR_ID: `
    SELECT
      i.id, i.subsistema_id, i.nombre, i.clave_cct, i.campus_plantel, i.municipio,
      i.localidad, i.direccion, i.contacto, i.activo,
      s.nombre AS subsistema_nombre, s.estado, s.region, s.tipo_control, s.control_detalle,
      s.activo AS subsistema_activo
    FROM instituciones i
    JOIN subsistemas s ON s.id = i.subsistema_id
    WHERE i.id = ?
  `
};
