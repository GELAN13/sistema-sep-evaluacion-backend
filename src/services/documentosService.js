const crypto = require('crypto');
const fs = require('fs');
const path = require('path');

const env = require('../config/env');
const minio = require('../config/minio');
const { AppError } = require('../utils/AppError');
const { nombreSeguroArchivo } = require('../utils/codigos');

const extensionSegura = (nombreOriginal) => {
  const extension = path.extname(nombreSeguroArchivo(nombreOriginal)).toLowerCase();
  return extension && extension.length <= 10 ? extension : '.pdf';
};

/** Construye una clave única dentro del bucket, ordenada por año y folio. */
const construirClave = ({ folio, nombreOriginal }) => {
  const anio = new Date().getFullYear();
  const base = String(folio || 'solicitud').replace(/[^A-Za-z0-9-]+/g, '');
  const aleatorio = crypto.randomBytes(6).toString('hex');
  return `solicitudes/${anio}/${base}-${aleatorio}${extensionSegura(nombreOriginal)}`;
};

const esErrorNoEncontrado = (error) =>
  ['NoSuchKey', 'NotFound', 'NoSuchObject', 'XMinioInvalidObjectName'].includes(error?.code) ||
  error?.statusCode === 404;

/**
 * Sube el documento de validación al bucket privado de MinIO.
 * Devuelve la clave del objeto que se guarda en la base de datos.
 */
const subir = async ({ buffer, mime, nombreOriginal, folio }) => {
  if (!Buffer.isBuffer(buffer) || buffer.length === 0) {
    throw new AppError(400, 'El documento de validación está vacío.', 'DOCUMENTO_VACIO');
  }

  const clave = construirClave({ folio, nombreOriginal });

  try {
    await minio.asegurarBucket();
    await minio.cliente.putObject(env.minio.bucket, clave, buffer, buffer.length, {
      'Content-Type': mime || 'application/octet-stream'
    });
  } catch (error) {
    console.error('[MinIO] Error al subir el documento:', error.message);
    throw new AppError(
      503,
      'No fue posible almacenar el documento de validación. Verifique que MinIO esté activo e intente de nuevo.',
      'ALMACENAMIENTO_NO_DISPONIBLE'
    );
  }

  return { clave, tamano: buffer.length };
};

/** Elimina un objeto del bucket; se usa cuando falla la operación completa. */
const eliminar = async (clave) => {
  if (!clave || !String(clave).startsWith('solicitudes/')) return;
  try {
    await minio.cliente.removeObject(env.minio.bucket, clave);
  } catch (error) {
    console.error('[MinIO] No fue posible eliminar el objeto', clave, error.message);
  }
};

/**
 * Abre un documento para descarga. Los registros antiguos que aún apuntan a
 * un archivo local se siguen sirviendo desde disco como respaldo.
 */
const abrir = async ({ clave, nombre, mime }) => {
  const rutaLocal = clave ? path.join(env.uploadDir, path.basename(clave)) : null;

  try {
    await minio.asegurarBucket();
    const datos = await minio.cliente.statObject(env.minio.bucket, clave);
    const flujo = await minio.cliente.getObject(env.minio.bucket, clave);
    return {
      flujo,
      tamano: datos.size,
      nombre: nombre || path.basename(clave),
      mime: mime || datos.metaData?.['content-type'] || 'application/octet-stream'
    };
  } catch (error) {
    if (rutaLocal && fs.existsSync(rutaLocal)) {
      const datos = fs.statSync(rutaLocal);
      return {
        flujo: fs.createReadStream(rutaLocal),
        tamano: datos.size,
        nombre: nombre || path.basename(rutaLocal),
        mime: mime || 'application/octet-stream'
      };
    }

    if (esErrorNoEncontrado(error)) {
      throw new AppError(
        404,
        'El documento de validación ya no está disponible en el almacenamiento.',
        'DOCUMENTO_NO_ENCONTRADO'
      );
    }

    console.error('[MinIO] Error al leer el documento:', error.message);
    throw new AppError(
      503,
      'No fue posible recuperar el documento desde MinIO. Verifique el servicio de almacenamiento.',
      'ALMACENAMIENTO_NO_DISPONIBLE'
    );
  }
};

module.exports = { subir, eliminar, abrir, construirClave };
