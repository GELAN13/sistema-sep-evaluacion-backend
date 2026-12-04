/** Rutas de autenticación. */
const express = require('express');

const authController = require('../controllers/authController');
const { verificarToken } = require('../middlewares/authMiddleware');
const { loginLimiter } = require('../middlewares/rateLimiters');
const { asyncHandler } = require('../utils/asyncHandler');

const router = express.Router();

router.post('/login', loginLimiter, asyncHandler(authController.login));
router.get('/perfil', verificarToken, asyncHandler(authController.perfil));
router.patch('/password', verificarToken, asyncHandler(authController.cambiarPassword));

module.exports = router;
