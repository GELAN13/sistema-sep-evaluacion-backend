const adminService = require('../services/adminService');

/** Lista usuarios con los filtros de la consulta. */
exports.listarUsuarios = async (req, res) => {
  const data = await adminService.listarUsuarios(req.query);
  res.json(data);
};

/** Crea un usuario interno. */
exports.crearUsuario = async (req, res) => {
  const resultado = await adminService.crearUsuario(req.body || {}, req.usuario.id);
  res.status(201).json({
    mensaje: 'Usuario creado. Se enviaron sus credenciales temporales por correo.',
    ...resultado
  });
};

/** Activa o desactiva un usuario. */
exports.cambiarEstadoUsuario = async (req, res) => {
  const resultado = await adminService.cambiarEstado(
    req.params.id,
    req.body?.activo,
    req.usuario.id
  );
  res.json({
    mensaje: resultado.usuario.activo
      ? 'Usuario activado correctamente.'
      : 'Usuario desactivado correctamente.',
    ...resultado
  });
};

/** Restablece la contraseña de un usuario. */
exports.restablecerPassword = async (req, res) => {
  const resultado = await adminService.restablecerPassword(req.params.id, req.usuario.id);
  res.json(resultado);
};

/** Devuelve los eventos de auditoría. */
exports.bitacora = async (req, res) => {
  const data = await adminService.bitacora(req.query);
  res.json(data);
};

/** Lista las solicitudes de reapertura. */
exports.reaperturas = async (req, res) => {
  const data = await adminService.listarReaperturas();
  res.json(data);
};

/** Autoriza una reapertura. */
exports.autorizarReapertura = async (req, res) => {
  const resultado = await adminService.autorizarReapertura(req.params.id, req.usuario.id);
  res.json(resultado);
};

/** Rechaza una reapertura. */
exports.rechazarReapertura = async (req, res) => {
  const resultado = await adminService.rechazarReapertura(req.params.id, req.usuario.id);
  res.json(resultado);
};
