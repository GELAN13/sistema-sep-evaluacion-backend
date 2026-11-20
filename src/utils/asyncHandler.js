/**
 * Envuelve controladores async para que cualquier excepción llegue al
 * middleware central de errores sin necesidad de try/catch repetitivos.
 */
const asyncHandler = (fn) => (req, res, next) => {
  Promise.resolve(fn(req, res, next)).catch(next);
};

module.exports = { asyncHandler };
