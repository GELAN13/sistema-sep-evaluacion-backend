const db = require('../config/db');
const authQueries = require('../queries/authQueries');
const { AppError } = require('../utils/AppError');

class AdminService {
  async listarUsuarios() {
    const [filas] = await db.query(authQueries.LISTAR_USUARIOS);
    return filas;
  }

  async cambiarEstado(id, activo, adminId) {
    if (!Number.isInteger(Number(id)) || Number(id) <= 0) {
      throw new AppError(400, 'Identificador de usuario inválido.', 'ID_INVALIDO');
    }
    if (typeof activo !== 'boolean') {
      throw new AppError(400, 'El campo activo debe ser booleano.', 'VALIDACION');
    }
    if (Number(id) === Number(adminId) && !activo) {
      throw new AppError(400, 'No puede desactivar su propia cuenta.', 'OPERACION_NO_PERMITIDA');
    }

    const [filas] = await db.query('SELECT id, activo FROM usuarios WHERE id = ?', [id]);
    if (filas.length === 0) {
      throw new AppError(404, 'Usuario no encontrado.', 'USUARIO_NO_ENCONTRADO');
    }

    await db.query(authQueries.CAMBIAR_ESTADO_USUARIO, [activo, id]);
    return { id: Number(id), activo };
  }
}

module.exports = new AdminService();
