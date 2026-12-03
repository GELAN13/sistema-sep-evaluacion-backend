/**
 * Crea la base de datos (si no existe), aplica el esquema MySQL y carga los
 * datos iniciales.
 *
 * Uso: npm run db:setup
 */
const fs = require('fs');
const path = require('path');
const mysql = require('mysql2/promise');
const env = require('../src/config/env');
const db = require('../src/config/db');
const { sembrar } = require('./seed');

/** Normaliza los resultados de mysql2 a la forma usada por los servicios. */
const normalizar = (resultado) => {
  if (Array.isArray(resultado)) {
    return {
      rows: resultado,
      rowCount: resultado.length,
      affectedRows: resultado.length,
      insertId: 0
    };
  }
  return {
    rows: [],
    rowCount: resultado?.affectedRows ?? 0,
    affectedRows: resultado?.affectedRows ?? 0,
    insertId: resultado?.insertId ?? 0
  };
};

const main = async () => {
  const puerto = await db.obtenerPuerto();
  await db.cerrar();

  const conexionBase = {
    host: env.db.host,
    port: puerto,
    user: env.db.user,
    password: env.db.password,
    multipleStatements: true,
    allowPublicKeyRetrieval: true
  };

  const administrador = await mysql.createConnection(conexionBase);
  try {
    const nombreSeguro = String(env.db.database).replace(/`/g, '``');
    await administrador.query(
      `CREATE DATABASE IF NOT EXISTS \`${nombreSeguro}\`
       CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci`
    );
    console.log(`[BD] Base de datos "${env.db.database}" lista.`);
  } finally {
    await administrador.end();
  }

  const conexion = await mysql.createConnection({
    ...conexionBase,
    database: env.db.database
  });
  const cliente = {
    query: async (texto, parametros = []) => normalizar((await conexion.query(texto, parametros))[0])
  };

  try {
    const esquema = fs.readFileSync(path.resolve(__dirname, '../database/schema.sql'), 'utf8');
    console.log('[BD] Aplicando esquema MySQL...');
    await conexion.query(esquema);

    console.log('[BD] Cargando catálogos, instrumento y datos de demostración...');
    const conteos = await sembrar(cliente);

    console.log('\n[OK] Base de datos lista.');
    console.table(conteos);
    console.log('\nCuentas de acceso (contraseña: 123456)');
    console.log('  admin@sev.gob.mx      Administrador principal');
    console.log('  accesos@sev.gob.mx    Administrador de accesos');
    console.log('  consulta@sev.gob.mx   Consulta gerencial');
    console.log('  rectoria@uv.mx        Universidad (subsistema)');
    console.log('  fca@uv.mx             Institución / facultad');
  } catch (error) {
    console.error('[BD] Error al preparar la base de datos:', error.message);
    process.exitCode = 1;
  } finally {
    await conexion.end();
  }
};

main().catch((error) => {
  console.error('[BD] Error inesperado:', error.message);
  process.exit(1);
});
