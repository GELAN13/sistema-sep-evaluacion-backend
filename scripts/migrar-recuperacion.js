/**
 * Migración incremental para el flujo de recuperación de contraseña.
 *
 * Crea la tabla `solicitudes_recuperacion` si no existe. No modifica ni
 * elimina datos de usuarios, solicitudes de acceso o evaluaciones.
 *
 * Uso: npm run db:migrate:recuperacion
 */
const db = require('../src/config/db');

const SQL_TABLA = `
  CREATE TABLE IF NOT EXISTS solicitudes_recuperacion (
    id INT NOT NULL AUTO_INCREMENT,
    folio VARCHAR(24) NOT NULL,
    usuario_id INT NULL,
    email VARCHAR(150) NOT NULL,
    motivo VARCHAR(500) NOT NULL,
    estado VARCHAR(20) NOT NULL DEFAULT 'PENDIENTE',
    motivo_rechazo VARCHAR(500) NULL,
    revisado_por INT NULL,
    revisado_en DATETIME NULL,
    correo_enviado_en DATETIME NULL,
    creado_en DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    email_pendiente VARCHAR(150)
      GENERATED ALWAYS AS (IF(estado = 'PENDIENTE', LOWER(email), NULL)) STORED,
    PRIMARY KEY (id),
    UNIQUE KEY ux_recuperacion_folio (folio),
    UNIQUE KEY ux_recuperacion_pendiente_email (email_pendiente),
    KEY idx_recuperacion_estado (estado),
    KEY idx_recuperacion_usuario (usuario_id),
    CONSTRAINT chk_recuperacion_estado CHECK (estado IN ('PENDIENTE', 'APROBADA', 'RECHAZADA')),
    CONSTRAINT fk_recuperacion_usuario
      FOREIGN KEY (usuario_id) REFERENCES usuarios (id)
      ON DELETE SET NULL ON UPDATE CASCADE,
    CONSTRAINT fk_recuperacion_revisor
      FOREIGN KEY (revisado_por) REFERENCES usuarios (id)
      ON DELETE SET NULL ON UPDATE CASCADE
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
`;

const main = async () => {
  console.log('[Migración] Verificando la tabla solicitudes_recuperacion…');

  const { rows } = await db.query(
    `SELECT COUNT(*) AS total
     FROM information_schema.TABLES
     WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'solicitudes_recuperacion'`
  );

  if (Number(rows[0]?.total) > 0) {
    console.log('[Migración] La tabla solicitudes_recuperacion ya existe. Nada que hacer.');
  } else {
    await db.query(SQL_TABLA);
    console.log('[Migración] Tabla solicitudes_recuperacion creada correctamente.');
  }

  console.log('[Migración] Flujo de recuperación de contraseña listo.');
};

main()
  .catch((error) => {
    console.error('[Migración] Error:', error.message);
    process.exitCode = 1;
  })
  .finally(async () => {
    await db.cerrar();
  });
