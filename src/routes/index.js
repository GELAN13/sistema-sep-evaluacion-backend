/** Registro de todas las rutas de la API. */
const express = require('express');

const authRoutes = require('./authRoutes');
const catalogosRoutes = require('./catalogosRoutes');
const solicitudesRoutes = require('./solicitudesRoutes');
const recuperacionRoutes = require('./recuperacionRoutes');
const evaluacionRoutes = require('./evaluacionRoutes');
const dashboardRoutes = require('./dashboardRoutes');
const adminRoutes = require('./adminRoutes');

const router = express.Router();

router.use('/auth', authRoutes);
router.use('/catalogos', catalogosRoutes);
router.use('/solicitudes', solicitudesRoutes);
router.use('/recuperacion', recuperacionRoutes);
router.use('/evaluacion', evaluacionRoutes);
router.use('/dashboard', dashboardRoutes);
router.use('/admin', adminRoutes);

module.exports = router;
