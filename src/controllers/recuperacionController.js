const recuperacionService = require('../services/recuperacionService');

/** Registra una solicitud pública de recuperación de contraseña. */
exports.solicitar = async (req, res) => {
  const resultado = await recuperacionService.solicitar(req.body || {});
  res.status(201).json(resultado);
};

/** Consulta el estado de una solicitud por folio. */
exports.consultarFolio = async (req, res) => {
  const solicitud = await recuperacionService.consultarFolio(req.params.folio);
  res.json({ solicitud });
};

/** Lista las solicitudes de recuperación para el panel administrativo. */
exports.listar = async (req, res) => {
  const data = await recuperacionService.listar(req.query);
  res.json(data);
};

/** Aprueba una solicitud y envía la contraseña temporal. */
exports.aprobar = async (req, res) => {
  const resultado = await recuperacionService.aprobar(req.params.id, req.usuario.id);
  res.json(resultado);
};

/** Rechaza una solicitud indicando el motivo. */
exports.rechazar = async (req, res) => {
  const resultado = await recuperacionService.rechazar(
    req.params.id,
    req.body?.motivo,
    req.usuario.id
  );
  res.json(resultado);
};
