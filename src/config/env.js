/** Carga y valida las variables de entorno. */
const path = require('path');
const fs = require('fs');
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

const esProduccion = nodeEnv === 'production';
const esPrueba = nodeEnv === 'test';

const corsOrigins = (process.env.CORS_ORIGIN || 'http://localhost:5173')
  .split(',')
  .map((origen) => origen.trim().replace(/\/+$/, ''))
  .filter(Boolean);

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

/**
 * Número de saltos de proxy inverso que se confían (Caddy/Nginx/Railway = 1).
 * Sin esto, express-rate-limit no ve la IP real del usuario y bloquea a todos
 * los usuarios con la IP del proxy.
 */
const trustProxyEnv = process.env.TRUST_PROXY;
let trustProxy;
if (trustProxyEnv === undefined || trustProxyEnv === '') {
  trustProxy = esProduccion ? 1 : false;
} else if (/^\d+$/.test(trustProxyEnv)) {
  trustProxy = Number(trustProxyEnv);
} else if (trustProxyEnv === 'true') {
  trustProxy = 1;
} else if (trustProxyEnv === 'false') {
  trustProxy = false;
} else {
  throw new Error('TRUST_PROXY debe ser un número (p. ej. 1) o true/false.');
}

// Cuando la app corre detrás de Caddy/Traefik/Nginx el límite deja de ser "por
// proceso"; se documenta en DESPLIEGUE.md para escalar con Redis si se usan
// varias réplicas.
const apiRateLimit = Number(process.env.API_RATE_LIMIT) || 900;
const loginRateLimit = Number(process.env.LOGIN_RATE_LIMIT) || 20;

const maxUploadMb = Number(process.env.MAX_UPLOAD_MB) || 8;
if (!Number.isFinite(maxUploadMb) || maxUploadMb < 1 || maxUploadMb > 20) {
  throw new Error('MAX_UPLOAD_MB debe estar entre 1 y 20.');
}

let version = '2.0.0';
try {
  version = JSON.parse(fs.readFileSync(path.resolve(raiz, 'package.json'), 'utf8')).version;
} catch {
  // La versión es informativa; si no se puede leer se conserva el valor base.
}

const env = {
  version,
  nodeEnv,
  esProduccion,
  esPrueba,
  port: Number(process.env.PORT) || 4000,
  trustProxy,
  db: {
    host: process.env.DB_HOST,
    port: Number(process.env.DB_PORT) || 3306,
    user: process.env.DB_USER,
    password: process.env.DB_PASSWORD || '',
    database: process.env.DB_NAME,
    connectionLimit: Number(process.env.DB_CONNECTION_LIMIT) || 10,
    ssl: String(process.env.DB_SSL || 'false') === 'true',
    connectTimeout: Number(process.env.DB_CONNECT_TIMEOUT) || 8000
  },
  jwt: {
    secret: jwtSecret,
    expiresIn: process.env.JWT_EXPIRES_IN || '8h',
    issuer: process.env.JWT_ISSUER || 'sistema-sep-evaluacion'
  },
  bcryptRounds: Number(process.env.BCRYPT_ROUNDS) || (esProduccion ? 12 : 10),
  corsOrigins,
  appUrl: (process.env.APP_URL || 'http://localhost:5173').replace(/\/+$/, ''),
  uploadDir,
  maxUploadMb,
  apiRateLimit,
  loginRateLimit,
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

/**
 * Validaciones exclusivas de producción. Se ejecutan antes de abrir el puerto
 * para que un despliegue con secretos de demostración falle de inmediato en
 * lugar de quedar expuesto.
 */
const problemas = [];
const pareceLocal = (url) => /localhost|127\.0\.0\.1|0\.0\.0\.0/i.test(url);
const permiteInseguro = String(process.env.ALLOW_INSECURE_NETWORK || 'false') === 'true';

if (esProduccion) {
  if (/cambiar|ejemplo|demo|123456/i.test(jwtSecret)) {
    problemas.push('JWT_SECRET parece de ejemplo; genere una clave aleatoria de 64+ caracteres.');
  }
  if (!process.env.DB_PASSWORD) {
    problemas.push('DB_PASSWORD es obligatorio en producción.');
  }
  if (corsOrigins.length === 0) {
    problemas.push('CORS_ORIGIN debe declarar el dominio público del frontend.');
  }
  if (!permiteInseguro) {
    for (const origen of corsOrigins) {
      if (!origen.startsWith('https://') || pareceLocal(origen)) {
        problemas.push(`CORS_ORIGIN debe ser HTTPS y no local: "${origen}".`);
      }
    }
    if (!env.appUrl.startsWith('https://') || pareceLocal(env.appUrl)) {
      problemas.push('APP_URL debe ser la URL HTTPS pública del sistema.');
    }
  }
  if (['minioadmin', 'admin', 'password', ''].includes(env.minio.accessKey)) {
    problemas.push('MINIO_ACCESS_KEY usa un valor por defecto; cámbielo en producción.');
  }
  if (['minioadmin', 'admin', 'password', ''].includes(env.minio.secretKey)) {
    problemas.push('MINIO_SECRET_KEY usa un valor por defecto; cámbielo en producción.');
  }
  if (env.minio.secretKey.length < 16) {
    problemas.push('MINIO_SECRET_KEY debe tener al menos 16 caracteres.');
  }
  if (env.mail.mode === 'ethereal') {
    problemas.push('MAIL_MODE=ethereal no debe usarse en producción. Use smtp o console.');
  }
}

if (problemas.length > 0) {
  throw new Error(
    'Configuración de producción inválida:\n - ' + problemas.join('\n - ')
  );
}

if (esProduccion && mailMode === 'console') {
  console.warn(
    '[CONFIG] MAIL_MODE=console: los correos NO se enviarán realmente. ' +
      'Configure SMTP antes de operar con usuarios reales.'
  );
}

module.exports = env;
