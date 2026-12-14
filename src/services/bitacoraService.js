const db = require('../config/db');
const adminQueries = require('../queries/adminQueries');
const { contextoActual } = require('../middlewares/requestContext');

/** Registra un evento de auditoría sin interrumpir la operación. */
const registrar = async ({
  usuarioId = null,
  accion,
  entidad,
  entidadId = null,
  detalle = null,
  ip = null,
  userAgent = null
}) => {
  try {
    const texto =
      detalle === null || detalle === undefined
        ? null
        : typeof detalle === 'string'
          ? detalle
          : JSON.stringify(detalle);
    const contexto = contextoActual();
    const ipTexto = String(ip || contexto.ip || '').slice(0, 45) || null;
    const agenteTexto = String(userAgent || contexto.userAgent || '').slice(0, 255) || null;
    await db.query(adminQueries.INSERTAR_BITACORA, [
      usuarioId,
      accion,
      entidad,
      entidadId,
      texto,
      ipTexto,
      agenteTexto
    ]);
  } catch (error) {
    console.error('[AUDITORÍA] No se pudo registrar el evento:', error.message);
  }
};

/** Lista los eventos de auditoría ordenados por fecha. */
const listar = async () => {
  const { rows } = await db.query(adminQueries.LISTAR_BITACORA);
  return rows;
};

module.exports = { registrar, listar };
