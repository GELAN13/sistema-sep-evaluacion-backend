const catalogosService = require('../services/catalogosService');

exports.listar = async (req, res) => {
  const data = await catalogosService.obtenerCatalogos();
  res.json(data);
};

exports.aviso = async (req, res) => {
  const data = await catalogosService.obtenerAviso();
  res.json(data);
};

exports.periodos = async (req, res) => {
  const data = await catalogosService.listarPeriodos();
  res.json(data);
};
