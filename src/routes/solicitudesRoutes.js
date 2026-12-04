/** Rutas de solicitudes de acceso. */
const express = require('express');

const solicitudesController = require('../controllers/solicitudesController');
const { registrar } = require('../controllers/solicitudesController');
const { recibirDocumento } = require('../middlewares/upload');
const { registroLimiter } = require('../middlewares/rateLimiters');
const { asyncHandler } = require('../utils/asyncHandler');

const router = express.Router();

router.post('/', registroLimiter, recibirDocumento, asyncHandler(registrar));
router.get('/folio/:folio', asyncHandler(solicitudesController.consultarFolio));

module.exports = router;
