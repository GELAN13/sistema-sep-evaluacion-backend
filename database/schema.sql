-- ============================================================================
--  SISTEMA DE EVALUACIÓN DIAGNÓSTICA PARA IES - SEV VERACRUZ
--  Motor: MySQL 8.0+ / MySQL Innovation
--
--  Este script reinicia las tablas del sistema. Úselo solo en desarrollo o en
--  la instalación inicial. Para respaldos de producción use mysqldump.
--  La aplicación crea/verifica la base de datos y aplica este archivo con:
--      npm run db:setup
-- ============================================================================

SET NAMES utf8mb4;
SET FOREIGN_KEY_CHECKS = 0;

DROP TABLE IF EXISTS correos;
DROP TABLE IF EXISTS bitacora;
DROP TABLE IF EXISTS evaluacion_externa;
DROP TABLE IF EXISTS respuestas;
DROP TABLE IF EXISTS cuestionarios;
DROP TABLE IF EXISTS niveles_madurez;
DROP TABLE IF EXISTS preguntas;
DROP TABLE IF EXISTS rubros;
DROP TABLE IF EXISTS avisos_privacidad;
DROP TABLE IF EXISTS periodos;
DROP TABLE IF EXISTS solicitudes_acceso;
DROP TABLE IF EXISTS solicitudes_recuperacion;
DROP TABLE IF EXISTS usuarios;
DROP TABLE IF EXISTS instituciones;
DROP TABLE IF EXISTS subsistemas;

SET FOREIGN_KEY_CHECKS = 1;

-- ----------------------------------------------------------------------------
-- 1. Catálogo institucional
-- ----------------------------------------------------------------------------
CREATE TABLE subsistemas (
  id INT NOT NULL AUTO_INCREMENT,
  nombre VARCHAR(150) NOT NULL,
  clave_oficial VARCHAR(30) NOT NULL,
  estado VARCHAR(100) NOT NULL DEFAULT 'Veracruz',
  region VARCHAR(100) NOT NULL,
  tipo_control VARCHAR(30) NOT NULL DEFAULT 'PUBLICA',
  control_detalle VARCHAR(80) NOT NULL DEFAULT 'Pública Estatal',
  activo TINYINT(1) NOT NULL DEFAULT 1,
  creado_en DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY ux_subsistemas_clave (clave_oficial),
  KEY idx_subsistemas_region (region),
  KEY idx_subsistemas_control (tipo_control, control_detalle),
  CONSTRAINT chk_subsistemas_control CHECK (tipo_control IN ('PUBLICA', 'PRIVADA'))
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE instituciones (
  id INT NOT NULL AUTO_INCREMENT,
  subsistema_id INT NOT NULL,
  nombre VARCHAR(150) NOT NULL,
  clave_cct VARCHAR(30) NOT NULL,
  campus_plantel VARCHAR(150) NULL,
  municipio VARCHAR(100) NOT NULL,
  localidad VARCHAR(100) NULL,
  direccion VARCHAR(250) NULL,
  contacto VARCHAR(150) NULL,
  activo TINYINT(1) NOT NULL DEFAULT 1,
  creado_en DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY ux_instituciones_cct (clave_cct),
  KEY idx_instituciones_subsistema (subsistema_id),
  KEY idx_instituciones_municipio (municipio),
  CONSTRAINT fk_instituciones_subsistema
    FOREIGN KEY (subsistema_id) REFERENCES subsistemas (id)
    ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ----------------------------------------------------------------------------
-- 2. Usuarios, roles y solicitudes de acceso
-- ----------------------------------------------------------------------------
CREATE TABLE usuarios (
  id INT NOT NULL AUTO_INCREMENT,
  nombre_completo VARCHAR(150) NOT NULL,
  titulo VARCHAR(20) NULL,
  cargo VARCHAR(120) NULL,
  numero_empleado VARCHAR(50) NULL,
  telefono VARCHAR(30) NULL,
  email VARCHAR(150) NOT NULL,
  password_hash VARCHAR(255) NOT NULL,
  rol VARCHAR(20) NOT NULL,
  subsistema_id INT NULL,
  institucion_id INT NULL,
  activo TINYINT(1) NOT NULL DEFAULT 1,
  debe_cambiar_password TINYINT(1) NOT NULL DEFAULT 0,
  ultimo_acceso DATETIME NULL,
  creado_en DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY ux_usuarios_email (email),
  KEY idx_usuarios_rol (rol),
  KEY idx_usuarios_subsistema (subsistema_id),
  KEY idx_usuarios_institucion (institucion_id),
  CONSTRAINT chk_usuarios_rol CHECK (
    rol IN ('ROL_PRINCIPAL', 'ADMIN_ACCESOS', 'CONSULTA', 'SUBSISTEMA', 'INSTITUCION')
  ),
  CONSTRAINT fk_usuarios_subsistema
    FOREIGN KEY (subsistema_id) REFERENCES subsistemas (id)
    ON DELETE SET NULL ON UPDATE CASCADE,
  CONSTRAINT fk_usuarios_institucion
    FOREIGN KEY (institucion_id) REFERENCES instituciones (id)
    ON DELETE SET NULL ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE solicitudes_acceso (
  id INT NOT NULL AUTO_INCREMENT,
  folio VARCHAR(24) NOT NULL,
  nombre_completo VARCHAR(150) NOT NULL,
  titulo VARCHAR(20) NOT NULL,
  cargo VARCHAR(120) NOT NULL,
  numero_empleado VARCHAR(50) NOT NULL,
  email VARCHAR(150) NOT NULL,
  telefono VARCHAR(30) NOT NULL,
  subsistema_id INT NOT NULL,
  institucion_id INT NOT NULL,
  documento_archivo VARCHAR(255) NOT NULL,
  documento_nombre VARCHAR(255) NOT NULL,
  documento_mime VARCHAR(100) NULL,
  estado VARCHAR(20) NOT NULL DEFAULT 'PENDIENTE',
  motivo_rechazo TEXT NULL,
  usuario_id INT NULL,
  revisado_por INT NULL,
  revisado_en DATETIME NULL,
  correo_enviado_en DATETIME NULL,
  creado_en DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  -- Columna generada para garantizar una sola solicitud pendiente por correo
  -- (MySQL no admite índices únicos parciales como PostgreSQL).
  email_pendiente VARCHAR(150)
    GENERATED ALWAYS AS (IF(estado = 'PENDIENTE', LOWER(email), NULL)) STORED,
  PRIMARY KEY (id),
  UNIQUE KEY ux_solicitudes_folio (folio),
  UNIQUE KEY ux_solicitud_pendiente_email (email_pendiente),
  KEY idx_solicitudes_estado (estado),
  KEY idx_solicitudes_subsistema (subsistema_id),
  KEY idx_solicitudes_institucion (institucion_id),
  CONSTRAINT chk_solicitudes_estado CHECK (estado IN ('PENDIENTE', 'APROBADA', 'RECHAZADA')),
  CONSTRAINT fk_solicitudes_subsistema
    FOREIGN KEY (subsistema_id) REFERENCES subsistemas (id)
    ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT fk_solicitudes_institucion
    FOREIGN KEY (institucion_id) REFERENCES instituciones (id)
    ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT fk_solicitudes_usuario
    FOREIGN KEY (usuario_id) REFERENCES usuarios (id)
    ON DELETE SET NULL ON UPDATE CASCADE,
  CONSTRAINT fk_solicitudes_revisor
    FOREIGN KEY (revisado_por) REFERENCES usuarios (id)
    ON DELETE SET NULL ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE solicitudes_recuperacion (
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
  -- Garantiza una sola solicitud pendiente por correo.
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
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ----------------------------------------------------------------------------
-- 3. Periodos, aviso de privacidad e instrumento
-- ----------------------------------------------------------------------------
CREATE TABLE periodos (
  id INT NOT NULL AUTO_INCREMENT,
  anio INT NOT NULL,
  numero INT NOT NULL,
  nombre VARCHAR(20) NOT NULL,
  estado VARCHAR(16) NOT NULL DEFAULT 'PLANEADO',
  fecha_apertura DATETIME NULL,
  fecha_cierre DATETIME NULL,
  creado_por INT NULL,
  creado_en DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  -- Solo puede existir un periodo abierto a la vez.
  abierto_unico TINYINT
    GENERATED ALWAYS AS (IF(estado = 'ABIERTO', 1, NULL)) STORED,
  PRIMARY KEY (id),
  UNIQUE KEY ux_periodos_nombre (nombre),
  UNIQUE KEY ux_periodos_anio_numero (anio, numero),
  UNIQUE KEY ux_periodo_abierto (abierto_unico),
  CONSTRAINT chk_periodos_anio CHECK (anio BETWEEN 2000 AND 2100),
  CONSTRAINT chk_periodos_numero CHECK (numero BETWEEN 1 AND 4),
  CONSTRAINT chk_periodos_estado CHECK (estado IN ('PLANEADO', 'ABIERTO', 'CERRADO')),
  CONSTRAINT fk_periodos_creador
    FOREIGN KEY (creado_por) REFERENCES usuarios (id)
    ON DELETE SET NULL ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE avisos_privacidad (
  id INT NOT NULL AUTO_INCREMENT,
  titulo VARCHAR(180) NOT NULL,
  contenido TEXT NOT NULL,
  version VARCHAR(20) NOT NULL DEFAULT '1.0',
  activo TINYINT(1) NOT NULL DEFAULT 1,
  actualizado_por INT NULL,
  actualizado_en DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  CONSTRAINT fk_avisos_actualizador
    FOREIGN KEY (actualizado_por) REFERENCES usuarios (id)
    ON DELETE SET NULL ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE rubros (
  id INT NOT NULL AUTO_INCREMENT,
  numero INT NOT NULL,
  nombre VARCHAR(180) NOT NULL,
  descripcion TEXT NULL,
  contexto TEXT NULL,
  orden INT NOT NULL DEFAULT 0,
  activo TINYINT(1) NOT NULL DEFAULT 1,
  es_complementario TINYINT(1) NOT NULL DEFAULT 0,
  PRIMARY KEY (id),
  UNIQUE KEY ux_rubros_numero (numero),
  CONSTRAINT chk_rubros_numero CHECK (numero BETWEEN 1 AND 8)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE preguntas (
  id INT NOT NULL AUTO_INCREMENT,
  rubro_id INT NOT NULL,
  numero INT NOT NULL,
  texto TEXT NOT NULL,
  tipo_respuesta VARCHAR(20) NOT NULL DEFAULT 'escala',
  opciones TEXT NULL,
  obligatoria TINYINT(1) NOT NULL DEFAULT 1,
  ayuda VARCHAR(255) NULL,
  version VARCHAR(20) NOT NULL DEFAULT '1.0',
  activo TINYINT(1) NOT NULL DEFAULT 1,
  creado_en DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY ux_preguntas_rubro_numero (rubro_id, numero),
  KEY idx_preguntas_rubro (rubro_id, numero),
  KEY idx_preguntas_tipo (tipo_respuesta),
  CONSTRAINT chk_preguntas_numero CHECK (numero > 0),
  CONSTRAINT chk_preguntas_tipo CHECK (
    tipo_respuesta IN ('escala', 'opcion', 'anio', 'texto')
  ),
  CONSTRAINT fk_preguntas_rubro
    FOREIGN KEY (rubro_id) REFERENCES rubros (id)
    ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE niveles_madurez (
  valor INT NOT NULL,
  descripcion VARCHAR(150) NOT NULL,
  significado TEXT NULL,
  PRIMARY KEY (valor),
  CONSTRAINT chk_niveles_valor CHECK (valor BETWEEN 1 AND 5)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ----------------------------------------------------------------------------
-- 4. Cuestionarios, respuestas y apartado complementario
-- ----------------------------------------------------------------------------
CREATE TABLE cuestionarios (
  id INT NOT NULL AUTO_INCREMENT,
  institucion_id INT NOT NULL,
  periodo_id INT NOT NULL,
  usuario_id INT NULL,
  persona_responsable VARCHAR(150) NOT NULL,
  cargo_responsable VARCHAR(120) NOT NULL,
  estado VARCHAR(20) NOT NULL DEFAULT 'EN_CAPTURA',
  aviso_aceptado_en DATETIME NULL,
  aviso_id INT NULL,
  fecha_inicio DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  fecha_cierre DATETIME NULL,
  motivo_reapertura TEXT NULL,
  reapertura_solicitada_en DATETIME NULL,
  reapertura_autorizada_por INT NULL,
  reapertura_autorizada_en DATETIME NULL,
  veces_reaperturado INT NOT NULL DEFAULT 0,
  actualizado_en DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY ux_cuestionarios_institucion_periodo (institucion_id, periodo_id),
  KEY idx_cuestionarios_estado (estado),
  KEY idx_cuestionarios_periodo (periodo_id),
  CONSTRAINT chk_cuestionarios_estado CHECK (
    estado IN ('EN_CAPTURA', 'ABIERTO', 'CERRADO', 'REABIERTO')
  ),
  CONSTRAINT fk_cuestionarios_institucion
    FOREIGN KEY (institucion_id) REFERENCES instituciones (id)
    ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT fk_cuestionarios_periodo
    FOREIGN KEY (periodo_id) REFERENCES periodos (id)
    ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT fk_cuestionarios_usuario
    FOREIGN KEY (usuario_id) REFERENCES usuarios (id)
    ON DELETE SET NULL ON UPDATE CASCADE,
  CONSTRAINT fk_cuestionarios_aviso
    FOREIGN KEY (aviso_id) REFERENCES avisos_privacidad (id)
    ON DELETE SET NULL ON UPDATE CASCADE,
  CONSTRAINT fk_cuestionarios_reapertura
    FOREIGN KEY (reapertura_autorizada_por) REFERENCES usuarios (id)
    ON DELETE SET NULL ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE respuestas (
  id INT NOT NULL AUTO_INCREMENT,
  cuestionario_id INT NOT NULL,
  pregunta_id INT NOT NULL,
  valor INT NULL,
  valor_texto TEXT NULL,
  fecha_respuesta DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY ux_respuestas_cuestionario_pregunta (cuestionario_id, pregunta_id),
  KEY idx_respuestas_pregunta (pregunta_id),
  KEY idx_respuestas_cuestionario (cuestionario_id),
  CONSTRAINT chk_respuestas_valor CHECK (
    (valor IS NOT NULL AND valor BETWEEN 1 AND 5 AND valor_texto IS NULL)
    OR (valor IS NULL AND valor_texto IS NOT NULL)
  ),
  CONSTRAINT fk_respuestas_cuestionario
    FOREIGN KEY (cuestionario_id) REFERENCES cuestionarios (id)
    ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT fk_respuestas_pregunta
    FOREIGN KEY (pregunta_id) REFERENCES preguntas (id)
    ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE evaluacion_externa (
  id INT NOT NULL AUTO_INCREMENT,
  cuestionario_id INT NOT NULL,
  participacion_seaes VARCHAR(30) NULL,
  participacion_previa TINYINT(1) NOT NULL DEFAULT 0,
  anio_participacion INT NULL,
  acreditaciones TINYINT(1) NOT NULL DEFAULT 0,
  especificacion_acreditacion TEXT NULL,
  comentarios TEXT NULL,
  actualizado_en DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY ux_evaluacion_externa_cuestionario (cuestionario_id),
  CONSTRAINT fk_evaluacion_externa_cuestionario
    FOREIGN KEY (cuestionario_id) REFERENCES cuestionarios (id)
    ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ----------------------------------------------------------------------------
-- 5. Auditoría y correos
-- ----------------------------------------------------------------------------
CREATE TABLE bitacora (
  id INT NOT NULL AUTO_INCREMENT,
  usuario_id INT NULL,
  accion VARCHAR(60) NOT NULL,
  entidad VARCHAR(60) NOT NULL,
  entidad_id INT NULL,
  detalle TEXT NULL,
  ip_origen VARCHAR(45) NULL,
  user_agent VARCHAR(255) NULL,
  creado_en DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY idx_bitacora_fecha (creado_en),
  CONSTRAINT fk_bitacora_usuario
    FOREIGN KEY (usuario_id) REFERENCES usuarios (id)
    ON DELETE SET NULL ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE correos (
  id INT NOT NULL AUTO_INCREMENT,
  destinatario VARCHAR(150) NOT NULL,
  asunto VARCHAR(200) NOT NULL,
  cuerpo TEXT NOT NULL,
  modo VARCHAR(20) NOT NULL,
  estado VARCHAR(20) NOT NULL DEFAULT 'ENVIADO',
  error TEXT NULL,
  creado_en DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  CONSTRAINT chk_correos_estado CHECK (estado IN ('ENVIADO', 'ERROR', 'SIMULADO'))
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
