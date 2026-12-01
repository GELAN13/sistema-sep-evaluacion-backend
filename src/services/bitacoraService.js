const db = require('../config/db');
const adminQueries = require('../queries/adminQueries');

/**
 * Registra un evento de auditoría. Nunca interrumpe la operación principal:
 * si la bitácora falla se deja constancia en consola.
 */
const registrar = async ({ usuarioId = null, accion, entidad, entidadId = null, detalle = null }) => {
  try {
    const texto =
      detalle === null || detalle === undefined
        ? null
        : typeof detalle === 'string'
          ? detalle
          : JSON.stringify(detalle);
    await db.query(adminQueries.INSERTAR_BITACORA, [
      usuarioId,
      accion,
      entidad,
      entidadId,
      texto
    ]);
  } catch (error) {
    console.error('[AUDITORÍA] No se pudo registrar el evento:', error.message);
  }
};

const listar = async () => {
  const { rows } = await db.query(adminQueries.LISTAR_BITACORA);
  return rows;
};

module.exports = { registrar, listar };
