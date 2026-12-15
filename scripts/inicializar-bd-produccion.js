/**
 * Inicializa una base de datos de producción:
 *   1. Aplica database/01-schema.sql (estructura).
 *   2. Aplica database/02-catalogos.sql (catálogos, instrumento y aviso).
 *   3. Crea el administrador principal con las variables ADMIN_EMAIL,
 *      ADMIN_PASSWORD y, opcionalmente, ADMIN_NOMBRE y ADMIN_CARGO.
 *   4. Instala los jobs de mantenimiento y las protecciones de integridad.
 *
 * No carga usuarios ni cuestionarios de demostración.
 *
 * Uso:
 *   npm run db:prod
 *
 * Si la base ya tiene usuarios, el script se detiene para no borrar datos.
 * Para reiniciar de forma deliberada una base de pruebas: FORCE_DB_INIT=true
 */
const fs = require('fs');
const path = require('path');
const mysql = require('mysql2/promise');
const bcrypt = require('bcryptjs');

const env = require('../src/config/env');
const { normalizarEmail, validarEmail, validarPassword } = require('../src/utils/validators');
const { instalar: instalarJobs } = require('./instalar-jobs-bd');

const RUTA_ESQUEMA = path.resolve(__dirname, '../database/01-schema.sql');
const RUTA_CATALOGOS = path.resolve(__dirname, '../database/02-catalogos.sql');

const COMUNES = new Set([
  '12345678',
  '123456789',
  'password',
  'password1',
  'admin123',
  'sevevaluacion',
  'qwerty123',
  'veracruz2026'
]);

/** Valida que la contraseña del administrador sea razonablemente fuerte. */
const validarPasswordAdmin = (password) => {
  validarPassword(password, 'contraseña del administrador');
  if (password.length < 12) {
    throw new Error('ADMIN_PASSWORD debe tener al menos 12 caracteres.');
  }
  if (!/[a-z]/.test(password) || !/[A-Z]/.test(password) || !/\d/.test(password)) {
    throw new Error('ADMIN_PASSWORD debe incluir mayúsculas, minúsculas y al menos un número.');
  }
  if (COMUNES.has(password.toLowerCase())) {
    throw new Error('ADMIN_PASSWORD es una contraseña común; elija una distinta.');
  }
  return password;
};

const conectar = async () => {
  const base = {
    host: env.db.host,
    port: env.db.port,
    user: env.db.user,
    password: env.db.password,
    charset: 'utf8mb4',
    allowPublicKeyRetrieval: true,
    connectTimeout: env.db.connectTimeout,
    ...(env.db.ssl ? { ssl: { rejectUnauthorized: false } } : {})
  };

  try {
    return await mysql.createConnection({ ...base, database: env.db.database, multipleStatements: true });
  } catch (error) {
    if (error.code !== 'ER_BAD_DB_ERROR') throw error;

    const administrador = await mysql.createConnection(base);
    try {
      const nombreSeguro = String(env.db.database).replace(/`/g, '``');
      await administrador.query(
        `CREATE DATABASE IF NOT EXISTS \`${nombreSeguro}\`
         CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci`
      );
      console.log(`[BD] Base de datos "${env.db.database}" creada.`);
    } finally {
      await administrador.end();
    }

    return mysql.createConnection({ ...base, database: env.db.database, multipleStatements: true });
  }
};

const main = async () => {
  const email = normalizarEmail(process.env.ADMIN_EMAIL);
  const password = process.env.ADMIN_PASSWORD || '';

  if (!email) {
    throw new Error('Defina ADMIN_EMAIL con el correo del administrador principal.');
  }
  validarEmail(email);
  validarPasswordAdmin(password);

  if (!env.esProduccion) {
    console.warn('[AVISO] NODE_ENV no es "production"; se inicializará igualmente la base configurada.');
  }

  const conexion = await conectar();
  try {
    const [tablas] = await conexion.query(
      `SELECT COUNT(*) AS total
       FROM information_schema.tables
       WHERE table_schema = DATABASE() AND table_name = 'usuarios'`
    );

    if (Number(tablas[0].total) > 0) {
      const [usuarios] = await conexion.query('SELECT COUNT(*) AS total FROM usuarios');
      const existentes = Number(usuarios[0].total);
      if (existentes > 0 && process.env.FORCE_DB_INIT !== 'true') {
        throw new Error(
          `La base "${env.db.database}" ya tiene ${existentes} usuario(s). ` +
            'No se aplicó nada para evitar pérdida de datos. ' +
            'Si realmente desea reiniciarla, ejecute con FORCE_DB_INIT=true.'
        );
      }
    }

    console.log('[BD] Aplicando estructura (database/01-schema.sql)...');
    await conexion.query(fs.readFileSync(RUTA_ESQUEMA, 'utf8'));

    console.log('[BD] Cargando catálogos, instrumento y aviso de privacidad...');
    await conexion.query(fs.readFileSync(RUTA_CATALOGOS, 'utf8'));

    console.log('[BD] Instalando jobs de mantenimiento y protecciones...');
    await instalarJobs(async (sql, parametros = []) => {
      const [rows] = await conexion.query(sql, parametros);
      return { rows };
    });

    const hash = await bcrypt.hash(password, env.bcryptRounds);
    await conexion.query(
      `INSERT INTO usuarios
        (nombre_completo, titulo, cargo, email, password_hash, rol, debe_cambiar_password, activo)
       VALUES (?, ?, ?, ?, ?, 'ROL_PRINCIPAL', 1, 1)`,
      [
        process.env.ADMIN_NOMBRE || 'Administrador del Sistema',
        process.env.ADMIN_TITULO || 'Lic.',
        process.env.ADMIN_CARGO || 'Dirección General de Evaluación',
        email,
        hash
      ]
    );

    console.log('\n[OK] Base de datos de producción lista.');
    console.log(`     Administrador: ${email}`);
    console.log('     En el primer acceso se solicitará cambiar la contraseña.');
  } finally {
    await conexion.end();
  }
};

main().catch((error) => {
  console.error(`[BD] ${error.message}`);
  process.exit(1);
});
