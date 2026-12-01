const adminService = require('../services/adminService');

exports.listarUsuarios = async (req, res) => {
  const data = await adminService.listarUsuarios(req.query);
  res.json(data);
};

exports.crearUsuario = async (req, res) => {
  const resultado = await adminService.crearUsuario(req.body || {}, req.usuario.id);
  res.status(201).json({
    mensaje: 'Usuario creado. Se enviaron sus credenciales temporales por correo.',
    ...resultado
  });
};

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

exports.restablecerPassword = async (req, res) => {
  const resultado = await adminService.restablecerPassword(req.params.id, req.usuario.id);
  res.json(resultado);
};

exports.bitacora = async (req, res) => {
  const data = await adminService.bitacora(req.query);
  res.json(data);
};

exports.reaperturas = async (req, res) => {
  const data = await adminService.listarReaperturas();
  res.json(data);
};

exports.autorizarReapertura = async (req, res) => {
  const resultado = await adminService.autorizarReapertura(req.params.id, req.usuario.id);
  res.json(resultado);
};

exports.rechazarReapertura = async (req, res) => {
  const resultado = await adminService.rechazarReapertura(req.params.id, req.usuario.id);
  res.json(resultado);
};
