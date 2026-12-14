const rateLimit = require('express-rate-limit');
const env = require('../config/env');

const mensajeLimite = (texto) => ({
  mensaje: texto,
  codigo: 'DEMASIADAS_SOLICITUDES'
});

/** Límite general de peticiones a la API. */
const apiLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: env.apiRateLimit,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  message: mensajeLimite('Demasiadas solicitudes. Intente nuevamente en unos minutos.')
});

/** Limita los intentos fallidos de inicio de sesión. */
const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: env.loginRateLimit,
  skipSuccessfulRequests: true,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  message: mensajeLimite('Demasiados intentos de acceso fallidos. Espere 15 minutos.')
});

/** Limita el registro público de solicitudes. */
const registroLimiter = rateLimit({
  windowMs: 60 * 60 * 1000,
  limit: 12,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  message: mensajeLimite('Se alcanzó el límite de registros. Intente más tarde.')
});

/** Limita las solicitudes públicas de recuperación de contraseña. */
const recuperacionLimiter = rateLimit({
  windowMs: 60 * 60 * 1000,
  limit: 8,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  message: mensajeLimite('Se alcanzó el límite de solicitudes de recuperación. Intente más tarde.')
});

/** Limita las consultas públicas por folio. */
const consultaPublicaLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 120,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  message: mensajeLimite('Demasiadas consultas. Intente nuevamente en unos minutos.')
});

module.exports = {
  apiLimiter,
  loginLimiter,
  registroLimiter,
  recuperacionLimiter,
  consultaPublicaLimiter
};
