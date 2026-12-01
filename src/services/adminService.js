const bcrypt = require('bcryptjs');

const db = require('../config/db');
const adminQueries = require('../queries/adminQueries');
const periodosQueries = require('../queries/periodosQueries');
const evaluacionQueries = require('../queries/evaluacionQueries');
const authQueries = require('../queries/authQueries');
const mail = require('./mailService');
const bitacora = require('./bitacoraService');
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

class AdminService {
  async listarUsuarios(filtros = {}) {
    const rol = filtro(filtros.rol, 'rol', 20);
    const busqueda = filtro(filtros.busqueda, 'búsqueda', 100);
    const subsistemaId = parsearEnteroPositivo(filtros.subsistema_id, 'subsistema');
    const institucionId = parsearEnteroPositivo(filtros.institucion_id, 'institución');

    const condiciones = [];
    const parametros = [];
    let i = 1;

    if (rol) {
      if (!ROLES_VALIDOS.includes(rol)) {
        throw new AppError(400, 'El rol del filtro no es válido.', 'FILTRO_INVALIDO');
      }
      condiciones.push(`u.rol = $${i}`);
      parametros.push(rol);
      i += 1;
    }
    if (subsistemaId) {
      condiciones.push(`u.subsistema_id = $${i}`);
      parametros.push(subsistemaId);
      i += 1;
    }
    if (institucionId) {
      condiciones.push(`u.institucion_id = $${i}`);
      parametros.push(institucionId);
      i += 1;
    }
    if (busqueda) {
      condiciones.push(
        `(u.nombre_completo ILIKE $${i} OR u.email ILIKE $${i} OR i.nombre ILIKE $${i} OR s.nombre ILIKE $${i})`
      );
      parametros.push(`%${busqueda.replace(/[%_]/g, '')}%`);
      i += 1;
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
        'SELECT subsistema_id FROM instituciones WHERE id = $1',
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
    const hash = await bcrypt.hash(passwordTemporal, 10);

    const { rows } = await db.query(adminQueries.INSERTAR_USUARIO, [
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

    const correo = await mail.correoRestablecimiento({
      usuario: { ...rows[0], titulo },
      password: passwordTemporal
    });

    await bitacora.registrar({
      usuarioId: adminId,
      accion: 'USUARIO_CREADO',
      entidad: 'usuarios',
      entidadId: rows[0].id,
      detalle: { email, rol }
    });

    return {
      usuario: rows[0],
      correo,
      password_temporal: correo.estado === 'ERROR' ? passwordTemporal : undefined
    };
  }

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
        `SELECT COUNT(*)::int AS total FROM usuarios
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

    const { rows: actualizado } = await db.query(adminQueries.CAMBIAR_ESTADO, [usuarioId, estado]);
    await bitacora.registrar({
      usuarioId: adminId,
      accion: estado ? 'USUARIO_ACTIVADO' : 'USUARIO_DESACTIVADO',
      entidad: 'usuarios',
      entidadId: usuarioId,
      detalle: { email: rows[0].email }
    });

    return { usuario: actualizado[0] };
  }

  async restablecerPassword(id, adminId) {
    const usuarioId = exigirEntero(id, 'usuario', { min: 1 });
    const { rows } = await db.query(adminQueries.POR_ID, [usuarioId]);
    if (rows.length === 0) {
      throw new AppError(404, 'Usuario no encontrado.', 'USUARIO_NO_ENCONTRADO');
    }

    const passwordTemporal = generarPasswordTemporal(12);
    const hash = await bcrypt.hash(passwordTemporal, 10);
    await db.query(adminQueries.ACTUALIZAR_PASSWORD, [usuarioId, hash]);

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

  async bitacora(filtros = {}) {
    const { rows } = await db.query(adminQueries.LISTAR_BITACORA);
    const accion = filtro(filtros.accion, 'acción', 60);
    return {
      eventos: accion ? rows.filter((evento) => evento.accion === accion) : rows
    };
  }

  async listarReaperturas() {
    const { rows } = await db.query(periodosQueries.REAPERTURAS_PENDIENTES);
    return { reaperturas: rows };
  }

  async autorizarReapertura(cuestionarioId, adminId) {
    const id = exigirEntero(cuestionarioId, 'cuestionario', { min: 1 });

    const contexto = await db.transaccion(async (cliente) => {
      const { rows } = await cliente.query(periodosQueries.AUTORIZAR_REAPERTURA, [id, adminId]);
      if (rows.length === 0) {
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
         WHERE c.id = $1`,
        [id]
      );

      await cliente.query(
        `INSERT INTO bitacora (usuario_id, accion, entidad, entidad_id, detalle)
         VALUES ($1,'REAPERTURA_AUTORIZADA','cuestionarios',$2,$3)`,
        [adminId, id, JSON.stringify({ periodo: info[0]?.periodo_nombre })]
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

  async rechazarReapertura(cuestionarioId, adminId) {
    const id = exigirEntero(cuestionarioId, 'cuestionario', { min: 1 });
    const { rows } = await db.query(evaluacionQueries.RECHAZAR_REAPERTURA, [id]);
    if (rows.length === 0) {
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
