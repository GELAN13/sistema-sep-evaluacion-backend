const catalogosService = require('../services/catalogosService');

/** Devuelve los catálogos públicos. */
exports.listar = async (req, res) => {
  const data = await catalogosService.obtenerCatalogos();
  res.json(data);
};

/** Devuelve el aviso de privacidad vigente. */
exports.aviso = async (req, res) => {
  const data = await catalogosService.obtenerAviso();
  res.json(data);
};

/** Devuelve los periodos disponibles. */
exports.periodos = async (req, res) => {
  const data = await catalogosService.listarPeriodos();
  res.json(data);
};
