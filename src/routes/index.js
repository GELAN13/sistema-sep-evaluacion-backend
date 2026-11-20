const express = require('express');

const authRoutes = require('./authRoutes');
const catalogosRoutes = require('./catalogosRoutes');
const evaluacionRoutes = require('./evaluacionRoutes');
const adminRoutes = require('./adminRoutes');

const router = express.Router();

router.use('/auth', authRoutes);
router.use('/catalogos', catalogosRoutes);
router.use('/evaluacion', evaluacionRoutes);
router.use('/admin', adminRoutes);

module.exports = router;
