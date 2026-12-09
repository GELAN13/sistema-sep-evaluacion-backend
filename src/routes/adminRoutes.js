/** Rutas del panel administrativo. */
const express = require('express');

const adminController = require('../controllers/adminController');
const solicitudesController = require('../controllers/solicitudesController');
const recuperacionController = require('../controllers/recuperacionController');
const periodosController = require('../controllers/periodosController');
const {
  verificarToken,
  exigirPasswordActualizada,
  permitirAdmin,
  permitirRoles
} = require('../middlewares/authMiddleware');
const { ROLES } = require('../config/constants');
const { asyncHandler } = require('../utils/asyncHandler');

const router = express.Router();

router.use(verificarToken, exigirPasswordActualizada, permitirAdmin);

// Solicitudes de acceso, recuperaciones y reaperturas: administrador principal y de accesos.
router.get('/solicitudes/catalogos', asyncHandler(solicitudesController.catalogos));
router.get('/solicitudes', asyncHandler(solicitudesController.listar));
router.get('/solicitudes/:id', asyncHandler(solicitudesController.detalle));
router.get('/solicitudes/:id/documento', asyncHandler(solicitudesController.documento));
router.post('/solicitudes/:id/aprobar', asyncHandler(solicitudesController.aprobar));
router.post('/solicitudes/:id/rechazar', asyncHandler(solicitudesController.rechazar));

router.get('/recuperaciones', asyncHandler(recuperacionController.listar));
router.post('/recuperaciones/:id/aprobar', asyncHandler(recuperacionController.aprobar));
router.post('/recuperaciones/:id/rechazar', asyncHandler(recuperacionController.rechazar));

router.get('/reaperturas', asyncHandler(adminController.reaperturas));
router.post('/reaperturas/:id/autorizar', asyncHandler(adminController.autorizarReapertura));
router.post('/reaperturas/:id/rechazar', asyncHandler(adminController.rechazarReapertura));

// Instrumento, periodos, avisos y cuentas: solo administrador principal.
router.use(permitirRoles(ROLES.PRINCIPAL));

router.get('/usuarios', asyncHandler(adminController.listarUsuarios));
router.post('/usuarios', asyncHandler(adminController.crearUsuario));
router.patch('/usuarios/:id/estado', asyncHandler(adminController.cambiarEstadoUsuario));
router.post('/usuarios/:id/restablecer', asyncHandler(adminController.restablecerPassword));
router.get('/bitacora', asyncHandler(adminController.bitacora));

router.get('/periodos', asyncHandler(periodosController.listar));
router.post('/periodos', asyncHandler(periodosController.crear));
router.post('/periodos/:id/abrir', asyncHandler(periodosController.abrir));
router.post('/periodos/:id/cerrar', asyncHandler(periodosController.cerrar));

router.get('/aviso', asyncHandler(periodosController.aviso));
router.post('/aviso', asyncHandler(periodosController.publicarAviso));

router.get('/instrumento', asyncHandler(periodosController.instrumento));
router.get('/escala', asyncHandler(periodosController.escala));
router.patch('/escala/:valor', asyncHandler(periodosController.actualizarNivel));
router.post('/rubros/:rubroId/preguntas', asyncHandler(periodosController.agregarPregunta));
router.patch('/rubros/:id', asyncHandler(periodosController.actualizarRubro));
router.patch('/preguntas/:id', asyncHandler(periodosController.actualizarPregunta));

module.exports = router;
