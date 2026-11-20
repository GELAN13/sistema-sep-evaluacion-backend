const authService = require('../services/authService');

exports.login = async (req, res) => {
  const resultado = await authService.login(req.body || {});
  res.json(resultado);
};

exports.registrar = async (req, res) => {
  const nuevo = await authService.registrar(req.body || {});
  res.status(201).json({
    mensaje: 'Registro completado correctamente. Ya puede iniciar sesión.',
    usuario: nuevo
  });
};

exports.perfil = async (req, res) => {
  const perfil = await authService.perfil(req.usuario.id);
  res.json({ usuario: perfil });
};
