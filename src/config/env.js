const path = require('path');
require('dotenv').config({ path: path.resolve(__dirname, '../../.env'), quiet: true });

const REQUERIDAS = ['DB_HOST', 'DB_USER', 'DB_NAME', 'JWT_SECRET'];
const faltantes = REQUERIDAS.filter((clave) => !process.env[clave]);

if (faltantes.length > 0) {
  throw new Error(
    `Faltan variables de entorno obligatorias: ${faltantes.join(', ')}. ` +
      'Revise el archivo backend/.env (puede tomar como base .env.example).'
  );
}

const jwtSecret = process.env.JWT_SECRET;
if (jwtSecret.length < 32) {
  throw new Error('JWT_SECRET debe tener al menos 32 caracteres.');
}

const ambientesValidos = ['development', 'test', 'production'];
const nodeEnv = process.env.NODE_ENV || 'development';
if (!ambientesValidos.includes(nodeEnv)) {
  throw new Error(`NODE_ENV inválido: ${nodeEnv}`);
}

const corsOrigins = (process.env.CORS_ORIGIN || 'http://localhost:5173')
  .split(',')
  .map((origen) => origen.trim())
  .filter(Boolean);

const raiz = path.resolve(__dirname, '../..');
const uploadDir = path.resolve(raiz, process.env.UPLOAD_DIR || 'uploads/validaciones');

const env = {
  nodeEnv,
  esProduccion: nodeEnv === 'production',
  port: Number(process.env.PORT) || 4000,
  db: {
    host: process.env.DB_HOST,
    port: Number(process.env.DB_PORT) || 5432,
    user: process.env.DB_USER,
    password: process.env.DB_PASSWORD || '',
    database: process.env.DB_NAME,
    ssl: String(process.env.DB_SSL || 'false') === 'true',
    max: Number(process.env.DB_POOL_MAX) || 10
  },
  jwt: {
    secret: jwtSecret,
    expiresIn: process.env.JWT_EXPIRES_IN || '8h'
  },
  corsOrigins,
  appUrl: process.env.APP_URL || 'http://localhost:5173',
  uploadDir,
  maxUploadMb: Number(process.env.MAX_UPLOAD_MB) || 8,
  mail: {
    mode: (process.env.MAIL_MODE || 'console').toLowerCase(),
    from: process.env.MAIL_FROM || 'Sistema de Evaluación SEV <no-responder@sev.gob.mx>',
    host: process.env.SMTP_HOST || '',
    port: Number(process.env.SMTP_PORT) || 587,
    secure: String(process.env.SMTP_SECURE || 'false') === 'true',
    user: process.env.SMTP_USER || '',
    pass: process.env.SMTP_PASS || ''
  }
};

module.exports = env;
