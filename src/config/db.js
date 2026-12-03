const mysql = require('mysql2/promise');
const env = require('./env');

// Docker publica MySQL en 32768 y una instalación local escucha en 3306.
const PUERTOS = [...new Set([env.db.port, 3306, 32768])];

const base = {
  host: env.db.host,
  user: env.db.user,
  password: env.db.password,
  charset: 'utf8mb4',
  decimalNumbers: true,
  timezone: 'Z',
  allowPublicKeyRetrieval: true,
  connectTimeout: 5000
};

let pool;
let puerto;
let busqueda = null;

const crearPool = (p) => {
  const nuevo = mysql.createPool({
    ...base,
    port: p,
    database: env.db.database,
    waitForConnections: true,
    connectionLimit: env.db.connectionLimit,
    queueLimit: 0,
    enableKeepAlive: true,
    keepAliveInitialDelay: 0
  });

  nuevo.on('connection', (conexion) => {
    conexion.query("SET time_zone = '+00:00'");
  });

  nuevo.on('error', (error) => {
    console.error('[BD] Error en el pool:', error.message);
  });

  return nuevo;
};

const probarPuerto = async (p) => {
  const conexion = await mysql.createConnection({ ...base, port: p });
  await conexion.end();
};

// Elige el primer puerto que acepte conexiones y crea el pool definitivo.
const conectar = () => {
  if (!busqueda) {
    busqueda = (async () => {
      let ultimoError;

      for (const p of PUERTOS) {
        try {
          await probarPuerto(p);
          pool = crearPool(p);
          puerto = p;
          if (p !== env.db.port) {
            console.warn(`[BD] Puerto ${env.db.port} no disponible; usando ${p}.`);
          }
          return;
        } catch (error) {
          ultimoError = error;
        }
      }

      busqueda = null;
      throw ultimoError;
    })();
  }

  return busqueda;
};

const normalizarResultado = (resultado) => {
  if (Array.isArray(resultado)) {
    return { rows: resultado, rowCount: resultado.length };
  }

  return {
    rows: [],
    rowCount: resultado?.affectedRows ?? 0,
    affectedRows: resultado?.affectedRows ?? 0,
    insertId: resultado?.insertId ?? 0,
    changedRows: resultado?.changedRows ?? 0
  };
};

const query = async (texto, parametros = []) => {
  await conectar();
  const [resultado] = await pool.query(texto, parametros);
  return normalizarResultado(resultado);
};

const transaccion = async (fn) => {
  await conectar();
  const conexion = await pool.getConnection();

  try {
    await conexion.beginTransaction();
    const cliente = {
      query: async (texto, parametros = []) => {
        const [resultado] = await conexion.query(texto, parametros);
        return normalizarResultado(resultado);
      }
    };
    const resultado = await fn(cliente);
    await conexion.commit();
    return resultado;
  } catch (error) {
    await conexion.rollback();
    throw error;
  } finally {
    conexion.release();
  }
};

const obtenerPuerto = async () => {
  await conectar();
  return puerto;
};

const cerrar = async () => {
  if (pool) await pool.end();
};

module.exports = {
  get pool() {
    return pool;
  },
  query,
  transaccion,
  obtenerPuerto,
  cerrar,
  getConnection: async () => {
    await conectar();
    return pool.getConnection();
  }
};
