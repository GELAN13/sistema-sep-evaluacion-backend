const dashboardService = require('../services/dashboardService');
const reportesService = require('../services/reportesService');

exports.obtener = async (req, res) => {
  const data = await dashboardService.obtener(req.usuario, req.query);
  res.json(data);
};

exports.exportar = async (req, res) => {
  const { buffer, nombre } = await reportesService.exportarDashboard(req.usuario, req.query);
  res.setHeader(
    'Content-Type',
    'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
  );
  res.setHeader('Content-Disposition', `attachment; filename="${nombre}"`);
  res.setHeader('Content-Length', buffer.length);
  res.end(buffer);
};
