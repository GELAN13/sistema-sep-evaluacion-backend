const env = require('../config/env');
const { AppError } = require('../utils/AppError');

const notFound = (req, res, next) => {
  next(new AppError(404, `La ruta ${req.method} ${req.originalUrl} no existe.`, 'RUTA_NO_ENCONTRADA'));
};

// eslint-disable-next-line no-unused-vars
const errorHandler = (err, req, res, next) => {
  let statusCode = Number(err.statusCode || err.status) || 500;
  let mensaje = err.message || 'Error interno del servidor.';
  let codigo = err.codigo || 'ERROR_INTERNO';

  if (err.code === 'ER_DUP_ENTRY') {
    statusCode = 409;
    mensaje = 'Ya existe un registro con esos datos.';
    codigo = 'REGISTRO_DUPLICADO';
  } else if (err.code === 'ER_NO_REFERENCED_ROW_2') {
    statusCode = 400;
    mensaje = 'La referencia enviada no existe.';
    codigo = 'REFERENCIA_INVALIDA';
  } else if (err.code === 'ER_ROW_IS_REFERENCED_2') {
    statusCode = 409;
    mensaje = 'No se puede eliminar porque el registro tiene información asociada.';
    codigo = 'REGISTRO_EN_USO';
  } else if (err.type === 'entity.parse.failed') {
    statusCode = 400;
    mensaje = 'El cuerpo de la petición no contiene un JSON válido.';
    codigo = 'JSON_INVALIDO';
  } else if (err.type === 'entity.too.large') {
    statusCode = 413;
    mensaje = 'La petición excede el tamaño permitido.';
    codigo = 'PETICION_DEMASIADO_GRANDE';
  }

  if (statusCode >= 500) {
    console.error(`[${new Date().toISOString()}] ${req.method} ${req.originalUrl}`, err);
    if (env.esProduccion) {
      mensaje = 'Ocurrió un error interno. Intente nuevamente más tarde.';
    }
  }

  res.status(statusCode).json({
    mensaje,
    codigo,
    ...(env.esProduccion ? {} : { ruta: `${req.method} ${req.originalUrl}` })
  });
};

module.exports = { notFound, errorHandler };
