const rateLimit = require('express-rate-limit');

const mensajeLimite = (texto) => ({
  mensaje: texto,
  codigo: 'DEMASIADAS_SOLICITUDES'
});

/** Límite general de peticiones a la API. */
const apiLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 900,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  message: mensajeLimite('Demasiadas solicitudes. Intente nuevamente en unos minutos.')
});

/** Limita los intentos fallidos de inicio de sesión. */
const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 30,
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

module.exports = { apiLimiter, loginLimiter, registroLimiter };
