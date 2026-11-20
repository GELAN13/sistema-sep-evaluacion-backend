/* Verificación rápida de la base de datos: node scripts/check-db.js */
const db = require('../src/config/db');
const env = require('../src/config/env');

(async () => {
  try {
    const [tablas] = await db.query('SHOW TABLES');
    const [conteos] = await db.query(`
      SELECT 'subsistemas' AS tabla, COUNT(*) AS total FROM subsistemas
      UNION ALL SELECT 'instituciones', COUNT(*) FROM instituciones
      UNION ALL SELECT 'usuarios', COUNT(*) FROM usuarios
      UNION ALL SELECT 'modulos', COUNT(*) FROM modulos
      UNION ALL SELECT 'preguntas', COUNT(*) FROM preguntas
      UNION ALL SELECT 'respuestas', COUNT(*) FROM respuestas
    `);

    console.log(`Base de datos: ${env.db.database} (${env.db.host}:${env.db.port})`);
    console.log(`Tablas encontradas: ${tablas.length}`);
    console.table(conteos);
  } catch (error) {
    console.error('Error al verificar la base de datos:', error.message);
    process.exitCode = 1;
  } finally {
    await db.end();
  }
})();
