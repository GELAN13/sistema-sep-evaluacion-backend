const evaluacionService = require('../services/evaluacionService');

/** Devuelve el cuestionario de la institución. */
exports.cuestionario = async (req, res) => {
  const data = await evaluacionService.obtenerCuestionario(req.usuario, req.query.periodo_id);
  res.json(data);
};

/** Registra la aceptación del aviso. */
exports.aceptarAviso = async (req, res) => {
  const resultado = await evaluacionService.aceptarAviso(req.usuario, req.body || {});
  res.json(resultado);
};

/** Guarda las respuestas del cuestionario. */
exports.guardarRespuestas = async (req, res) => {
  const resultado = await evaluacionService.guardarRespuestas(
    req.usuario,
    req.body?.respuestas
  );
  res.json(resultado);
};

/** Registra la evaluación externa. */
exports.guardarExterna = async (req, res) => {
  const resultado = await evaluacionService.guardarEvaluacionExterna(req.usuario, req.body || {});
  res.json(resultado);
};

/** Cierra el cuestionario. */
exports.cerrar = async (req, res) => {
  const resultado = await evaluacionService.cerrarCuestionario(req.usuario, req.body?.periodo_id);
  res.json(resultado);
};

/** Solicita la reapertura del cuestionario. */
exports.solicitarReapertura = async (req, res) => {
  const resultado = await evaluacionService.solicitarReapertura(req.usuario, req.body || {});
  res.json(resultado);
};

/** Devuelve los resultados del cuestionario. */
exports.resultados = async (req, res) => {
  const data = await evaluacionService.resultados(req.usuario, req.query.periodo_id);
  res.json(data);
};

/** Devuelve el histórico de evaluaciones. */
exports.historico = async (req, res) => {
  const data = await evaluacionService.historico(req.usuario);
  res.json(data);
};
