/** Rutas del tablero y sus reportes. */
const express = require('express');

const dashboardController = require('../controllers/dashboardController');
const { verificarToken, permitirRoles } = require('../middlewares/authMiddleware');
const { ROLES } = require('../config/constants');
const { asyncHandler } = require('../utils/asyncHandler');

const router = express.Router();

router.use(
  verificarToken,
  permitirRoles(ROLES.PRINCIPAL, ROLES.CONSULTA, ROLES.SUBSISTEMA, ROLES.INSTITUCION)
);

router.get('/', asyncHandler(dashboardController.obtener));
router.get('/exportar.xlsx', asyncHandler(dashboardController.exportar));

module.exports = router;
