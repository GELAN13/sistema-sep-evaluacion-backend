const authService = require('../services/authService');

exports.login = async (req, res) => {
  const resultado = await authService.login(req.body || {});
  res.json(resultado);
};

exports.perfil = async (req, res) => {
  const perfil = await authService.perfil(req.usuario.id);
  res.json({ usuario: perfil });
};

exports.cambiarPassword = async (req, res) => {
  const resultado = await authService.cambiarPassword(req.usuario.id, req.body || {});
  res.json(resultado);
};
