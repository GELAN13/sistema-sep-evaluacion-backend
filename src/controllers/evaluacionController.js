const evaluacionService = require('../services/evaluacionService');

exports.getCuestionario = async (req, res) => {
  const data = await evaluacionService.obtenerCuestionarioConRespuestas(
    req.usuario.institucion_id
  );
  res.json(data);
};

exports.postRespuestas = async (req, res) => {
  const { respuestas } = req.body || {};
  const resultado = await evaluacionService.guardarRespuestas(
    req.usuario.institucion_id,
    respuestas
  );
  res.json(resultado);
};

exports.getDashboard = async (req, res) => {
  const data = await evaluacionService.obtenerDashboard(req.usuario, req.query);
  res.json(data);
};
