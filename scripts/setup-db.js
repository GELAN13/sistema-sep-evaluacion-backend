/**
 * Crea la base de datos (si no existe), aplica el esquema PostgreSQL y carga
 * los datos iniciales.
 *
 * Uso: npm run db:setup
 */
const fs = require('fs');
const path = require('path');
const { Client } = require('pg');
const env = require('../src/config/env');
const { sembrar } = require('./seed');

const conexion = (database) => ({
  host: env.db.host,
  port: env.db.port,
  user: env.db.user,
  password: env.db.password,
  database,
  ssl: env.db.ssl ? { rejectUnauthorized: false } : false
});

const main = async () => {
  const clienteAdmin = new Client(conexion('postgres'));
  await clienteAdmin.connect();
  try {
    const existe = await clienteAdmin.query('SELECT 1 FROM pg_database WHERE datname = $1', [
      env.db.database
    ]);
    if (existe.rows.length === 0) {
      // El nombre se valida contra el catálogo y se escapa como identificador.
      const nombreSeguro = env.db.database.replace(/"/g, '""');
      await clienteAdmin.query(`CREATE DATABASE "${nombreSeguro}"`);
      console.log(`[BD] Base de datos "${env.db.database}" creada.`);
    } else {
      console.log(`[BD] Base de datos "${env.db.database}" encontrada.`);
    }
  } finally {
    await clienteAdmin.end();
  }

  const cliente = new Client(conexion(env.db.database));
  await cliente.connect();
  try {
    const esquema = fs.readFileSync(path.resolve(__dirname, '../database/schema.sql'), 'utf8');
    console.log('[BD] Aplicando esquema...');
    await cliente.query(esquema);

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
    await cliente.end();
  }
};

main();
