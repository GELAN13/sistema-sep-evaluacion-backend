const solicitudesService = require('../services/solicitudesService');

/** Registra una solicitud de acceso. */
exports.registrar = async (req, res) => {
  const resultado = await solicitudesService.registrar(req.body || {}, req.file);
  res.status(201).json(resultado);
};

/** Consulta una solicitud por folio. */
exports.consultarFolio = async (req, res) => {
  const solicitud = await solicitudesService.consultarFolio(req.params.folio);
  res.json({ solicitud });
};

/** Lista las solicitudes. */
exports.listar = async (req, res) => {
  const data = await solicitudesService.listar(req.query);
  res.json(data);
};

/** Devuelve el detalle de una solicitud. */
exports.detalle = async (req, res) => {
  const solicitud = await solicitudesService.obtenerPorId(req.params.id);
  res.json({ solicitud });
};

/** Entrega el documento de validación para previsualización. */
exports.documento = async (req, res) => {
  const solicitud = await solicitudesService.obtenerPorId(req.params.id);
  const { flujo, tamano, nombre, mime } = await solicitudesService.abrirDocumento(solicitud);

  const nombreArchivo = String(nombre || 'documento-validacion');
  const nombreAscii = nombreArchivo.replace(/[^\x20-\x7E]/g, '_').replace(/["\\]/g, '');
  res.setHeader('Content-Type', mime || 'application/octet-stream');
  res.setHeader(
    'Content-Disposition',
    `inline; filename="${nombreAscii}"; filename*=UTF-8''${encodeURIComponent(nombreArchivo)}`
  );
  if (tamano) res.setHeader('Content-Length', tamano);

  flujo.on('error', (error) => {
    console.error('[Documento] Error al transmitir el archivo:', error.message);
    if (!res.headersSent) {
      res.status(500).json({ mensaje: 'No fue posible descargar el documento.' });
    } else {
      res.destroy(error);
    }
  });
  flujo.pipe(res);
};

/** Aprueba una solicitud. */
exports.aprobar = async (req, res) => {
  const resultado = await solicitudesService.aprobar(req.params.id, req.usuario.id);
  res.json(resultado);
};

/** Rechaza una solicitud. */
exports.rechazar = async (req, res) => {
  const resultado = await solicitudesService.rechazar(
    req.params.id,
    req.body?.motivo,
    req.usuario.id
  );
  res.json(resultado);
};

/** Devuelve los catálogos del panel. */
exports.catalogos = async (req, res) => {
  const data = await solicitudesService.catalogosParaAdmin();
  res.json(data);
};
