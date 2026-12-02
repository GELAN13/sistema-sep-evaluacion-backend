/**
 * Verifica la conexión con MinIO y crea el bucket privado de documentos.
 *
 * Uso: npm run minio:setup
 */
const env = require('../src/config/env');
const minio = require('../src/config/minio');

(async () => {
  try {
    await minio.asegurarBucket();
    const estado = await minio.estado();
    console.log('[MinIO] Conexión correcta.');
    console.log(`        Servidor: ${estado.endPoint}:${estado.port}`);
    console.log(`        Bucket:   ${estado.bucket}`);
    console.log('        Los documentos de validación se guardan en este bucket privado.');
  } catch (error) {
    console.error('[MinIO] No fue posible preparar el almacenamiento.');
    console.error(`        Servidor: ${env.minio.endPoint}:${env.minio.port}`);
    console.error(`        Detalle:  ${error.message}`);
    console.error('\nInicie MinIO con:');
    console.error('  cd C:\\Users\\serviciosg3\\Desktop\\MinIO');
    console.error('  .\\minio.exe server .\\datos --console-address ":9001" --license ".\\minio.license"');
    process.exitCode = 1;
  }
})();
