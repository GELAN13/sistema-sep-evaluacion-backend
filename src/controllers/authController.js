const authService = require('../services/authService');

const contextoPeticion = (req) => ({
  ip: req.ip,
  userAgent: req.get('user-agent')
});

/** Inicia sesión y devuelve el token JWT. */
exports.login = async (req, res) => {
  const resultado = await authService.login(req.body || {}, contextoPeticion(req));
  res.json(resultado);
};

/** Devuelve el perfil del usuario autenticado. */
exports.perfil = async (req, res) => {
  const perfil = await authService.perfil(req.usuario.id);
  res.json({ usuario: perfil });
};

/** Cambia la contraseña del usuario autenticado. */
exports.cambiarPassword = async (req, res) => {
  const resultado = await authService.cambiarPassword(
    req.usuario.id,
    req.body || {},
    contextoPeticion(req)
  );
  res.json(resultado);
};
