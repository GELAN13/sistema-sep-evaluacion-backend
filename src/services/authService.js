const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');

const db = require('../config/db');
const env = require('../config/env');
const authQueries = require('../queries/authQueries');
const { AppError } = require('../utils/AppError');
const { normalizarEmail, validarEmail, validarPassword, exigirTexto } = require('../utils/validators');

// Mismo costo de hash cuando el correo no existe (evita ataques de tiempo).
const HASH_FICTICIO = '$2b$10$WBfHZZrinl5fMbZtdYv1WuLNe5UaBAv/LbHTW0M0VIDlXm0kuoO4u';

const usuarioPublico = (fila) => ({
  id: fila.id,
  nombre: fila.nombre_completo,
  nombre_completo: fila.nombre_completo,
  titulo: fila.titulo || null,
  cargo: fila.cargo || null,
  numero_empleado: fila.numero_empleado || null,
  telefono: fila.telefono || null,
  email: fila.email,
  rol: fila.rol,
  subsistema_id: fila.subsistema_id,
  institucion_id: fila.institucion_id,
  subsistema_nombre: fila.subsistema_nombre || null,
  institucion_nombre: fila.institucion_nombre || null,
  estado: fila.estado || null,
  region: fila.region || null,
  municipio: fila.municipio || null,
  clave_cct: fila.clave_cct || null,
  campus_plantel: fila.campus_plantel || null,
  control_detalle: fila.control_detalle || null,
  tipo_control: fila.tipo_control || null,
  debe_cambiar_password: Boolean(fila.debe_cambiar_password),
  ultimo_acceso: fila.ultimo_acceso || null
});

/** Autenticación, perfil y cambio de contraseña. */
class AuthService {
  /** Valida las credenciales y devuelve el usuario con su token JWT. */
  async login({ email, password }) {
    if (!email || !password) {
      throw new AppError(400, 'Correo y contraseña son obligatorios.', 'DATOS_INCOMPLETOS');
    }
    if (String(password).length > 72) {
      throw new AppError(400, 'La contraseña excede la longitud permitida.', 'PASSWORD_INVALIDA');
    }

    const emailNormalizado = normalizarEmail(email);
    const { rows } = await db.query(authQueries.USUARIO_POR_EMAIL, [emailNormalizado]);
    const usuario = rows[0];

    const hash = usuario ? usuario.password_hash : HASH_FICTICIO;
    const passwordValido = await bcrypt.compare(String(password), hash);

    if (!usuario || !passwordValido) {
      throw new AppError(401, 'Correo o contraseña incorrectos.', 'CREDENCIALES_INVALIDAS');
    }
    if (!usuario.activo) {
      throw new AppError(
        403,
        'La cuenta está desactivada. Contacte al administrador de la SEV.',
        'USUARIO_INACTIVO'
      );
    }

    await db.query(authQueries.ACTUALIZAR_ULTIMO_ACCESO, [usuario.id]);

    const token = jwt.sign(
      { sub: String(usuario.id), rol: usuario.rol },
      env.jwt.secret,
      { expiresIn: env.jwt.expiresIn, issuer: 'sistema-sep-evaluacion' }
    );

    return {
      token,
      tipo: 'Bearer',
      expira_en: env.jwt.expiresIn,
      usuario: usuarioPublico(usuario)
    };
  }

  /** Obtiene el perfil del usuario autenticado. */
  async perfil(usuarioId) {
    const { rows } = await db.query(authQueries.USUARIO_POR_ID, [usuarioId]);
    if (rows.length === 0) {
      throw new AppError(404, 'Usuario no encontrado.', 'USUARIO_NO_ENCONTRADO');
    }
    return usuarioPublico(rows[0]);
  }

  /** Cambia la contraseña verificando la actual. */
  async cambiarPassword(usuarioId, { password_actual, password_nueva }) {
    const actual = validarPassword(password_actual, 'contraseña actual');
    const nueva = validarPassword(password_nueva, 'contraseña nueva');

    if (actual === nueva) {
      throw new AppError(400, 'La contraseña nueva debe ser diferente a la actual.', 'PASSWORD_REPETIDA');
    }

    const { rows } = await db.query(authQueries.PASSWORD_ACTUAL, [usuarioId]);
    if (rows.length === 0) {
      throw new AppError(404, 'Usuario no encontrado.', 'USUARIO_NO_ENCONTRADO');
    }

    const coincide = await bcrypt.compare(actual, rows[0].password_hash);
    if (!coincide) {
      throw new AppError(400, 'La contraseña actual no es correcta.', 'PASSWORD_INCORRECTA');
    }

    const hash = await bcrypt.hash(nueva, 10);
    await db.query(authQueries.ACTUALIZAR_PASSWORD, [usuarioId, hash]);

    return {
      mensaje: 'Contraseña actualizada correctamente.',
      debe_cambiar_password: false
    };
  }
}

module.exports = new AuthService();
module.exports.usuarioPublico = usuarioPublico;
module.exports.exigirTexto = exigirTexto;
module.exports.validarEmail = validarEmail;
