/** Rutas de catálogos públicos. */
const express = require('express');

const catalogosController = require('../controllers/catalogosController');
const { asyncHandler } = require('../utils/asyncHandler');

const router = express.Router();

// Catálogos públicos: se usan en el formulario de registro y en el login.
router.get('/', asyncHandler(catalogosController.listar));
router.get('/aviso', asyncHandler(catalogosController.aviso));
router.get('/periodos', asyncHandler(catalogosController.periodos));

module.exports = router;
