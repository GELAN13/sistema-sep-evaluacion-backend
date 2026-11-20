const catalogosService = require('../services/catalogosService');

exports.listar = async (req, res) => {
  const data = await catalogosService.obtenerCatalogos();
  res.json(data);
};
