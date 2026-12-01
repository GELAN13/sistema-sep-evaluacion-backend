const { Pool } = require('pg');
const env = require('./env');

const pool = new Pool({
  host: env.db.host,
  port: env.db.port,
  user: env.db.user,
  password: env.db.password,
  database: env.db.database,
  max: env.db.max,
  idleTimeoutMillis: 30000,
  connectionTimeoutMillis: 10000,
  ssl: env.db.ssl ? { rejectUnauthorized: false } : false
});

pool.on('error', (error) => {
  console.error('[BD] Error inesperado en un cliente del pool:', error.message);
});

/**
 * Ejecuta una consulta y devuelve directamente el resultado de pg
 * ({ rows, rowCount }). Todos los servicios trabajan con `rows`.
 */
const query = (texto, parametros = []) => pool.query(texto, parametros);

/**
 * Envuelve un bloque de operaciones en una transacción atómica.
 */
const transaccion = async (fn) => {
  const cliente = await pool.connect();
  try {
    await cliente.query('BEGIN');
    const resultado = await fn(cliente);
    await cliente.query('COMMIT');
    return resultado;
  } catch (error) {
    await cliente.query('ROLLBACK');
    throw error;
  } finally {
    cliente.release();
  }
};

module.exports = { pool, query, transaccion };
