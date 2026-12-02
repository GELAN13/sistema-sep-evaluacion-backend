const solicitudesService = require('../services/solicitudesService');

exports.registrar = async (req, res) => {
  const resultado = await solicitudesService.registrar(req.body || {}, req.file);
  res.status(201).json(resultado);
};

exports.consultarFolio = async (req, res) => {
  const solicitud = await solicitudesService.consultarFolio(req.params.folio);
  res.json({ solicitud });
};

exports.listar = async (req, res) => {
  const data = await solicitudesService.listar(req.query);
  res.json(data);
};

exports.detalle = async (req, res) => {
  const solicitud = await solicitudesService.obtenerPorId(req.params.id);
  res.json({ solicitud });
};

exports.documento = async (req, res) => {
  const solicitud = await solicitudesService.obtenerPorId(req.params.id);
  const { flujo, tamano, nombre, mime } = await solicitudesService.abrirDocumento(solicitud);

  res.setHeader('Content-Type', mime || 'application/octet-stream');
  res.setHeader(
    'Content-Disposition',
    `inline; filename="${encodeURIComponent(nombre).replace(/['"]/g, '')}"`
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

exports.aprobar = async (req, res) => {
  const resultado = await solicitudesService.aprobar(req.params.id, req.usuario.id);
  res.json(resultado);
};

exports.rechazar = async (req, res) => {
  const resultado = await solicitudesService.rechazar(
    req.params.id,
    req.body?.motivo,
    req.usuario.id
  );
  res.json(resultado);
};

exports.catalogos = async (req, res) => {
  const data = await solicitudesService.catalogosParaAdmin();
  res.json(data);
};
