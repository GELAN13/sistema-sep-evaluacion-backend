const evaluacionService = require('../services/evaluacionService');

exports.cuestionario = async (req, res) => {
  const data = await evaluacionService.obtenerCuestionario(req.usuario, req.query.periodo_id);
  res.json(data);
};

exports.aceptarAviso = async (req, res) => {
  const resultado = await evaluacionService.aceptarAviso(req.usuario, req.body || {});
  res.json(resultado);
};

exports.guardarRespuestas = async (req, res) => {
  const resultado = await evaluacionService.guardarRespuestas(
    req.usuario,
    req.body?.respuestas
  );
  res.json(resultado);
};

exports.guardarExterna = async (req, res) => {
  const resultado = await evaluacionService.guardarEvaluacionExterna(req.usuario, req.body || {});
  res.json(resultado);
};

exports.cerrar = async (req, res) => {
  const resultado = await evaluacionService.cerrarCuestionario(req.usuario, req.body?.periodo_id);
  res.json(resultado);
};

exports.solicitarReapertura = async (req, res) => {
  const resultado = await evaluacionService.solicitarReapertura(req.usuario, req.body || {});
  res.json(resultado);
};

exports.resultados = async (req, res) => {
  const data = await evaluacionService.resultados(req.usuario, req.query.periodo_id);
  res.json(data);
};

exports.historico = async (req, res) => {
  const data = await evaluacionService.historico(req.usuario);
  res.json(data);
};
