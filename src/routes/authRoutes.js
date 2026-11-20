const express = require('express');

const authController = require('../controllers/authController');
const { verificarToken } = require('../middlewares/authMiddleware');
const { loginLimiter, registroLimiter } = require('../middlewares/rateLimiters');
const { asyncHandler } = require('../utils/asyncHandler');

const router = express.Router();

router.post('/login', loginLimiter, asyncHandler(authController.login));
router.post('/registro', registroLimiter, asyncHandler(authController.registrar));
router.get('/perfil', verificarToken, asyncHandler(authController.perfil));

module.exports = router;
