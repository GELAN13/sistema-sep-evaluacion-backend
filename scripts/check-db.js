// Verificación rápida de la base de datos.
const db = require('../src/config/db');
const env = require('../src/config/env');

(async () => {
  try {
    const tablas = await db.query(
      `SELECT table_name AS tabla FROM information_schema.tables
       WHERE table_schema = DATABASE() ORDER BY table_name`
    );
    const conteos = await db.query(`
      SELECT 'subsistemas' AS tabla, COUNT(*) AS total FROM subsistemas
      UNION ALL SELECT 'instituciones', COUNT(*) FROM instituciones
      UNION ALL SELECT 'usuarios', COUNT(*) FROM usuarios
      UNION ALL SELECT 'solicitudes_acceso', COUNT(*) FROM solicitudes_acceso
      UNION ALL SELECT 'periodos', COUNT(*) FROM periodos
      UNION ALL SELECT 'rubros', COUNT(*) FROM rubros
      UNION ALL SELECT 'preguntas', COUNT(*) FROM preguntas
      UNION ALL SELECT 'cuestionarios', COUNT(*) FROM cuestionarios
      UNION ALL SELECT 'respuestas', COUNT(*) FROM respuestas
      ORDER BY tabla
    `);

    const puerto = await db.obtenerPuerto();
    console.log(`Base de datos: ${env.db.database} (${env.db.host}:${puerto})`);
    console.log(`Tablas encontradas: ${tablas.rowCount}`);
    console.table(conteos.rows);
  } catch (error) {
    console.error('Error al verificar la base de datos:', error.message);
    process.exitCode = 1;
  } finally {
    await db.cerrar();
  }
})();
