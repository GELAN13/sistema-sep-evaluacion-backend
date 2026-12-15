/**
 * Migración incremental del apartado complementario de evaluación externa.
 *
 * Convierte el instrumento en configurable desde la base de datos:
 * - Agrega `rubros.es_complementario`.
 * - Agrega a `preguntas` el tipo de respuesta, opciones, obligatoriedad y ayuda.
 * - Permite respuestas de texto en `respuestas.valor_texto`.
 * - Crea el rubro 8 y los reactivos 47 a 51 si todavía no existen.
 *
 * Es idempotente y no elimina preguntas, respuestas ni cuestionarios. No
 * renumera reactivos existentes: el instrumento conserva su numeración actual.
 *
 * Uso: npm run db:migrate:externa
 */
const db = require('../src/config/db');
const { RUBROS_BASE } = require('../src/config/constants');

const existeColumna = async (tabla, columna) => {
  const { rows } = await db.query(
    `SELECT COUNT(*) AS total
     FROM information_schema.COLUMNS
     WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = ? AND COLUMN_NAME = ?`,
    [tabla, columna]
  );
  return Number(rows[0]?.total) > 0;
};

const existeIndice = async (tabla, indice) => {
  const { rows } = await db.query(
    `SELECT COUNT(*) AS total
     FROM information_schema.STATISTICS
     WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = ? AND INDEX_NAME = ?`,
    [tabla, indice]
  );
  return Number(rows[0]?.total) > 0;
};

const existeCheck = async (tabla, nombre) => {
  const { rows } = await db.query(
    `SELECT COUNT(*) AS total
     FROM information_schema.TABLE_CONSTRAINTS
     WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = ? AND CONSTRAINT_NAME = ?
       AND CONSTRAINT_TYPE = 'CHECK'`,
    [tabla, nombre]
  );
  return Number(rows[0]?.total) > 0;
};

const asegurarColumna = async (tabla, columna, definicion) => {
  if (await existeColumna(tabla, columna)) {
    console.log(`[Migración] ${tabla}.${columna} ya existe.`);
    return;
  }
  await db.query(`ALTER TABLE ${tabla} ADD COLUMN ${columna} ${definicion}`);
  console.log(`[Migración] Columna ${tabla}.${columna} creada.`);
};

const main = async () => {
  console.log('[Migración] Preparando el apartado de evaluación externa…');

  await asegurarColumna('rubros', 'es_complementario', 'TINYINT(1) NOT NULL DEFAULT 0 AFTER activo');
  await asegurarColumna('preguntas', 'tipo_respuesta', "VARCHAR(20) NOT NULL DEFAULT 'escala' AFTER texto");
  await asegurarColumna('preguntas', 'opciones', 'TEXT NULL AFTER tipo_respuesta');
  await asegurarColumna('preguntas', 'obligatoria', 'TINYINT(1) NOT NULL DEFAULT 1 AFTER opciones');
  await asegurarColumna('preguntas', 'ayuda', 'VARCHAR(255) NULL AFTER obligatoria');
  await asegurarColumna('respuestas', 'valor_texto', 'TEXT NULL AFTER valor');

  if (!(await existeIndice('preguntas', 'idx_preguntas_tipo'))) {
    await db.query('ALTER TABLE preguntas ADD KEY idx_preguntas_tipo (tipo_respuesta)');
    console.log('[Migración] Índice idx_preguntas_tipo creado.');
  }

  // Amplía el rango de rubros a 1..8.
  await db.query('ALTER TABLE rubros DROP CHECK chk_rubros_numero').catch(() => {});
  await db.query(
    'ALTER TABLE rubros ADD CONSTRAINT chk_rubros_numero CHECK (numero BETWEEN 1 AND 8)'
  );
  console.log('[Migración] Rango de rubros actualizado a 1..8.');

  if (!(await existeCheck('preguntas', 'chk_preguntas_tipo'))) {
    await db.query(
      `ALTER TABLE preguntas ADD CONSTRAINT chk_preguntas_tipo
       CHECK (tipo_respuesta IN ('escala', 'opcion', 'anio', 'texto'))`
    );
    console.log('[Migración] Restricción chk_preguntas_tipo creada.');
  }

  // Las respuestas escalares siguen siendo obligatorias; las de texto usan valor_texto.
  await db.query('ALTER TABLE respuestas MODIFY valor INT NULL');
  await db.query('ALTER TABLE respuestas DROP CHECK chk_respuestas_valor').catch(() => {});
  await db.query(
    `ALTER TABLE respuestas ADD CONSTRAINT chk_respuestas_valor CHECK (
       (valor IS NOT NULL AND valor BETWEEN 1 AND 5 AND valor_texto IS NULL)
       OR (valor IS NULL AND valor_texto IS NOT NULL)
     )`
  );
  console.log('[Migración] Restricción de respuestas actualizada.');

  // Rubro 8 y reactivos 47 a 51 tomados de la configuración base.
  const complementario = RUBROS_BASE.find((rubro) => rubro.es_complementario);
  if (!complementario) {
    console.log('[Migración] La configuración base no define un rubro complementario.');
    return;
  }

  const { rows: rubrosExistentes } = await db.query('SELECT id FROM rubros WHERE numero = ?', [
    complementario.numero
  ]);
  const rubroId =
    rubrosExistentes[0]?.id ||
    (
      await db.query(
        `INSERT INTO rubros (numero, nombre, descripcion, contexto, orden, activo, es_complementario)
         VALUES (?, ?, ?, ?, ?, 1, 1)`,
        [
          complementario.numero,
          complementario.nombre,
          complementario.descripcion,
          complementario.contexto,
          complementario.numero
        ]
      )
    ).insertId;
  console.log(`[Migración] Rubro complementario ${complementario.numero} disponible (id ${rubroId}).`);

  for (const pregunta of complementario.preguntas) {
    const { rows } = await db.query('SELECT id FROM preguntas WHERE numero = ?', [pregunta.numero]);
    if (rows.length > 0) {
      console.log(`[Migración] Reactivo ${pregunta.numero} ya existe.`);
      continue;
    }
    await db.query(
      `INSERT INTO preguntas
         (rubro_id, numero, texto, tipo_respuesta, opciones, obligatoria, ayuda, version, activo)
       VALUES (?, ?, ?, ?, ?, ?, ?, '1.0', 1)`,
      [
        rubroId,
        pregunta.numero,
        pregunta.texto,
        pregunta.tipo_respuesta || 'escala',
        pregunta.opciones ? JSON.stringify(pregunta.opciones) : null,
        pregunta.obligatoria === false ? 0 : 1,
        pregunta.ayuda || null
      ]
    );
    console.log(`[Migración] Reactivo ${pregunta.numero} creado.`);
  }

  const { rows: conteos } = await db.query(`
    SELECT
      (SELECT COUNT(*) FROM rubros) AS rubros,
      (SELECT COUNT(*) FROM preguntas) AS preguntas,
      (SELECT COUNT(*) FROM preguntas WHERE tipo_respuesta <> 'escala') AS preguntas_no_escala
  `);
  console.log('[Migración] Resultado:', conteos[0]);
  console.log('[Migración] Lista. No se renumeraron reactivos existentes.');
};

main()
  .catch((error) => {
    console.error('[Migración] Error:', error.message);
    process.exitCode = 1;
  })
  .finally(async () => {
    await db.cerrar();
  });
