const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');

const db = require('../config/db');
const env = require('../config/env');
const authQueries = require('../queries/authQueries');
const { AppError } = require('../utils/AppError');
const {
  ROLES,
  ROLES_VALIDOS,
  normalizarEmail,
  validarEmail,
  exigirTexto
} = require('../utils/validators');

// Hash válido usado solo para igualar el tiempo de respuesta cuando el correo
// no existe y evitar ataques de temporización.
const HASH_FICTICIO = '$2b$10$WBfHZZrinl5fMbZtdYv1WuLNe5UaBAv/LbHTW0M0VIDlXm0kuoO4u';

const usuarioPublico = (fila) => ({
  id: fila.id,
  nombre: fila.nombre_completo,
  email: fila.email,
  rol: fila.rol,
  subsistema_id: fila.subsistema_id,
  institucion_id: fila.institucion_id,
  subsistema_nombre: fila.subsistema_nombre || null,
  institucion_nombre: fila.institucion_nombre || null,
  estado: fila.estado || null,
  region: fila.region || null,
  municipio: fila.municipio || null
});

class AuthService {
  async login({ email, password, rol }) {
    if (!email || !password || !rol) {
      throw new AppError(400, 'Correo, contraseña y rol son obligatorios.', 'DATOS_INCOMPLETOS');
    }
    if (!ROLES_VALIDOS.includes(rol)) {
      throw new AppError(400, 'El rol seleccionado no es válido.', 'ROL_INVALIDO');
    }
    if (String(password).length > 72) {
      throw new AppError(400, 'La contraseña excede la longitud permitida.', 'PASSWORD_INVALIDA');
    }

    const emailNormalizado = normalizarEmail(email);
    const [filas] = await db.query(authQueries.BUSCAR_USUARIO_POR_EMAIL_Y_ROL, [
      emailNormalizado,
      rol
    ]);
    const usuario = filas[0];

    // Comparación constante para no revelar si el correo existe.
    const hash = usuario ? usuario.password_hash : HASH_FICTICIO;
    const passwordValido = await bcrypt.compare(String(password), hash);

    if (!usuario || !passwordValido) {
      throw new AppError(
        401,
        'Credenciales incorrectas o el usuario no pertenece al rol seleccionado.',
        'CREDENCIALES_INVALIDAS'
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

  async registrar(datos = {}) {
    const { nombre_completo, email, password, rol, subsistema_id, institucion_id } = datos;

    if (!ROLES_VALIDOS.includes(rol)) {
      throw new AppError(400, 'El rol seleccionado no es válido.', 'ROL_INVALIDO');
    }

    // El registro público nunca puede crear autoridades de la SEP.
    if (rol === ROLES.PRINCIPAL) {
      throw new AppError(
        403,
        'Las cuentas de autoridad educativa solo pueden ser creadas por la SEP.',
        'REGISTRO_NO_PERMITIDO'
      );
    }

    const nombre = exigirTexto(nombre_completo, 'nombre completo', { min: 3, max: 150 });
    const correo = validarEmail(email);

    if (typeof password !== 'string' || password.length < 8 || password.length > 72) {
      throw new AppError(
        400,
        'La contraseña debe tener entre 8 y 72 caracteres.',
        'PASSWORD_INVALIDA'
      );
    }

    const [existentes] = await db.query(authQueries.EXISTE_EMAIL, [correo]);
    if (existentes.length > 0) {
      throw new AppError(409, 'Ya existe una cuenta registrada con ese correo.', 'EMAIL_DUPLICADO');
    }

    let subsistemaAsignado = null;
    let institucionAsignada = null;

    if (rol === ROLES.SUBSISTEMA) {
      if (!subsistema_id) {
        throw new AppError(400, 'Debe seleccionar el subsistema al que pertenece.', 'SUBSISTEMA_REQUERIDO');
      }
      const [subsistemas] = await db.query(
        'SELECT id FROM subsistemas WHERE id = ? AND activo = TRUE',
        [subsistema_id]
      );
      if (subsistemas.length === 0) {
        throw new AppError(400, 'El subsistema seleccionado no existe o está inactivo.', 'SUBSISTEMA_INVALIDO');
      }
      subsistemaAsignado = Number(subsistema_id);
    }

    if (rol === ROLES.INSTITUCION) {
      if (!institucion_id) {
        throw new AppError(400, 'Debe seleccionar la institución o facultad.', 'INSTITUCION_REQUERIDA');
      }
      const [instituciones] = await db.query(
        `SELECT i.id, i.subsistema_id
         FROM instituciones i
         JOIN subsistemas s ON s.id = i.subsistema_id
         WHERE i.id = ? AND i.activo = TRUE AND s.activo = TRUE`,
        [institucion_id]
      );
      const institucion = instituciones[0];
      if (!institucion) {
        throw new AppError(400, 'La institución seleccionada no existe o está inactiva.', 'INSTITUCION_INVALIDA');
      }
      if (subsistema_id && Number(subsistema_id) !== Number(institucion.subsistema_id)) {
        throw new AppError(400, 'La institución no pertenece al subsistema seleccionado.', 'INCONSISTENCIA');
      }
      institucionAsignada = institucion.id;
      subsistemaAsignado = institucion.subsistema_id;
    }

    const hash = await bcrypt.hash(password, 10);
    const [resultado] = await db.query(authQueries.INSERTAR_USUARIO, [
      nombre,
      correo,
      hash,
      rol,
      subsistemaAsignado,
      institucionAsignada
    ]);

    return {
      id: resultado.insertId,
      nombre_completo: nombre,
      email: correo,
      rol
    };
  }

  async perfil(usuarioId) {
    const [filas] = await db.query(authQueries.BUSCAR_USUARIO_POR_ID, [usuarioId]);
    if (filas.length === 0) {
      throw new AppError(404, 'Usuario no encontrado.', 'USUARIO_NO_ENCONTRADO');
    }
    return usuarioPublico(filas[0]);
  }
}

module.exports = new AuthService();
