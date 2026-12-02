const multer = require('multer');
const env = require('../config/env');
const { AppError } = require('../utils/AppError');

const TIPOS_PERMITIDOS = new Set([
  'application/pdf',
  'image/jpeg',
  'image/png',
  'image/webp'
]);

// El archivo se mantiene en memoria y se sube a MinIO después de validar los
// datos de la solicitud. Así no se escriben documentos en el disco local.
const almacenamiento = multer.memoryStorage();

const filtroArchivo = (req, file, cb) => {
  if (!TIPOS_PERMITIDOS.has(file.mimetype)) {
    return cb(
      new AppError(
        400,
        'El documento debe ser PDF, JPG, PNG o WEBP.',
        'TIPO_ARCHIVO_INVALIDO'
      )
    );
  }
  return cb(null, true);
};

const subida = multer({
  storage: almacenamiento,
  fileFilter: filtroArchivo,
  limits: { fileSize: env.maxUploadMb * 1024 * 1024, files: 1 }
});

const subirDocumento = subida.single('documento');

/** Envuelve multer para traducir sus errores al manejador central. */
const recibirDocumento = (req, res, next) =>
  subirDocumento(req, res, (error) => {
    if (!error) return next();
    if (error.code === 'LIMIT_FILE_SIZE') {
      return next(
        new AppError(
          413,
          `El documento supera el máximo de ${env.maxUploadMb} MB.`,
          'ARCHIVO_DEMASIADO_GRANDE'
        )
      );
    }
    if (error.code === 'LIMIT_UNEXPECTED_FILE') {
      return next(
        new AppError(400, 'Solo se permite subir un documento de validación.', 'ARCHIVO_INESPERADO')
      );
    }
    return next(error);
  });

module.exports = { recibirDocumento, TIPOS_PERMITIDOS };
