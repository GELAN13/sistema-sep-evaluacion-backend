/** Rutas de la evaluación institucional. */
const express = require('express');

const evaluacionController = require('../controllers/evaluacionController');
const {
  verificarToken,
  exigirPasswordActualizada,
  permitirRoles
} = require('../middlewares/authMiddleware');
const { ROLES } = require('../config/constants');
const { asyncHandler } = require('../utils/asyncHandler');

const router = express.Router();

// Solo las instituciones responden el cuestionario y consultan sus resultados.
router.use(verificarToken, exigirPasswordActualizada, permitirRoles(ROLES.INSTITUCION));

router.get('/cuestionario', asyncHandler(evaluacionController.cuestionario));
router.post('/aviso', asyncHandler(evaluacionController.aceptarAviso));
router.post('/respuestas', asyncHandler(evaluacionController.guardarRespuestas));
router.post('/externa', asyncHandler(evaluacionController.guardarExterna));
router.post('/cerrar', asyncHandler(evaluacionController.cerrar));
router.post('/reapertura', asyncHandler(evaluacionController.solicitarReapertura));

router.get('/resultados', asyncHandler(evaluacionController.resultados));
router.get('/historico', asyncHandler(evaluacionController.historico));

module.exports = router;
