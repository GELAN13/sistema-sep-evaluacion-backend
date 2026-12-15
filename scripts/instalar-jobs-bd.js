/**
 * Instala los jobs de mantenimiento y las protecciones de la base de datos.
 *
 * - Cierra automáticamente los periodos cuya fecha de cierre ya venció.
 * - Purga registros operativos antiguos (correos, recuperaciones y bitácora).
 * - Impide modificar o borrar respuestas de cuestionarios cerrados.
 * - Impide borrar reactivos o dimensiones que ya tengan respuestas.
 *
 * Es idempotente: puede ejecutarse varias veces sin duplicar objetos.
 * Requiere el privilegio EVENT; si el plan de MySQL no permite el planificador
 * de eventos, los triggers de protección se instalan igualmente.
 *
 * Uso: npm run db:jobs
 */
const db = require('../src/config/db');

const TRIGGERS = [
  {
    nombre: 'trg_respuestas_update_cerrado',
    sql: `
      CREATE TRIGGER trg_respuestas_update_cerrado
      BEFORE UPDATE ON respuestas
      FOR EACH ROW
      BEGIN
        IF EXISTS (
          SELECT 1 FROM cuestionarios
          WHERE id = NEW.cuestionario_id AND estado = 'CERRADO'
        ) THEN
          SIGNAL SQLSTATE '45000'
            SET MESSAGE_TEXT = 'El cuestionario esta cerrado; no se pueden modificar respuestas.';
        END IF;
      END
    `
  },
  {
    nombre: 'trg_respuestas_delete_cerrado',
    sql: `
      CREATE TRIGGER trg_respuestas_delete_cerrado
      BEFORE DELETE ON respuestas
      FOR EACH ROW
      BEGIN
        IF EXISTS (
          SELECT 1 FROM cuestionarios
          WHERE id = OLD.cuestionario_id AND estado = 'CERRADO'
        ) THEN
          SIGNAL SQLSTATE '45000'
            SET MESSAGE_TEXT = 'El cuestionario esta cerrado; no se pueden borrar respuestas.';
        END IF;
      END
    `
  },
  {
    nombre: 'trg_preguntas_delete_respuestas',
    sql: `
      CREATE TRIGGER trg_preguntas_delete_respuestas
      BEFORE DELETE ON preguntas
      FOR EACH ROW
      BEGIN
        IF EXISTS (SELECT 1 FROM respuestas WHERE pregunta_id = OLD.id) THEN
          SIGNAL SQLSTATE '45000'
            SET MESSAGE_TEXT = 'El reactivo tiene respuestas; desactívelo en lugar de borrarlo.';
        END IF;
      END
    `
  },
  {
    nombre: 'trg_rubros_delete_respuestas',
    sql: `
      CREATE TRIGGER trg_rubros_delete_respuestas
      BEFORE DELETE ON rubros
      FOR EACH ROW
      BEGIN
        IF EXISTS (
          SELECT 1
          FROM respuestas r
          JOIN preguntas p ON p.id = r.pregunta_id
          WHERE p.rubro_id = OLD.id
        ) THEN
          SIGNAL SQLSTATE '45000'
            SET MESSAGE_TEXT = 'La dimension tiene respuestas; desactívela en lugar de borrarla.';
        END IF;
      END
    `
  },
  {
    nombre: 'trg_cuestionarios_delete_cerrado',
    sql: `
      CREATE TRIGGER trg_cuestionarios_delete_cerrado
      BEFORE DELETE ON cuestionarios
      FOR EACH ROW
      BEGIN
        IF OLD.estado = 'CERRADO' THEN
          SIGNAL SQLSTATE '45000'
            SET MESSAGE_TEXT = 'Un cuestionario cerrado no puede eliminarse.';
        END IF;
      END
    `
  }
];

const EVENTOS = [
  {
    nombre: 'ev_cerrar_periodos_vencidos',
    proposito: 'Cierra los periodos abiertos cuya fecha de cierre ya venció.',
    sql: `
      CREATE EVENT ev_cerrar_periodos_vencidos
      ON SCHEDULE EVERY 1 DAY STARTS CURRENT_TIMESTAMP
      DO
        UPDATE periodos
        SET estado = 'CERRADO'
        WHERE estado = 'ABIERTO'
          AND fecha_cierre IS NOT NULL
          AND fecha_cierre < UTC_TIMESTAMP()
    `
  },
  {
    nombre: 'ev_purgar_correos',
    proposito: 'Elimina el registro de correos enviados con más de 180 días.',
    sql: `
      CREATE EVENT ev_purgar_correos
      ON SCHEDULE EVERY 1 DAY STARTS CURRENT_TIMESTAMP
      DO
        DELETE FROM correos
        WHERE creado_en < DATE_SUB(UTC_TIMESTAMP(), INTERVAL 180 DAY)
        LIMIT 5000
    `
  },
  {
    nombre: 'ev_purgar_recuperaciones',
    proposito: 'Elimina solicitudes de recuperación resueltas con más de un año.',
    sql: `
      CREATE EVENT ev_purgar_recuperaciones
      ON SCHEDULE EVERY 1 DAY STARTS CURRENT_TIMESTAMP
      DO
        DELETE FROM solicitudes_recuperacion
        WHERE estado <> 'PENDIENTE'
          AND creado_en < DATE_SUB(UTC_TIMESTAMP(), INTERVAL 365 DAY)
        LIMIT 2000
    `
  },
  {
    nombre: 'ev_purgar_bitacora',
    proposito: 'Conserva la bitácora de auditoría durante tres años.',
    sql: `
      CREATE EVENT ev_purgar_bitacora
      ON SCHEDULE EVERY 1 DAY STARTS CURRENT_TIMESTAMP
      DO
        DELETE FROM bitacora
        WHERE creado_en < DATE_SUB(UTC_TIMESTAMP(), INTERVAL 1095 DAY)
        LIMIT 5000
    `
  }
];

const ejecutar = async (q, sql, parametros = []) => q(sql, parametros);

const instalarTrigger = async (q, trigger) => {
  try {
    await ejecutar(q, `DROP TRIGGER IF EXISTS ${trigger.nombre}`);
    await ejecutar(q, trigger.sql);
    console.log(`[Jobs] Trigger ${trigger.nombre} instalado.`);
    return true;
  } catch (error) {
    console.warn(
      `[Jobs] No fue posible instalar ${trigger.nombre} (${error.message}). ` +
        'La aplicación mantiene la validación equivalente en sus servicios.'
    );
    return false;
  }
};

const instalarEvento = async (q, evento) => {
  try {
    await ejecutar(q, `DROP EVENT IF EXISTS ${evento.nombre}`);
    await ejecutar(q, evento.sql);
    console.log(`[Jobs] Evento ${evento.nombre} instalado (${evento.proposito}).`);
    return true;
  } catch (error) {
    console.warn(
      `[Jobs] No fue posible instalar ${evento.nombre} (${error.message}). ` +
        'La aplicación seguirá funcionando; active el planificador de eventos de MySQL.'
    );
    return false;
  }
};

/**
 * Aplica triggers y eventos usando una conexión compatible con `db.query`.
 * Se exporta para reutilizarla durante la inicialización de producción.
 */
const instalar = async (q) => {
  console.log('[Jobs] Instalando protecciones de integridad…');
  let triggers = 0;
  for (const trigger of TRIGGERS) {
    if (await instalarTrigger(q, trigger)) triggers += 1;
  }

  console.log('[Jobs] Instalando jobs de mantenimiento…');
  let eventos = 0;
  for (const evento of EVENTOS) {
    if (await instalarEvento(q, evento)) eventos += 1;
  }

  try {
    const { rows } = await q('SELECT @@event_scheduler AS estado');
    if (String(rows?.[0]?.estado).toUpperCase() !== 'ON') {
      console.warn(
        '[Jobs] El planificador de eventos está desactivado. Ejecute como administrador: ' +
          'SET GLOBAL event_scheduler = ON;'
      );
    }
  } catch (error) {
    console.warn('[Jobs] No se pudo verificar @@event_scheduler:', error.message);
  }

  return { triggers, eventos };
};

const main = async () => {
  const resultado = await instalar((sql, parametros) => db.query(sql, parametros));
  console.log(
    `[Jobs] Listo: ${resultado.triggers} de ${TRIGGERS.length} protecciones y ` +
      `${resultado.eventos} de ${EVENTOS.length} jobs de mantenimiento.`
  );
};

if (require.main === module) {
  main()
    .catch((error) => {
      console.error('[Jobs] Error:', error.message);
      process.exitCode = 1;
    })
    .finally(async () => {
      await db.cerrar();
    });
}

module.exports = { instalar, TRIGGERS, EVENTOS };
