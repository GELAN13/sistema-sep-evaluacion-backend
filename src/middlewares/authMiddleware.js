const jwt = require('jsonwebtoken');

const db = require('../config/db');
const env = require('../config/env');
const { AppError } = require('../utils/AppError');
const { asyncHandler } = require('../utils/asyncHandler');
const { ROLES_ADMIN } = require('../config/constants');

const USUARIO_POR_ID = `
  SELECT
    u.id, u.nombre_completo, u.titulo, u.cargo, u.numero_empleado, u.telefono,
    u.email, u.rol, u.subsistema_id, u.institucion_id, u.activo,
    u.debe_cambiar_password, u.ultimo_acceso, u.creado_en,
    s.nombre AS subsistema_nombre, s.estado, s.region, s.tipo_control, s.control_detalle,
    i.nombre AS institucion_nombre, i.clave_cct, i.municipio, i.campus_plantel, i.localidad
  FROM usuarios u
  LEFT JOIN subsistemas s ON s.id = u.subsistema_id
  LEFT JOIN instituciones i ON i.id = u.institucion_id
  WHERE u.id = ?
`;

/** Valida el token JWT y carga el usuario autenticado. */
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
      expirado ? 'La sesión ha expirado. Inicie sesión nuevamente.' : 'Token inválido o expirado.',
      expirado ? 'TOKEN_EXPIRADO' : 'TOKEN_INVALIDO'
    );
  }

  const usuarioId = Number(payload.sub);
  if (!Number.isInteger(usuarioId) || usuarioId <= 0) {
    throw new AppError(401, 'Token inválido.', 'TOKEN_INVALIDO');
  }

  const { rows } = await db.query(USUARIO_POR_ID, [usuarioId]);
  const usuario = rows[0];

  if (!usuario) {
    throw new AppError(401, 'La cuenta asociada al token ya no existe.', 'USUARIO_INEXISTENTE');
  }
  if (!usuario.activo) {
    throw new AppError(403, 'La cuenta está desactivada. Contacte a la SEV.', 'USUARIO_INACTIVO');
  }

  req.usuario = usuario;
  next();
});

/** Restringe el acceso a los roles indicados. */
const permitirRoles = (...rolesPermitidos) => (req, res, next) => {
  if (!req.usuario || !rolesPermitidos.includes(req.usuario.rol)) {
    return next(
      new AppError(
        403,
        'Acceso prohibido. Su perfil no tiene permisos para esta operación.',
        'ROL_NO_AUTORIZADO'
      )
    );
  }
  return next();
};

/**
 * Bloquea el uso del sistema mientras la cuenta conserve una contraseña
 * temporal. El cambio se realiza con PATCH /api/auth/password.
 */
const exigirPasswordActualizada = (req, res, next) => {
  if (req.usuario?.debe_cambiar_password) {
    return next(
      new AppError(
        403,
        'Debe cambiar la contraseña temporal antes de continuar.',
        'CAMBIO_PASSWORD_REQUERIDO'
      )
    );
  }
  return next();
};

/** Permite solo a los administradores. */
const permitirAdmin = permitirRoles(...ROLES_ADMIN);

module.exports = {
  verificarToken,
  exigirPasswordActualizada,
  permitirRoles,
  permitirAdmin,
  USUARIO_POR_ID
};
