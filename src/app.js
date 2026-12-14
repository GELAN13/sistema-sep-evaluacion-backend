/** Configuración de Express: seguridad, CORS y rutas. */
const express = require('express');
const cors = require('cors');
const helmet = require('helmet');

const env = require('./config/env');
const db = require('./config/db');
const minio = require('./config/minio');
const routes = require('./routes');
const { notFound, errorHandler } = require('./middlewares/errorHandler');
const { apiLimiter } = require('./middlewares/rateLimiters');
const { ejecutarConContexto } = require('./middlewares/requestContext');
const { AppError } = require('./utils/AppError');
const { asyncHandler } = require('./utils/asyncHandler');

const app = express();

app.disable('x-powered-by');
// Detrás de Caddy/Nginx/Railway/Traefik se debe confiar en el proxy para que
// req.ip y express-rate-limit vean la IP real del usuario y no la del proxy.
app.set('trust proxy', env.trustProxy);
// La auditoría toma IP y user-agent de este contexto en todas las peticiones.
app.use(ejecutarConContexto);
// Sin ETag ni caché: las respuestas dependen del rol autenticado.
app.set('etag', false);
app.use('/api', (req, res, next) => {
  res.set('Cache-Control', 'no-store');
  next();
});

app.use(helmet({ crossOriginResourcePolicy: { policy: 'cross-origin' } }));

app.use(
  cors({
    origin(origin, callback) {
      // Peticiones sin Origin (curl, health checks) son permitidas.
      if (!origin || env.corsOrigins.includes(origin)) {
        return callback(null, true);
      }
      return callback(
        new AppError(403, `Origen no permitido por CORS: ${origin}`, 'CORS_NO_PERMITIDO')
      );
    },
    methods: ['GET', 'POST', 'PATCH', 'PUT', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization']
  })
);

app.use(express.json({ limit: '100kb' }));

// Registro breve de peticiones en desarrollo.
if (!env.esProduccion) {
  app.use((req, res, next) => {
    const inicio = Date.now();
    res.on('finish', () => {
      const ms = Date.now() - inicio;
      console.log(
        `${new Date().toISOString()} ${req.method} ${req.originalUrl} -> ${res.statusCode} (${ms} ms)`
      );
    });
    next();
  });
}

app.get('/api/health', asyncHandler(async (req, res) => {
  const { rows } = await db.query('SELECT 1 AS ok');

  let almacenamiento = 'desconectado';
  try {
    await minio.estado();
    almacenamiento = 'conectado';
  } catch (error) {
    almacenamiento = 'desconectado';
  }

  res.json({
    estado: 'ok',
    servicio: 'Sistema de Evaluación Institucional SEP',
    base_datos: rows[0].ok === 1 ? 'conectada' : 'sin conexión',
    almacenamiento,
    timestamp: new Date().toISOString()
  });
}));

app.use('/api', apiLimiter, routes);

app.use(notFound);
app.use(errorHandler);

module.exports = app;
