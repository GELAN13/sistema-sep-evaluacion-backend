const bcrypt = require('bcryptjs');

const db = require('../config/db');
const env = require('../config/env');
const adminQueries = require('../queries/adminQueries');
const periodosQueries = require('../queries/periodosQueries');
const evaluacionQueries = require('../queries/evaluacionQueries');
const authQueries = require('../queries/authQueries');
const mail = require('./mailService');
const bitacora = require('./bitacoraService');
const { contextoAuditoria } = require('../middlewares/requestContext');
const { AppError } = require('../utils/AppError');
const { ROLES, ROLES_VALIDOS } = require('../config/constants');
const {
  exigirTexto,
  validarEmail,
  validarTelefono,
  normalizarTitulo,
  parsearEnteroPositivo,
  parsearTextoFiltro,
  parsearBooleano,
  exigirEntero
} = require('../utils/validators');
const { generarPasswordTemporal } = require('../utils/codigos');

const filtro = (valor, campo, max = 100) => {
  if (Array.isArray(valor)) {
    throw new AppError(400, `El filtro ${campo} no es válido.`, 'FILTRO_INVALIDO');
  }
  return parsearTextoFiltro(valor, campo, max);
};

/** Gestión de usuarios, bitácora y reaperturas desde el panel administrativo. */
class AdminService {
  /** Lista usuarios aplicando búsqueda y alcance administrativo. */
  async listarUsuarios(filtros = {}) {
    const rol = filtro(filtros.rol, 'rol', 20);
    const busqueda = filtro(filtros.busqueda, 'búsqueda', 100);
    const subsistemaId = parsearEnteroPositivo(filtros.subsistema_id, 'subsistema');
    const institucionId = parsearEnteroPositivo(filtros.institucion_id, 'institución');

    const condiciones = [];
    const parametros = [];

    if (rol) {
      if (!ROLES_VALIDOS.includes(rol)) {
        throw new AppError(400, 'El rol del filtro no es válido.', 'FILTRO_INVALIDO');
      }
      condiciones.push('u.rol = ?');
      parametros.push(rol);
    }
    if (subsistemaId) {
      condiciones.push('u.subsistema_id = ?');
      parametros.push(subsistemaId);
    }
    if (institucionId) {
      condiciones.push('u.institucion_id = ?');
      parametros.push(institucionId);
    }
    if (busqueda) {
      condiciones.push(
        '(u.nombre_completo LIKE ? OR u.email LIKE ? OR i.nombre LIKE ? OR s.nombre LIKE ?)'
      );
      const patron = `%${busqueda.replace(/[%_]/g, '')}%`;
      parametros.push(patron, patron, patron, patron);
    }

    const where = condiciones.length ? `WHERE ${condiciones.join(' AND ')}` : '';
    const { rows } = await db.query(
      `${adminQueries.SELECT_USUARIOS} ${where}
       ORDER BY (u.rol = 'ROL_PRINCIPAL') DESC, u.nombre_completo ASC`,
      parametros
    );
    const { rows: resumen } = await db.query(adminQueries.RESUMEN_USUARIOS);
    return { usuarios: rows, resumen: resumen[0] };
  }

  /** Crea un usuario interno y envía sus credenciales por correo. */
  async crearUsuario(datos = {}, adminId) {
    const nombre = exigirTexto(datos.nombre_completo, 'nombre completo', { min: 5, max: 150 });
    const email = validarEmail(datos.email);
    const rol = datos.rol;

    if (!ROLES_VALIDOS.includes(rol)) {
      throw new AppError(400, 'El rol seleccionado no es válido.', 'ROL_INVALIDO');
    }

    const titulo = normalizarTitulo(datos.titulo);
    const cargo = exigirTexto(datos.cargo, 'cargo', { min: 3, max: 120 });
    const telefono = datos.telefono ? validarTelefono(datos.telefono) : null;

    let subsistemaId = parsearEnteroPositivo(datos.subsistema_id, 'subsistema');
    let institucionId = parsearEnteroPositivo(datos.institucion_id, 'institución');

    if (rol === ROLES.SUBSISTEMA && !subsistemaId) {
      throw new AppError(400, 'Seleccione el subsistema del usuario.', 'SUBSISTEMA_REQUERIDO');
    }
    if (rol === ROLES.INSTITUCION) {
      if (!institucionId) {
        throw new AppError(400, 'Seleccione la institución del usuario.', 'INSTITUCION_REQUERIDA');
      }
      const { rows } = await db.query(
        'SELECT subsistema_id FROM instituciones WHERE id = ?',
        [institucionId]
      );
      if (rows.length === 0) {
        throw new AppError(400, 'La institución no existe.', 'INSTITUCION_INVALIDA');
      }
      subsistemaId = rows[0].subsistema_id;
    }
    if ([ROLES.PRINCIPAL, ROLES.ADMIN_ACCESOS, ROLES.CONSULTA].includes(rol)) {
      subsistemaId = null;
      institucionId = null;
    }

    const { rows: existentes } = await db.query(authQueries.EXISTE_EMAIL, [email]);
    if (existentes.length > 0) {
      throw new AppError(409, 'Ya existe una cuenta con ese correo.', 'EMAIL_DUPLICADO');
    }

    const passwordTemporal = generarPasswordTemporal(12);
    const hash = await bcrypt.hash(passwordTemporal, env.bcryptRounds);

    const insertado = await db.query(adminQueries.INSERTAR_USUARIO, [
      nombre,
      titulo,
      cargo,
      datos.numero_empleado ? String(datos.numero_empleado).slice(0, 50) : null,
      telefono,
      email,
      hash,
      rol,
      subsistemaId,
      institucionId
    ]);
    const { rows: creado } = await db.query(
      'SELECT id, nombre_completo, email, rol, activo FROM usuarios WHERE id = ?',
      [insertado.insertId]
    );
    const usuario = creado[0];

    const correo = await mail.correoRestablecimiento({
      usuario: { ...usuario, titulo },
      password: passwordTemporal
    });

    await bitacora.registrar({
      usuarioId: adminId,
      accion: 'USUARIO_CREADO',
      entidad: 'usuarios',
      entidadId: usuario.id,
      detalle: { email, rol }
    });

    return {
      usuario,
      correo,
      password_temporal: correo.estado === 'ERROR' ? passwordTemporal : undefined
    };
  }

  /** Activa o desactiva una cuenta de usuario. */
  async cambiarEstado(id, activo, adminId) {
    const usuarioId = exigirEntero(id, 'usuario', { min: 1 });
    const estado = parsearBooleano(activo, 'activo');
    if (estado === null) {
      throw new AppError(400, 'El campo activo es obligatorio.', 'VALIDACION');
    }
    if (usuarioId === Number(adminId) && !estado) {
      throw new AppError(400, 'No puede desactivar su propia cuenta.', 'OPERACION_NO_PERMITIDA');
    }

    const { rows } = await db.query(adminQueries.POR_ID, [usuarioId]);
    if (rows.length === 0) {
      throw new AppError(404, 'Usuario no encontrado.', 'USUARIO_NO_ENCONTRADO');
    }
    if (rows[0].rol === ROLES.PRINCIPAL && !estado) {
      const { rows: principales } = await db.query(
        `SELECT CAST(COUNT(*) AS SIGNED) AS total FROM usuarios
         WHERE rol = 'ROL_PRINCIPAL' AND activo = TRUE`
      );
      if (principales[0].total <= 1) {
        throw new AppError(
          400,
          'No es posible desactivar al último administrador principal activo.',
          'ULTIMO_ADMIN'
        );
      }
    }

    await db.query(adminQueries.CAMBIAR_ESTADO, [estado, usuarioId]);
    const { rows: actualizado } = await db.query(
      'SELECT id, activo FROM usuarios WHERE id = ?',
      [usuarioId]
    );
    await bitacora.registrar({
      usuarioId: adminId,
      accion: estado ? 'USUARIO_ACTIVADO' : 'USUARIO_DESACTIVADO',
      entidad: 'usuarios',
      entidadId: usuarioId,
      detalle: { email: rows[0].email }
    });

    return { usuario: actualizado[0] };
  }

  /** Genera una contraseña temporal y la envía por correo. */
  async restablecerPassword(id, adminId) {
    const usuarioId = exigirEntero(id, 'usuario', { min: 1 });
    const { rows } = await db.query(adminQueries.POR_ID, [usuarioId]);
    if (rows.length === 0) {
      throw new AppError(404, 'Usuario no encontrado.', 'USUARIO_NO_ENCONTRADO');
    }

    const passwordTemporal = generarPasswordTemporal(12);
    const hash = await bcrypt.hash(passwordTemporal, env.bcryptRounds);
    await db.query(adminQueries.ACTUALIZAR_PASSWORD, [hash, usuarioId]);

    const correo = await mail.correoRestablecimiento({
      usuario: rows[0],
      password: passwordTemporal
    });

    await bitacora.registrar({
      usuarioId: adminId,
      accion: 'PASSWORD_RESTABLECIDO',
      entidad: 'usuarios',
      entidadId: usuarioId,
      detalle: { email: rows[0].email }
    });

    return {
      mensaje:
        correo.estado === 'ERROR'
          ? 'Contraseña restablecida, pero el correo no pudo enviarse.'
          : 'Contraseña temporal enviada al correo del usuario.',
      correo,
      password_temporal: correo.estado === 'ERROR' ? passwordTemporal : undefined
    };
  }

  /** Devuelve los eventos de auditoría con filtros. */
  async bitacora(filtros = {}) {
    const { rows } = await db.query(adminQueries.LISTAR_BITACORA);
    const accion = filtro(filtros.accion, 'acción', 60);
    return {
      eventos: accion ? rows.filter((evento) => evento.accion === accion) : rows
    };
  }

  /** Lista las solicitudes de reapertura registradas. */
  async listarReaperturas() {
    const { rows } = await db.query(periodosQueries.REAPERTURAS_PENDIENTES);
    return { reaperturas: rows };
  }

  /** Autoriza la reapertura de un cuestionario cerrado. */
  async autorizarReapertura(cuestionarioId, adminId) {
    const id = exigirEntero(cuestionarioId, 'cuestionario', { min: 1 });

    const contexto = await db.transaccion(async (cliente) => {
      const actualizacion = await cliente.query(periodosQueries.AUTORIZAR_REAPERTURA, [adminId, id]);
      if (actualizacion.affectedRows === 0) {
        throw new AppError(
          404,
          'No hay una solicitud de reapertura pendiente para ese cuestionario.',
          'REAPERTURA_NO_PENDIENTE'
        );
      }

      const { rows: info } = await cliente.query(
        `SELECT
           c.id, c.institucion_id, c.periodo_id, c.motivo_reapertura,
           i.nombre AS institucion_nombre,
           per.nombre AS periodo_nombre,
           u.id AS usuario_id, u.nombre_completo, u.titulo, u.email
         FROM cuestionarios c
         JOIN instituciones i ON i.id = c.institucion_id
         JOIN periodos per ON per.id = c.periodo_id
         LEFT JOIN usuarios u ON u.id = c.usuario_id
         WHERE c.id = ?`,
        [id]
      );

      const auditoria = contextoAuditoria();
      await cliente.query(
        `INSERT INTO bitacora (usuario_id, accion, entidad, entidad_id, detalle, ip_origen, user_agent)
         VALUES (?,'REAPERTURA_AUTORIZADA','cuestionarios',?,?,?,?)`,
        [adminId, id, JSON.stringify({ periodo: info[0]?.periodo_nombre }), auditoria.ip, auditoria.userAgent]
      );

      return info[0];
    });

    let correo = { estado: 'SIMULADO' };
    if (contexto?.email) {
      correo = await mail.correoReaperturaAutorizada({
        usuario: contexto,
        institucion: contexto.institucion_nombre,
        periodo: contexto.periodo_nombre
      });
    }

    return {
      mensaje: 'Reapertura autorizada. El responsable ya puede editar y volver a cerrar el cuestionario.',
      correo
    };
  }

  /** Rechaza una solicitud de reapertura. */
  async rechazarReapertura(cuestionarioId, adminId) {
    const id = exigirEntero(cuestionarioId, 'cuestionario', { min: 1 });
    const actualizacion = await db.query(evaluacionQueries.RECHAZAR_REAPERTURA, [id]);
    if (actualizacion.affectedRows === 0) {
      throw new AppError(404, 'No hay reapertura pendiente.', 'REAPERTURA_NO_PENDIENTE');
    }
    await bitacora.registrar({
      usuarioId: adminId,
      accion: 'REAPERTURA_RECHAZADA',
      entidad: 'cuestionarios',
      entidadId: id
    });
    return { mensaje: 'Solicitud de reapertura rechazada.' };
  }
}

module.exports = new AdminService();
