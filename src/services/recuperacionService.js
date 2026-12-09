const bcrypt = require('bcryptjs');

const db = require('../config/db');
const queries = require('../queries/recuperacionQueries');
const mail = require('./mailService');
const bitacora = require('./bitacoraService');
const { AppError } = require('../utils/AppError');
const {
  exigirTexto,
  validarEmail,
  exigirEntero,
  parsearTextoFiltro,
  escaparLike
} = require('../utils/validators');
const {
  generarPasswordTemporal,
  generarFolioRecuperacion
} = require('../utils/codigos');

const ESTADOS_VALIDOS = ['PENDIENTE', 'APROBADA', 'RECHAZADA'];

const filtro = (valor, campo, max = 100) => {
  if (Array.isArray(valor)) {
    throw new AppError(400, `El filtro ${campo} no es válido.`, 'FILTRO_INVALIDO');
  }
  return parsearTextoFiltro(valor, campo, max);
};

/** Oculta la mayor parte del correo para la consulta pública por folio. */
const enmascararEmail = (email) => {
  const texto = String(email || '');
  const [usuario, dominio] = texto.split('@');
  if (!dominio) return '***';
  const visible = usuario.slice(0, 2);
  return `${visible}${'*'.repeat(Math.max(1, usuario.length - visible.length))}@${dominio}`;
};

/** Solicitudes de recuperación de contraseña con aprobación administrativa. */
class RecuperacionService {
  /**
   * Registra una solicitud pública. Todas las solicitudes nacen como pendientes,
   * exista o no la cuenta, para no revelar por la consulta pública si un correo
   * está registrado. Las solicitudes sin cuenta se rechazan en la revisión manual.
   */
  async solicitar(datos = {}) {
    const email = validarEmail(datos.email);
    const motivo = exigirTexto(datos.motivo, 'motivo de la solicitud', { min: 10, max: 500 });

    const { rows: usuarios } = await db.query(queries.USUARIO_POR_EMAIL, [email]);
    const usuario = usuarios[0] || null;

    // Se revisa para cualquier correo: evita duplicados y no revela si la cuenta existe.
    const { rows: pendientes } = await db.query(queries.PENDIENTE_POR_EMAIL, [email]);
    if (pendientes.length > 0) {
      throw new AppError(
        409,
        'Ya existe una solicitud de recuperación en revisión para ese correo. Consulte el estado con el folio que recibió al registrarla.',
        'RECUPERACION_PENDIENTE'
      );
    }

    const { rows: consecutivo } = await db.query(queries.SIGUIENTE_FOLIO);
    const folio = generarFolioRecuperacion(consecutivo[0].consecutivo);

    // Todas las solicitudes nacen PENDIENTE. Si el correo no corresponde a una cuenta,
    // el administrador la rechaza al revisarla; así la consulta pública no permite
    // averiguar si un correo está registrado.
    const insertado = await db.query(queries.INSERTAR, [
      folio,
      usuario ? usuario.id : null,
      email,
      motivo,
      'PENDIENTE',
      null
    ]);

    const { rows } = await db.query(queries.POR_ID, [insertado.insertId]);
    const solicitud = rows[0];

    // Solo se notifica cuando el correo corresponde a una cuenta real.
    if (usuario) {
      await mail.correoSolicitudRecuperacionRecibida({
        usuario,
        solicitud
      });

      const { rows: admins } = await db.query(queries.ADMINS);
      if (admins.length > 0) {
        await mail.correoNuevaRecuperacionAdmin({
          admins,
          usuario,
          solicitud
        });
      }
    }

    await bitacora.registrar({
      accion: 'RECUPERACION_SOLICITADA',
      entidad: 'solicitudes_recuperacion',
      entidadId: solicitud.id,
      detalle: { folio, email, cuenta_valida: Boolean(usuario) }
    });

    return {
      mensaje:
        'Solicitud registrada. Conserve el folio para consultar el estado de su recuperación.',
      solicitud: {
        folio,
        // Se responde "PENDIENTE" también para correos inexistentes.
        estado: 'PENDIENTE',
        email,
        creado_en: solicitud.creado_en
      }
    };
  }

  /** Consulta pública del estado de una solicitud por folio. */
  async consultarFolio(folio) {
    const texto = exigirTexto(folio, 'folio', { min: 4, max: 24 });
    const { rows } = await db.query(queries.POR_FOLIO, [texto]);
    if (rows.length === 0) {
      throw new AppError(
        404,
        'No existe una solicitud de recuperación con ese folio.',
        'FOLIO_NO_ENCONTRADO'
      );
    }

    const solicitud = rows[0];
    return {
      ...solicitud,
      email: enmascararEmail(solicitud.email)
    };
  }

  /** Lista las solicitudes para el panel administrativo. */
  async listar(filtros = {}) {
    const estado = filtro(filtros.estado, 'estado', 20);
    const busqueda = filtro(filtros.busqueda, 'búsqueda', 100);

    const condiciones = [];
    const parametros = [];

    if (estado) {
      if (!ESTADOS_VALIDOS.includes(estado)) {
        throw new AppError(400, 'El estado del filtro no es válido.', 'FILTRO_INVALIDO');
      }
      condiciones.push('sr.estado = ?');
      parametros.push(estado);
    }

    if (busqueda) {
      const patron = `%${escaparLike(busqueda)}%`;
      condiciones.push(
        '(sr.folio LIKE ? OR sr.email LIKE ? OR u.nombre_completo LIKE ? OR u.numero_empleado LIKE ?)'
      );
      parametros.push(patron, patron, patron, patron);
    }

    const where = condiciones.length ? `WHERE ${condiciones.join(' AND ')}` : '';
    const { rows } = await db.query(
      `${queries.SELECT_BASE} ${where}
       ORDER BY (sr.estado = 'PENDIENTE') DESC, sr.creado_en DESC`,
      parametros
    );

    const { rows: resumen } = await db.query(queries.RESUMEN);

    return { recuperaciones: rows, resumen: resumen[0] };
  }

  /**
   * Aprueba la solicitud: genera una contraseña temporal, la guarda cifrada,
   * marca el cambio obligatorio y notifica al usuario por correo.
   */
  async aprobar(id, adminId) {
    const solicitudId = exigirEntero(id, 'solicitud', { min: 1 });
    const passwordTemporal = generarPasswordTemporal(12);
    const hash = await bcrypt.hash(passwordTemporal, 10);

    const resultado = await db.transaccion(async (cliente) => {
      const { rows } = await cliente.query(queries.POR_ID_BLOQUEO, [solicitudId]);
      const solicitud = rows[0];

      if (!solicitud) {
        throw new AppError(404, 'Solicitud de recuperación no encontrada.', 'SOLICITUD_NO_ENCONTRADA');
      }
      if (solicitud.estado !== 'PENDIENTE') {
        throw new AppError(
          409,
          `La solicitud ya fue revisada (${solicitud.estado.toLowerCase()}).`,
          'SOLICITUD_YA_REVISADA'
        );
      }
      if (!solicitud.usuario_id) {
        throw new AppError(
          409,
          'La solicitud no está asociada a una cuenta válida.',
          'CUENTA_NO_VALIDA'
        );
      }

      const { rows: usuarios } = await cliente.query(
        `SELECT id, nombre_completo, titulo, email, activo, rol
         FROM usuarios WHERE id = ? FOR UPDATE`,
        [solicitud.usuario_id]
      );
      const usuario = usuarios[0];

      if (!usuario) {
        throw new AppError(404, 'La cuenta del usuario ya no existe.', 'USUARIO_NO_ENCONTRADO');
      }
      if (!usuario.activo) {
        throw new AppError(
          409,
          'La cuenta está desactivada. Active la cuenta antes de restablecer la contraseña.',
          'USUARIO_INACTIVO'
        );
      }

      await cliente.query(queries.ACTUALIZAR_PASSWORD_TEMPORAL, [hash, usuario.id]);
      await cliente.query(queries.APROBAR, [adminId, null, solicitudId]);
      const { rows: actualizada } = await cliente.query(queries.POR_ID, [solicitudId]);

      await cliente.query(
        `INSERT INTO bitacora (usuario_id, accion, entidad, entidad_id, detalle)
         VALUES (?,'RECUPERACION_APROBADA','solicitudes_recuperacion',?,?)`,
        [
          adminId,
          solicitudId,
          JSON.stringify({ folio: solicitud.folio, usuario_id: usuario.id })
        ]
      );

      return { usuario, solicitud: actualizada[0] };
    });

    const correo = await mail.correoRecuperacionAprobada({
      usuario: resultado.usuario,
      password: passwordTemporal,
      folio: resultado.solicitud.folio
    });

    if (correo.estado !== 'ERROR') {
      await db.query(queries.MARCAR_CORREO, [solicitudId]);
    }

    return {
      mensaje:
        correo.estado === 'ERROR'
          ? 'Solicitud aprobada, pero no fue posible enviar el correo. Comparta la contraseña temporal por un canal seguro.'
          : 'Solicitud aprobada. Se envió la contraseña temporal al correo del usuario.',
      correo,
      // La contraseña temporal solo vuelve si el correo falla.
      password_temporal: correo.estado === 'ERROR' ? passwordTemporal : undefined
    };
  }

  /** Rechaza la solicitud y notifica el motivo al usuario. */
  async rechazar(id, motivo, adminId) {
    const solicitudId = exigirEntero(id, 'solicitud', { min: 1 });
    const texto = exigirTexto(motivo, 'motivo del rechazo', { min: 10, max: 500 });

    const resultado = await db.transaccion(async (cliente) => {
      const { rows } = await cliente.query(queries.POR_ID_BLOQUEO, [solicitudId]);
      const solicitud = rows[0];

      if (!solicitud) {
        throw new AppError(404, 'Solicitud de recuperación no encontrada.', 'SOLICITUD_NO_ENCONTRADA');
      }
      if (solicitud.estado !== 'PENDIENTE') {
        throw new AppError(409, 'La solicitud ya fue revisada.', 'SOLICITUD_YA_REVISADA');
      }

      await cliente.query(queries.RECHAZAR, [texto, adminId, solicitudId]);
      const { rows: actualizada } = await cliente.query(queries.POR_ID, [solicitudId]);

      await cliente.query(
        `INSERT INTO bitacora (usuario_id, accion, entidad, entidad_id, detalle)
         VALUES (?,'RECUPERACION_RECHAZADA','solicitudes_recuperacion',?,?)`,
        [adminId, solicitudId, JSON.stringify({ folio: solicitud.folio, motivo: texto })]
      );

      return { solicitud, actualizada: actualizada[0] };
    });

    let correo = { estado: 'SIMULADO' };
    if (resultado.solicitud.usuario_id) {
      const { rows } = await db.query(
        'SELECT id, nombre_completo, titulo, email FROM usuarios WHERE id = ?',
        [resultado.solicitud.usuario_id]
      );
      if (rows.length > 0) {
        correo = await mail.correoRecuperacionRechazada({
          usuario: rows[0],
          folio: resultado.solicitud.folio,
          motivo: texto
        });
      }
    }

    return {
      mensaje: 'Solicitud rechazada y notificada al usuario.',
      solicitud: resultado.actualizada,
      correo
    };
  }
}

module.exports = new RecuperacionService();
module.exports.enmascararEmail = enmascararEmail;
