const jwt = require('jsonwebtoken');

const db = require('../config/db');
const env = require('../config/env');
const authQueries = require('../queries/authQueries');
const { AppError } = require('../utils/AppError');
const { asyncHandler } = require('../utils/asyncHandler');

/**
 * Verifica el JWT y vuelve a cargar el usuario desde la base de datos.
 * Así, si una cuenta es desactivada o cambia de adscripción, el token deja
 * de tener privilegios inmediatamente.
 */
const verificarToken = asyncHandler(async (req, res, next) => {
  const encabezado = req.headers.authorization || '';
  const [esquema, token] = encabezado.split(' ');

  if (esquema !== 'Bearer' || !token) {
    throw new AppError(
      401,
      'Acceso denegado. Debe enviar un token Bearer válido.',
      'TOKEN_NO_PROPORCIONADO'
    );
  }

  let payload;
  try {
    payload = jwt.verify(token, env.jwt.secret, { issuer: 'sistema-sep-evaluacion' });
  } catch (error) {
    const expirado = error.name === 'TokenExpiredError';
    throw new AppError(
      401,
      expirado
        ? 'La sesión ha expirado. Inicie sesión nuevamente.'
        : 'Token inválido o expirado.',
      expirado ? 'TOKEN_EXPIRADO' : 'TOKEN_INVALIDO'
    );
  }

  const usuarioId = Number(payload.sub);
  if (!Number.isInteger(usuarioId) || usuarioId <= 0) {
    throw new AppError(401, 'Token inválido.', 'TOKEN_INVALIDO');
  }

  const [filas] = await db.query(authQueries.BUSCAR_USUARIO_POR_ID, [usuarioId]);
  const usuario = filas[0];

  if (!usuario) {
    throw new AppError(401, 'La cuenta asociada al token ya no existe.', 'USUARIO_INEXISTENTE');
  }
  if (!usuario.activo) {
    throw new AppError(403, 'La cuenta está desactivada. Contacte a la SEP.', 'USUARIO_INACTIVO');
  }

  req.usuario = usuario;
  next();
});

/**
 * Restringe una ruta a uno o varios roles. Se usa siempre después de
 * verificarToken y con los valores del rol recargados desde la base de datos.
 */
const permitirRoles = (...rolesPermitidos) => (req, res, next) => {
  if (!req.usuario || !rolesPermitidos.includes(req.usuario.rol)) {
    return next(
      new AppError(
        403,
        `Acceso prohibido. Se requiere uno de los siguientes roles: ${rolesPermitidos.join(', ')}.`,
        'ROL_NO_AUTORIZADO'
      )
    );
  }
  next();
};

module.exports = { verificarToken, permitirRoles };
