const periodosService = require('../services/periodosService');

exports.listar = async (req, res) => {
  const data = await periodosService.listar();
  res.json(data);
};

exports.crear = async (req, res) => {
  const resultado = await periodosService.crear(req.body || {}, req.usuario.id);
  res.status(201).json(resultado);
};

exports.abrir = async (req, res) => {
  const resultado = await periodosService.cambiarEstado(req.params.id, 'ABIERTO', req.usuario.id);
  res.json(resultado);
};

exports.cerrar = async (req, res) => {
  const resultado = await periodosService.cambiarEstado(req.params.id, 'CERRADO', req.usuario.id);
  res.json(resultado);
};

exports.aviso = async (req, res) => {
  const data = await periodosService.obtenerAviso();
  res.json(data);
};

exports.publicarAviso = async (req, res) => {
  const resultado = await periodosService.publicarAviso(req.body || {}, req.usuario.id);
  res.status(201).json(resultado);
};

exports.instrumento = async (req, res) => {
  const data = await periodosService.listarInstrumento();
  res.json(data);
};

exports.agregarPregunta = async (req, res) => {
  const resultado = await periodosService.agregarPregunta(
    req.params.rubroId,
    req.body || {},
    req.usuario.id
  );
  res.status(201).json(resultado);
};

exports.actualizarPregunta = async (req, res) => {
  const resultado = await periodosService.actualizarPregunta(
    req.params.id,
    req.body || {},
    req.usuario.id
  );
  res.json(resultado);
};

exports.actualizarRubro = async (req, res) => {
  const resultado = await periodosService.actualizarRubro(
    req.params.id,
    req.body || {},
    req.usuario.id
  );
  res.json(resultado);
};
