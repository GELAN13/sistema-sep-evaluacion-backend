const express = require('express');

const evaluacionController = require('../controllers/evaluacionController');
const { verificarToken, permitirRoles } = require('../middlewares/authMiddleware');
const { ROLES } = require('../utils/validators');
const { asyncHandler } = require('../utils/asyncHandler');

const router = express.Router();

// Solo las instituciones responden el cuestionario.
router.get(
  '/cuestionario',
  verificarToken,
  permitirRoles(ROLES.INSTITUCION),
  asyncHandler(evaluacionController.getCuestionario)
);

router.post(
  '/cuestionario',
  verificarToken,
  permitirRoles(ROLES.INSTITUCION),
  asyncHandler(evaluacionController.postRespuestas)
);

// Todos los roles consultan dashboard, pero el servicio limita el alcance.
router.get(
  '/dashboard',
  verificarToken,
  permitirRoles(ROLES.PRINCIPAL, ROLES.SUBSISTEMA, ROLES.INSTITUCION),
  asyncHandler(evaluacionController.getDashboard)
);

module.exports = router;
