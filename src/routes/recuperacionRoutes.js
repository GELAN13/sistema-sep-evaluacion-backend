/** Rutas públicas de recuperación de contraseña. */
const express = require('express');

const recuperacionController = require('../controllers/recuperacionController');
const {
  recuperacionLimiter,
  consultaPublicaLimiter
} = require('../middlewares/rateLimiters');
const { asyncHandler } = require('../utils/asyncHandler');

const router = express.Router();

router.post('/', recuperacionLimiter, asyncHandler(recuperacionController.solicitar));
router.get(
  '/folio/:folio',
  consultaPublicaLimiter,
  asyncHandler(recuperacionController.consultarFolio)
);

module.exports = router;
