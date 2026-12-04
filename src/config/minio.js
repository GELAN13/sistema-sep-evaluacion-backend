const Minio = require('minio');
const env = require('./env');

// Cliente MinIO: los documentos viven en un bucket privado.
const cliente = new Minio.Client({
  endPoint: env.minio.endPoint,
  port: env.minio.port,
  useSSL: env.minio.useSSL,
  accessKey: env.minio.accessKey,
  secretKey: env.minio.secretKey,
  region: env.minio.region
});

let bucketVerificado = false;

/** Verifica el bucket y lo crea si aún no existe. */
const asegurarBucket = async () => {
  if (bucketVerificado) return true;

  const existe = await cliente.bucketExists(env.minio.bucket);
  if (!existe) {
    await cliente.makeBucket(env.minio.bucket, env.minio.region);
    console.log(`[MinIO] Bucket "${env.minio.bucket}" creado en ${env.minio.endPoint}:${env.minio.port}.`);
  }
  bucketVerificado = true;
  return true;
};

/** Comprueba la conexión con MinIO (usado por /api/health y el arranque). */
const estado = async () => {
  await asegurarBucket();
  return {
    disponible: true,
    endPoint: env.minio.endPoint,
    port: env.minio.port,
    bucket: env.minio.bucket
  };
};

module.exports = { cliente, asegurarBucket, estado };
