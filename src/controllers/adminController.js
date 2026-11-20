const adminService = require('../services/adminService');

exports.listarUsuarios = async (req, res) => {
  const usuarios = await adminService.listarUsuarios();
  res.json({ usuarios });
};

exports.cambiarEstadoUsuario = async (req, res) => {
  const { activo } = req.body || {};
  const resultado = await adminService.cambiarEstado(
    req.params.id,
    activo,
    req.usuario.id
  );
  res.json({
    mensaje: activo ? 'Usuario activado correctamente.' : 'Usuario desactivado correctamente.',
    usuario: resultado
  });
};
