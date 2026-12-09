/** Carga y valida las variables de entorno. */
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

/** Interpreta TRUST_PROXY para Express (false, true, número o rango). */
const parsearTrustProxy = (valor) => {
  if (valor === undefined || valor === '') return false;
  if (valor === 'true') return true;
  if (valor === 'false') return false;
  const numero = Number(valor);
  return Number.isNaN(numero) ? valor : numero;
};

const raiz = path.resolve(__dirname, '../..');
const uploadDir = path.resolve(raiz, process.env.UPLOAD_DIR || 'uploads/validaciones');

const modosCorreoValidos = ['console', 'ethereal', 'smtp'];
const mailMode = (process.env.MAIL_MODE || 'console').toLowerCase();
if (!modosCorreoValidos.includes(mailMode)) {
  throw new Error(
    `MAIL_MODE inválido: "${process.env.MAIL_MODE}". Use console, ethereal o smtp en backend/.env.`
  );
}
if (mailMode === 'smtp' && !process.env.SMTP_HOST) {
  throw new Error(
    'MAIL_MODE=smtp requiere SMTP_HOST, SMTP_PORT, SMTP_USER y SMTP_PASS en backend/.env.'
  );
}

// Avisos de configuración para despliegues en producción.
if (nodeEnv === 'production') {
  if (mailMode === 'console') {
    console.warn(
      '[CONFIG] MAIL_MODE=console en producción: los correos de recuperación no se entregarán a buzones reales.'
    );
  }
  if (corsOrigins.some((origen) => /localhost|127\.0\.0\.1/.test(origen))) {
    console.warn(
      '[CONFIG] CORS_ORIGIN contiene direcciones locales en producción. Ajuste el dominio público.'
    );
  }
  if (/localhost|127\.0\.0\.1/.test(process.env.APP_URL || '')) {
    console.warn(
      '[CONFIG] APP_URL apunta a localhost en producción. Los enlaces de los correos serán incorrectos.'
    );
  }
}

const env = {
  nodeEnv,
  esProduccion: nodeEnv === 'production',
  port: Number(process.env.PORT) || 4000,
  trustProxy: parsearTrustProxy(process.env.TRUST_PROXY),
  db: {
    host: process.env.DB_HOST,
    port: Number(process.env.DB_PORT) || 3306,
    user: process.env.DB_USER,
    password: process.env.DB_PASSWORD || '',
    database: process.env.DB_NAME,
    connectionLimit: Number(process.env.DB_CONNECTION_LIMIT) || 10
  },
  jwt: {
    secret: jwtSecret,
    expiresIn: process.env.JWT_EXPIRES_IN || '8h'
  },
  corsOrigins,
  appUrl: process.env.APP_URL || 'http://localhost:5173',
  uploadDir,
  maxUploadMb: Number(process.env.MAX_UPLOAD_MB) || 8,
  minio: {
    endPoint: process.env.MINIO_ENDPOINT || '127.0.0.1',
    port: Number(process.env.MINIO_PORT) || 9000,
    useSSL: String(process.env.MINIO_USE_SSL || 'false') === 'true',
    accessKey: process.env.MINIO_ACCESS_KEY || 'minioadmin',
    secretKey: process.env.MINIO_SECRET_KEY || 'minioadmin',
    bucket: process.env.MINIO_BUCKET || 'sistema-sep-documentos',
    region: process.env.MINIO_REGION || 'us-east-1'
  },
  mail: {
    mode: mailMode,
    from: process.env.MAIL_FROM || 'Sistema de Evaluación SEV <no-responder@sev.gob.mx>',
    host: process.env.SMTP_HOST || '',
    port: Number(process.env.SMTP_PORT) || 587,
    secure: String(process.env.SMTP_SECURE || 'false') === 'true',
    user: process.env.SMTP_USER || '',
    pass: process.env.SMTP_PASS || ''
  }
};

module.exports = env;
