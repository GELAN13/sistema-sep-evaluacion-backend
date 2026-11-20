const express = require('express');

const catalogosController = require('../controllers/catalogosController');
const { asyncHandler } = require('../utils/asyncHandler');

const router = express.Router();

// Catálogos públicos: se usan en el formulario de registro.
router.get('/', asyncHandler(catalogosController.listar));

module.exports = router;
