const express = require('express');

const adminController = require('../controllers/adminController');
const { verificarToken, permitirRoles } = require('../middlewares/authMiddleware');
const { ROLES } = require('../utils/validators');
const { asyncHandler } = require('../utils/asyncHandler');

const router = express.Router();

// Todo el módulo administrativo es exclusivo de la autoridad educativa.
router.use(verificarToken, permitirRoles(ROLES.PRINCIPAL));

router.get('/usuarios', asyncHandler(adminController.listarUsuarios));
router.patch('/usuarios/:id/estado', asyncHandler(adminController.cambiarEstadoUsuario));

module.exports = router;
