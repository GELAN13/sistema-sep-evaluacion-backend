const db = require('../config/db');
const queries = require('../queries/catalogosQueries');

const unicos = (valores) => [...new Set(valores)].filter(Boolean).sort((a, b) => a.localeCompare(b, 'es'));

class CatalogosService {
  async obtenerCatalogos() {
    const [subsistemas] = await db.query(queries.LISTAR_SUBSISTEMAS_ACTIVOS);
    const [instituciones] = await db.query(queries.LISTAR_INSTITUCIONES_ACTIVAS);

    return {
      subsistemas,
      instituciones,
      regiones: unicos(subsistemas.map((s) => s.region)),
      municipios: unicos(instituciones.map((i) => i.municipio)),
      tiposControl: [
        {
          id: 'PUBLICA',
          nombre: 'Instituciones Públicas (Federales y Estatales)',
          subtipos: [
            { id: 'PUBLICA_TODAS', nombre: 'Todas las públicas' },
            { id: 'PUBLICA_ESTATAL', nombre: 'Públicas Estatales' },
            { id: 'PUBLICA_FEDERAL', nombre: 'Públicas Federales' }
          ]
        },
        {
          id: 'PRIVADA',
          nombre: 'Universidades Privadas con RVOE (SEP / SEV)',
          subtipos: [
            { id: 'PRIVADA_TODAS', nombre: 'Todas las privadas con RVOE' },
            { id: 'PRIVADA_RVOE_SEV', nombre: 'Privadas con RVOE Estatal (SEV)' },
            { id: 'PRIVADA_RVOE_SEP', nombre: 'Privadas con RVOE Federal (SEP)' }
          ]
        }
      ]
    };
  }
}

module.exports = new CatalogosService();
