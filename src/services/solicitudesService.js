const bcrypt = require('bcryptjs');

const db = require('../config/db');
const queries = require('../queries/solicitudesQueries');
const catalogosQueries = require('../queries/catalogosQueries');
const mail = require('./mailService');
const bitacora = require('./bitacoraService');
const documentos = require('./documentosService');
const { AppError } = require('../utils/AppError');
const {
  exigirTexto,
  validarEmail,
  validarTelefono,
  normalizarTitulo,
  exigirEntero,
  parsearEnteroPositivo,
  parsearTextoFiltro
} = require('../utils/validators');
const { generarPasswordTemporal, generarFolio } = require('../utils/codigos');

const filtro = (valor, campo, max = 100) => {
  if (Array.isArray(valor)) {
    throw new AppError(400, `El filtro ${campo} no es válido.`, 'FILTRO_INVALIDO');
  }
  return parsearTextoFiltro(valor, campo, max);
};

class SolicitudesService {
  /**
   * Registro público de un responsable institucional. No crea usuario ni
   * contraseña: genera una solicitud que el administrador de accesos revisa.
   */
  async registrar(datos = {}, archivo) {
    let claveDocumento = null;

    try {
      if (!archivo) {
        throw new AppError(
          400,
          'Debe adjuntar el documento de validación institucional.',
          'DOCUMENTO_REQUERIDO'
        );
      }

      const nombre = exigirTexto(datos.nombre_completo, 'nombre completo', { min: 5, max: 150 });
      const titulo = normalizarTitulo(datos.titulo);
      const cargo = exigirTexto(datos.cargo, 'cargo', { min: 5, max: 120 });
      const numeroEmpleado = exigirTexto(datos.numero_empleado, 'número de empleado o matrícula', {
        min: 3,
        max: 50
      });
      const email = validarEmail(datos.email);
      const telefono = validarTelefono(datos.telefono);
      const subsistemaId = exigirEntero(datos.subsistema_id, 'subsistema', { min: 1 });
      const institucionId = exigirEntero(datos.institucion_id, 'institución', { min: 1 });

      const { rows: instituciones } = await db.query(
        `SELECT i.id, i.nombre AS institucion_nombre, i.subsistema_id,
                s.nombre AS subsistema_nombre, s.activo AS subsistema_activo
         FROM instituciones i
         JOIN subsistemas s ON s.id = i.subsistema_id
         WHERE i.id = $1`,
        [institucionId]
      );
      const institucion = instituciones[0];

      if (!institucion) {
        throw new AppError(400, 'La institución seleccionada no existe.', 'INSTITUCION_INVALIDA');
      }
      if (!institucion.subsistema_activo) {
        throw new AppError(400, 'El subsistema seleccionado está inactivo.', 'SUBSISTEMA_INACTIVO');
      }
      if (Number(institucion.subsistema_id) !== subsistemaId) {
        throw new AppError(
          400,
          'La institución no pertenece a la universidad o subsistema seleccionado.',
          'INCONSISTENCIA'
        );
      }

      const { rows: existentes } = await db.query(
        'SELECT id FROM usuarios WHERE LOWER(email) = LOWER($1) LIMIT 1',
        [email]
      );
      if (existentes.length > 0) {
        throw new AppError(
          409,
          'Ese correo ya cuenta con acceso al sistema. Ingrese con sus credenciales o solicite un restablecimiento.',
          'USUARIO_EXISTENTE'
        );
      }

      const { rows: pendientes } = await db.query(
        'SELECT id, folio FROM solicitudes_acceso WHERE LOWER(email) = LOWER($1) AND estado = $2 LIMIT 1',
        [email, 'PENDIENTE']
      );
      if (pendientes.length > 0) {
        throw new AppError(
          409,
          `Ya existe una solicitud pendiente con ese correo (folio ${pendientes[0].folio}).`,
          'SOLICITUD_PENDIENTE'
        );
      }

      const { rows: consecutivo } = await db.query(queries.SIGUIENTE_FOLIO);
      const folio = generarFolio(consecutivo[0].consecutivo);

      // El documento de validación se resguarda en MinIO (bucket privado).
      const subido = await documentos.subir({
        buffer: archivo.buffer,
        mime: archivo.mimetype,
        nombreOriginal: archivo.originalname,
        folio
      });
      claveDocumento = subido.clave;

      const { rows } = await db.query(queries.INSERTAR, [
        folio,
        nombre,
        titulo,
        cargo,
        numeroEmpleado,
        email,
        telefono,
        subsistemaId,
        institucionId,
        claveDocumento,
        archivo.originalname.slice(0, 255),
        archivo.mimetype || null
      ]);
      const solicitud = rows[0];

      // Correos informativos (no bloquean la operación).
      await mail.correoSolicitudRecibida({
        solicitud: { ...solicitud, nombre_completo: nombre, titulo, email },
        institucion: institucion.institucion_nombre,
        subsistema: institucion.subsistema_nombre
      });

      const { rows: admins } = await db.query(queries.ADMINS);
      if (admins.length > 0) {
        await mail.correoNuevaSolicitudAdmin({
          admins,
          solicitud: { ...solicitud, nombre_completo: nombre, titulo, email },
          institucion: institucion.institucion_nombre,
          subsistema: institucion.subsistema_nombre
        });
      }

      await bitacora.registrar({
        accion: 'SOLICITUD_REGISTRADA',
        entidad: 'solicitudes_acceso',
        entidadId: solicitud.id,
        detalle: { folio, email }
      });

      return {
        mensaje:
          'Solicitud registrada. La SEV revisará el documento de validación y le enviará sus credenciales por correo.',
        solicitud: {
          ...solicitud,
          nombre_completo: nombre,
          email,
          institucion: institucion.institucion_nombre,
          subsistema: institucion.subsistema_nombre
        }
      };
    } catch (error) {
      if (claveDocumento) {
        await documentos.eliminar(claveDocumento);
      }
      throw error;
    }
  }

  async consultarFolio(folio) {
    const texto = exigirTexto(folio, 'folio', { min: 4, max: 24 });
    const { rows } = await db.query(queries.POR_FOLIO, [texto]);
    if (rows.length === 0) {
      throw new AppError(404, 'No existe una solicitud con ese folio.', 'FOLIO_NO_ENCONTRADO');
    }
    return rows[0];
  }

  async listar(filtros = {}) {
    const estado = filtro(filtros.estado, 'estado', 20);
    const busqueda = filtro(filtros.busqueda, 'búsqueda', 100);
    const subsistemaId = parsearEnteroPositivo(filtros.subsistema_id, 'subsistema');
    const institucionId = parsearEnteroPositivo(filtros.institucion_id, 'institución');

    const condiciones = [];
    const parametros = [];
    let i = 1;

    if (estado) {
      if (!['PENDIENTE', 'APROBADA', 'RECHAZADA'].includes(estado)) {
        throw new AppError(400, 'El estado del filtro no es válido.', 'FILTRO_INVALIDO');
      }
      condiciones.push(`sa.estado = $${i}`);
      parametros.push(estado);
      i += 1;
    }
    if (subsistemaId) {
      condiciones.push(`sa.subsistema_id = $${i}`);
      parametros.push(subsistemaId);
      i += 1;
    }
    if (institucionId) {
      condiciones.push(`sa.institucion_id = $${i}`);
      parametros.push(institucionId);
      i += 1;
    }
    if (busqueda) {
      condiciones.push(
        `(sa.nombre_completo ILIKE $${i} OR sa.email ILIKE $${i} OR sa.folio ILIKE $${i} OR i.nombre ILIKE $${i})`
      );
      parametros.push(`%${busqueda.replace(/[%_]/g, '')}%`);
      i += 1;
    }

    const where = condiciones.length ? `WHERE ${condiciones.join(' AND ')}` : '';
    const { rows } = await db.query(
      `${queries.SELECT_BASE} ${where} ORDER BY (sa.estado = 'PENDIENTE') DESC, sa.creado_en DESC`,
      parametros
    );

    const { rows: resumen } = await db.query(`
      SELECT
        COUNT(*)::int AS total,
        COUNT(*) FILTER (WHERE estado = 'PENDIENTE')::int AS pendientes,
        COUNT(*) FILTER (WHERE estado = 'APROBADA')::int AS aprobadas,
        COUNT(*) FILTER (WHERE estado = 'RECHAZADA')::int AS rechazadas
      FROM solicitudes_acceso
    `);

    return { solicitudes: rows, resumen: resumen[0] };
  }

  async obtenerPorId(id) {
    const solicitudId = exigirEntero(id, 'solicitud', { min: 1 });
    const { rows } = await db.query(`${queries.SELECT_BASE} WHERE sa.id = $1`, [solicitudId]);
    if (rows.length === 0) {
      throw new AppError(404, 'Solicitud no encontrada.', 'SOLICITUD_NO_ENCONTRADA');
    }
    return rows[0];
  }

  async abrirDocumento(solicitud) {
    const clave = solicitud.documento_archivo;
    if (!clave) {
      throw new AppError(
        404,
        'La solicitud no tiene un documento de validación asociado.',
        'DOCUMENTO_NO_ENCONTRADO'
      );
    }
    return documentos.abrir({
      clave,
      nombre: solicitud.documento_nombre,
      mime: solicitud.documento_mime
    });
  }

  async aprobar(id, adminId) {
    const solicitudId = exigirEntero(id, 'solicitud', { min: 1 });
    const passwordTemporal = generarPasswordTemporal(12);
    const hash = await bcrypt.hash(passwordTemporal, 10);

    const resultado = await db.transaccion(async (cliente) => {
      const { rows } = await cliente.query(queries.POR_ID_BLOQUEO, [solicitudId]);
      const solicitud = rows[0];

      if (!solicitud) {
        throw new AppError(404, 'Solicitud no encontrada.', 'SOLICITUD_NO_ENCONTRADA');
      }
      if (solicitud.estado !== 'PENDIENTE') {
        throw new AppError(
          409,
          `La solicitud ya fue revisada (${solicitud.estado.toLowerCase()}).`,
          'SOLICITUD_YA_REVISADA'
        );
      }

      const { rows: usuarios } = await cliente.query(
        'SELECT id FROM usuarios WHERE LOWER(email) = LOWER($1)',
        [solicitud.email]
      );
      if (usuarios.length > 0) {
        throw new AppError(
          409,
          'Ya existe una cuenta con el correo de la solicitud. Restablezca la contraseña desde Usuarios.',
          'USUARIO_EXISTENTE'
        );
      }

      const { rows: creado } = await cliente.query(queries.INSERTAR_USUARIO, [
        solicitud.nombre_completo,
        solicitud.titulo,
        solicitud.cargo,
        solicitud.numero_empleado,
        solicitud.telefono,
        solicitud.email,
        hash,
        solicitud.subsistema_id,
        solicitud.institucion_id
      ]);
      const usuario = creado[0];

      const { rows: actualizada } = await cliente.query(queries.APROBAR, [
        solicitudId,
        usuario.id,
        adminId,
        null
      ]);

      const { rows: institucion } = await cliente.query(
        `SELECT i.nombre AS institucion_nombre, s.nombre AS subsistema_nombre
         FROM instituciones i JOIN subsistemas s ON s.id = i.subsistema_id WHERE i.id = $1`,
        [solicitud.institucion_id]
      );

      await cliente.query(
        `INSERT INTO bitacora (usuario_id, accion, entidad, entidad_id, detalle)
         VALUES ($1,'SOLICITUD_APROBADA','solicitudes_acceso',$2,$3)`,
        [adminId, solicitudId, JSON.stringify({ folio: solicitud.folio, usuario_id: usuario.id })]
      );

      return {
        usuario,
        solicitud: actualizada[0],
        contexto: {
          institucion: institucion[0]?.institucion_nombre || 'la institución',
          subsistema: institucion[0]?.subsistema_nombre || 'el subsistema'
        }
      };
    });

    const correo = await mail.correoAccesoAprobado({
      usuario: resultado.usuario,
      password: passwordTemporal,
      institucion: resultado.contexto.institucion,
      subsistema: resultado.contexto.subsistema
    });

    if (correo.estado !== 'ERROR') {
      await db.query(queries.MARCAR_CORREO, [solicitudId]);
    }

    return {
      mensaje:
        correo.estado === 'ERROR'
          ? 'Solicitud aprobada, pero no fue posible enviar el correo. Comparta las credenciales manualmente.'
          : 'Solicitud aprobada. Se enviaron las credenciales al correo del responsable.',
      usuario: resultado.usuario,
      correo,
      // La contraseña temporal solo se devuelve cuando el envío falla, para que
      // el administrador pueda entregarla por un canal alterno.
      password_temporal: correo.estado === 'ERROR' ? passwordTemporal : undefined
    };
  }

  async rechazar(id, motivo, adminId) {
    const solicitudId = exigirEntero(id, 'solicitud', { min: 1 });
    const texto = exigirTexto(motivo, 'motivo de rechazo', { min: 10, max: 500 });

    const resultado = await db.transaccion(async (cliente) => {
      const { rows } = await cliente.query(queries.POR_ID_BLOQUEO, [solicitudId]);
      const solicitud = rows[0];
      if (!solicitud) {
        throw new AppError(404, 'Solicitud no encontrada.', 'SOLICITUD_NO_ENCONTRADA');
      }
      if (solicitud.estado !== 'PENDIENTE') {
        throw new AppError(409, 'La solicitud ya fue revisada.', 'SOLICITUD_YA_REVISADA');
      }

      const { rows: actualizada } = await cliente.query(queries.RECHAZAR, [
        solicitudId,
        texto,
        adminId
      ]);

      const { rows: contexto } = await cliente.query(
        `SELECT i.nombre AS institucion_nombre FROM instituciones i WHERE i.id = $1`,
        [solicitud.institucion_id]
      );

      await cliente.query(
        `INSERT INTO bitacora (usuario_id, accion, entidad, entidad_id, detalle)
         VALUES ($1,'SOLICITUD_RECHAZADA','solicitudes_acceso',$2,$3)`,
        [adminId, solicitudId, JSON.stringify({ folio: solicitud.folio, motivo: texto })]
      );

      return {
        solicitud,
        actualizada: actualizada[0],
        institucion: contexto[0]?.institucion_nombre || 'la institución'
      };
    });

    const correo = await mail.correoSolicitudRechazada({
      solicitud: resultado.solicitud,
      institucion: resultado.institucion,
      motivo: texto
    });

    return {
      mensaje: 'Solicitud rechazada y notificada al responsable.',
      solicitud: resultado.actualizada,
      correo
    };
  }

  async catalogosParaAdmin() {
    const { rows: subsistemas } = await db.query(catalogosQueries.LISTAR_SUBSISTEMAS_ACTIVOS);
    const { rows: instituciones } = await db.query(catalogosQueries.LISTAR_INSTITUCIONES_ACTIVAS);
    return { subsistemas, instituciones };
  }
}

module.exports = new SolicitudesService();
