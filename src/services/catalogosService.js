const db = require('../config/db');
const queries = require('../queries/catalogosQueries');
const periodosQueries = require('../queries/periodosQueries');
const evaluacionQueries = require('../queries/evaluacionQueries');

const unicos = (valores) => [...new Set(valores)].filter(Boolean).sort((a, b) => a.localeCompare(b, 'es'));

class CatalogosService {
  async obtenerCatalogos() {
    const [{ rows: subsistemas }, { rows: instituciones }, { rows: periodos }, { rows: avisos }] =
      await Promise.all([
        db.query(queries.LISTAR_SUBSISTEMAS_ACTIVOS),
        db.query(queries.LISTAR_INSTITUCIONES_ACTIVAS),
        db.query(evaluacionQueries.LISTAR_PERIODOS),
        db.query(periodosQueries.AVISO_ACTIVO)
      ]);

    return {
      subsistemas,
      instituciones,
      periodos,
      aviso: avisos[0] || null,
      regiones: unicos(subsistemas.map((s) => s.region)),
      municipios: unicos(instituciones.map((i) => i.municipio)),
      tiposControl: [
        {
          id: 'PUBLICA',
          nombre: 'Instituciones Públicas (Federales y Estatales)',
          subtipos: [
            { id: 'Pública Estatal', nombre: 'Públicas Estatales' },
            { id: 'Pública Federal', nombre: 'Públicas Federales' }
          ]
        },
        {
          id: 'PRIVADA',
          nombre: 'Universidades Privadas con RVOE (SEP / SEV)',
          subtipos: [
            { id: 'Privada con RVOE Estatal (SEV)', nombre: 'Privadas con RVOE Estatal (SEV)' },
            { id: 'Privada con RVOE Federal (SEP)', nombre: 'Privadas con RVOE Federal (SEP)' }
          ]
        }
      ]
    };
  }

  async obtenerAviso() {
    const { rows } = await db.query(periodosQueries.AVISO_ACTIVO);
    return { aviso: rows[0] || null };
  }

  async listarPeriodos() {
    const { rows } = await db.query(periodosQueries.LISTAR);
    return { periodos: rows };
  }
}

module.exports = new CatalogosService();
