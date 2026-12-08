const periodosService = require('../services/periodosService');

/** Lista los periodos de evaluación. */
exports.listar = async (req, res) => {
  const data = await periodosService.listar();
  res.json(data);
};

/** Crea un periodo. */
exports.crear = async (req, res) => {
  const resultado = await periodosService.crear(req.body || {}, req.usuario.id);
  res.status(201).json(resultado);
};

/** Abre un periodo. */
exports.abrir = async (req, res) => {
  const resultado = await periodosService.cambiarEstado(req.params.id, 'ABIERTO', req.usuario.id);
  res.json(resultado);
};

/** Cierra un periodo. */
exports.cerrar = async (req, res) => {
  const resultado = await periodosService.cambiarEstado(req.params.id, 'CERRADO', req.usuario.id);
  res.json(resultado);
};

/** Devuelve el aviso vigente. */
exports.aviso = async (req, res) => {
  const data = await periodosService.obtenerAviso();
  res.json(data);
};

/** Publica un nuevo aviso. */
exports.publicarAviso = async (req, res) => {
  const resultado = await periodosService.publicarAviso(req.body || {}, req.usuario.id);
  res.status(201).json(resultado);
};

/** Lista el instrumento de evaluación. */
exports.instrumento = async (req, res) => {
  const data = await periodosService.listarInstrumento();
  res.json(data);
};

/** Agrega una pregunta a un rubro. */
exports.agregarPregunta = async (req, res) => {
  const resultado = await periodosService.agregarPregunta(
    req.params.rubroId,
    req.body || {},
    req.usuario.id
  );
  res.status(201).json(resultado);
};

/** Actualiza una pregunta. */
exports.actualizarPregunta = async (req, res) => {
  const resultado = await periodosService.actualizarPregunta(
    req.params.id,
    req.body || {},
    req.usuario.id
  );
  res.json(resultado);
};

/** Devuelve la escala de madurez configurada. */
exports.escala = async (req, res) => {
  const data = await periodosService.listarEscala();
  res.json(data);
};

/** Actualiza un nivel de la escala de madurez. */
exports.actualizarNivel = async (req, res) => {
  const resultado = await periodosService.actualizarNivel(
    req.params.valor,
    req.body || {},
    req.usuario.id
  );
  res.json(resultado);
};

/** Actualiza un rubro. */
exports.actualizarRubro = async (req, res) => {
  const resultado = await periodosService.actualizarRubro(
    req.params.id,
    req.body || {},
    req.usuario.id
  );
  res.json(resultado);
};
