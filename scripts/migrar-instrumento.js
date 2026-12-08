/**
 * Migración incremental del instrumento de evaluación.
 *
 * Agrega la explicación amplia de cada dimensión (rubros.contexto), el
 * significado legible de cada nivel de madurez (niveles_madurez.significado)
 * y publica el aviso de privacidad integral vigente. No elimina preguntas,
 * respuestas ni cuestionarios existentes.
 *
 * Uso: node scripts/migrar-instrumento.js
 */
const db = require('../src/config/db');
const { RUBROS_BASE, ESCALA, AVISO_PRIVACIDAD } = require('../src/config/constants');

const TITULO_AVISO = 'Aviso de Privacidad Integral de la Evaluación Diagnóstica IES 2026';
const VERSION_AVISO = '2.0';

const existeColumna = async (tabla, columna) => {
  const { rows } = await db.query(
    `SELECT COUNT(*) AS total
     FROM information_schema.COLUMNS
     WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = ? AND COLUMN_NAME = ?`,
    [tabla, columna]
  );
  return Number(rows[0]?.total) > 0;
};

const main = async () => {
  console.log('[Migración] Verificando columnas del instrumento…');

  if (!(await existeColumna('rubros', 'contexto'))) {
    await db.query('ALTER TABLE rubros ADD COLUMN contexto TEXT NULL AFTER descripcion');
    console.log('[Migración] Columna rubros.contexto creada.');
  } else {
    console.log('[Migración] rubros.contexto ya existe.');
  }

  if (!(await existeColumna('niveles_madurez', 'significado'))) {
    await db.query(
      'ALTER TABLE niveles_madurez ADD COLUMN significado TEXT NULL AFTER descripcion'
    );
    console.log('[Migración] Columna niveles_madurez.significado creada.');
  } else {
    console.log('[Migración] niveles_madurez.significado ya existe.');
  }

  console.log('[Migración] Actualizando explicaciones de las siete dimensiones…');
  for (const rubro of RUBROS_BASE) {
    await db.query(
      `UPDATE rubros
       SET descripcion = ?, contexto = ?
       WHERE numero = ?`,
      [rubro.descripcion, rubro.contexto, rubro.numero]
    );
  }

  console.log('[Migración] Actualizando significados de la escala 1 a 5…');
  for (const nivel of ESCALA) {
    await db.query(
      `UPDATE niveles_madurez
       SET descripcion = ?, significado = ?
       WHERE valor = ?`,
      [nivel.descripcion, nivel.significado, nivel.valor]
    );
  }

  console.log('[Migración] Verificando el aviso de privacidad vigente…');
  const { rows: activos } = await db.query(
    `SELECT id, titulo, version, contenido
     FROM avisos_privacidad
     WHERE activo = TRUE
     ORDER BY actualizado_en DESC
     LIMIT 1`
  );
  const vigente = activos[0];

  if (
    !vigente ||
    vigente.version !== VERSION_AVISO ||
    vigente.titulo !== TITULO_AVISO ||
    vigente.contenido !== AVISO_PRIVACIDAD
  ) {
    await db.transaccion(async (cliente) => {
      await cliente.query('UPDATE avisos_privacidad SET activo = FALSE WHERE activo = TRUE');
      await cliente.query(
        `INSERT INTO avisos_privacidad (titulo, contenido, version, activo)
         VALUES (?, ?, ?, TRUE)`,
        [TITULO_AVISO, AVISO_PRIVACIDAD, VERSION_AVISO]
      );
    });
    console.log(`[Migración] Aviso de privacidad ${VERSION_AVISO} publicado.`);
  } else {
    console.log('[Migración] El aviso de privacidad vigente ya está actualizado.');
  }

  const { rows: conteos } = await db.query(`
    SELECT
      (SELECT COUNT(*) FROM rubros WHERE contexto IS NOT NULL AND contexto <> '') AS rubros_con_contexto,
      (SELECT COUNT(*) FROM niveles_madurez WHERE significado IS NOT NULL AND significado <> '') AS niveles_con_significado,
      (SELECT COUNT(*) FROM preguntas) AS preguntas,
      (SELECT COUNT(*) FROM respuestas) AS respuestas
  `);
  console.log('[Migración] Resultado:', conteos[0]);
  console.log('[Migración] Lista. No se modificaron preguntas ni respuestas.');
};

main()
  .catch((error) => {
    console.error('[Migración] Error:', error.message);
    process.exitCode = 1;
  })
  .finally(async () => {
    await db.cerrar();
  });
