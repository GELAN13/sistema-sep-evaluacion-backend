/** Arranque del servidor y cierre ordenado. */
const app = require('./app');
const env = require('./config/env');
const db = require('./config/db');
const minio = require('./config/minio');

let servidor;

const iniciar = async () => {
  try {
    await db.query('SELECT 1');
    console.log(`[BD] Conectado a ${env.db.host}:${env.db.port}/${env.db.database}`);
  } catch (error) {
    console.error('[BD] No fue posible conectar con MySQL.');
    console.error(`     Verifique que el servicio esté activo en el puerto ${env.db.port}.`);
    console.error(`     Detalle: ${error.message}`);
    process.exit(1);
  }

  try {
    await minio.asegurarBucket();
    console.log(
      `[MinIO] Conectado a ${env.minio.endPoint}:${env.minio.port}, bucket "${env.minio.bucket}".`
    );
  } catch (error) {
    console.warn(
      `[MinIO] Almacenamiento no disponible en ${env.minio.endPoint}:${env.minio.port}.`
    );
    console.warn(`        Detalle: ${error.message}`);
    console.warn('        Los documentos de validación no podrán subirse hasta restablecerlo.');
  }

  servidor = app.listen(env.port, () => {
    console.log(`[API] Sistema SEP escuchando en http://localhost:${env.port}`);
    console.log(`[API] Salud del servicio: http://localhost:${env.port}/api/health`);
  });

  servidor.on('error', (error) => {
    if (error.code === 'EADDRINUSE') {
      console.error(`[API] El puerto ${env.port} ya está en uso.`);
    } else {
      console.error('[API] Error al iniciar el servidor:', error);
    }
    process.exit(1);
  });
};

const cerrar = (senal) => {
  console.log(`\n[API] Recibida señal ${senal}. Cerrando servidor...`);
  const forzarSalida = setTimeout(() => process.exit(1), 10000);
  forzarSalida.unref();

  if (!servidor) {
    db.cerrar().finally(() => process.exit(0));
    return;
  }

  servidor.close(async () => {
    try {
      await db.cerrar();
      console.log('[API] Conexiones cerradas correctamente.');
      process.exit(0);
    } catch (error) {
      console.error('[API] Error al cerrar la base de datos:', error.message);
      process.exit(1);
    }
  });
};

process.on('SIGINT', () => cerrar('SIGINT'));
process.on('SIGTERM', () => cerrar('SIGTERM'));

iniciar();

