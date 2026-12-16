-- ============================================================================
--  SISTEMA DE EVALUACIÓN DIAGNÓSTICA PARA IES - SEV VERACRUZ
--  Motor: MySQL 8.0+ / MySQL Innovation
--
--  ARCHIVO ÚNICO Y DEFINITIVO DEL ESQUEMA
--  Incluye estructura, catálogos oficiales, instrumento vigente (dimensiones
--  1-7 y apartado complementario 8 con reactivos 47-51), aviso de privacidad
--  y periodo inicial. Los triggers y eventos se instalan con npm run db:jobs.
--
--  Uso:
--      Instalación nueva de producción ....... npm run db:prod
--      Entorno local con datos de ejemplo .... npm run db:setup
--
--  Este script reinicia las tablas del sistema. Para respaldos de producción
--  use mysqldump o el script backup-mysql.sh.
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

-- ============================================================================
--  CATÁLOGOS OFICIALES, INSTRUMENTO, AVISO DE PRIVACIDAD Y PERIODO INICIAL
--
--  Esta sección se aplica después de la estructura anterior. No contiene
--  usuarios ni datos de demostración: el primer administrador se crea con
--  npm run db:prod usando ADMIN_EMAIL y ADMIN_PASSWORD.
--
--  Las protecciones (triggers) y los jobs de mantenimiento (eventos) se
--  instalan con npm run db:jobs o automáticamente con npm run db:prod.
-- ============================================================================

-- Escala de madurez (1 a 5)
INSERT INTO niveles_madurez (valor, descripcion, significado) VALUES (1, 'Inexistente o no documentado', 'La IES no cuenta con normatividad, lineamientos, procesos o prácticas institucionales (formales o informales) relacionadas con el indicador.');
INSERT INTO niveles_madurez (valor, descripcion, significado) VALUES (2, 'Existe parcialmente', 'La IES cuenta con documentos (normatividad, lineamientos, programas) en proceso de elaboración; o bien, en cuanto al proceso existen iniciativas aisladas o esfuerzos informales.');
INSERT INTO niveles_madurez (valor, descripcion, significado) VALUES (3, 'Diseñado y existe formalmente', 'La IES cuenta con normatividad, políticas o programas aprobados de manera oficial (reglamentos, manuales, planes, protocolos), y su aplicación operativa se encuentra en una primera etapa no sistemática; o bien, se encuentra en fase de planeación o pilotaje.');
INSERT INTO niveles_madurez (valor, descripcion, significado) VALUES (4, 'Implementado y opera sistemáticamente', 'Los procesos se ejecutan de forma regular, coordinada y con asignación de recursos. Existe evidencia operativa (actas, padrones, reportes, bitácoras, registros continuos) que comprueba que el lineamiento o proceso funciona en la cotidianidad de la IES.');
INSERT INTO niveles_madurez (valor, descripcion, significado) VALUES (5, 'Evaluado y en mejora continua', 'Además de operar sistemáticamente, el proceso opera en su totalidad y cuenta con mecanismos de seguimiento. La institución cuenta con evidencia documental de que el proceso se mide con indicadores, es evaluado periódicamente y sus hallazgos generan planes de acción, actualización o mejora continua.');

-- Subsistemas de educación superior
INSERT INTO subsistemas (id, nombre, clave_oficial, estado, region, tipo_control, control_detalle, activo, creado_en) VALUES (1, 'Universidad Veracruzana', '30MSU0940B', 'Veracruz', 'Capital', 'PUBLICA', 'Pública Estatal', 1, '2026-11-19 04:55:49');
INSERT INTO subsistemas (id, nombre, clave_oficial, estado, region, tipo_control, control_detalle, activo, creado_en) VALUES (2, 'TecNM - Instituto Tecnológico Superior de Xalapa', '30EIT0001Z', 'Veracruz', 'Capital', 'PUBLICA', 'Pública Estatal', 1, '2026-11-19 04:55:49');
INSERT INTO subsistemas (id, nombre, clave_oficial, estado, region, tipo_control, control_detalle, activo, creado_en) VALUES (3, 'Universidad Cristóbal Colón (UCC)', '30MSU0001U', 'Veracruz', 'Sotavento', 'PRIVADA', 'Privada con RVOE Estatal (SEV)', 1, '2026-11-19 04:55:49');
INSERT INTO subsistemas (id, nombre, clave_oficial, estado, region, tipo_control, control_detalle, activo, creado_en) VALUES (4, 'Universidad Tecnológica del Centro de Veracruz', '30MSU1200C', 'Veracruz', 'Las Montañas', 'PUBLICA', 'Pública Estatal', 1, '2026-11-19 04:55:49');
INSERT INTO subsistemas (id, nombre, clave_oficial, estado, region, tipo_control, control_detalle, activo, creado_en) VALUES (5, 'TecNM - Instituto Tecnológico de Veracruz', '30DIT0001F', 'Veracruz', 'Sotavento', 'PUBLICA', 'Pública Federal', 1, '2026-11-19 23:33:49');
INSERT INTO subsistemas (id, nombre, clave_oficial, estado, region, tipo_control, control_detalle, activo, creado_en) VALUES (6, 'Universidad Anáhuac Veracruz - Campus Xalapa', '30MSU0025A', 'Veracruz', 'Capital', 'PRIVADA', 'Privada con RVOE Federal (SEP)', 1, '2026-11-19 23:33:49');
INSERT INTO subsistemas (id, nombre, clave_oficial, estado, region, tipo_control, control_detalle, activo, creado_en) VALUES (7, 'Universidad de Xalapa (UX)', '30MSU0018X', 'Veracruz', 'Capital', 'PRIVADA', 'Privada con RVOE Estatal (SEV)', 1, '2026-11-19 23:33:49');

-- Instituciones (planteles)
INSERT INTO instituciones (id, subsistema_id, nombre, clave_cct, campus_plantel, municipio, localidad, activo, creado_en) VALUES (1, 1, 'Facultad de Contaduría y Administración', '30USU0010A', NULL, 'Xalapa', 'Xalapa', 1, '2026-11-19 04:55:49');
INSERT INTO instituciones (id, subsistema_id, nombre, clave_cct, campus_plantel, municipio, localidad, activo, creado_en) VALUES (2, 1, 'Facultad de Ingeniería', '30USU0011B', NULL, 'Boca del Río', 'Boca del Río', 1, '2026-11-19 04:55:49');
INSERT INTO instituciones (id, subsistema_id, nombre, clave_cct, campus_plantel, municipio, localidad, activo, creado_en) VALUES (3, 1, 'Facultad de Enfermería', '30USU0012C', NULL, 'Xalapa', 'Xalapa', 1, '2026-11-19 04:55:49');
INSERT INTO instituciones (id, subsistema_id, nombre, clave_cct, campus_plantel, municipio, localidad, activo, creado_en) VALUES (4, 1, 'Facultad de Ciencias Administrativas y Sociales', '30USU0013D', NULL, 'Xalapa', 'Xalapa', 1, '2026-11-19 04:55:49');
INSERT INTO instituciones (id, subsistema_id, nombre, clave_cct, campus_plantel, municipio, localidad, activo, creado_en) VALUES (5, 2, 'Departamento de Sistemas Computacionales', '30EIT0010C', NULL, 'Xalapa', 'Xalapa', 1, '2026-11-19 04:55:49');
INSERT INTO instituciones (id, subsistema_id, nombre, clave_cct, campus_plantel, municipio, localidad, activo, creado_en) VALUES (6, 2, 'Departamento de Ciencias Económico-Administrativas', '30EIT0011D', NULL, 'Xalapa', 'Xalapa', 1, '2026-11-19 04:55:49');
INSERT INTO instituciones (id, subsistema_id, nombre, clave_cct, campus_plantel, municipio, localidad, activo, creado_en) VALUES (7, 3, 'Campus Calasanz - División de Negocios', '30USU0070A', NULL, 'Veracruz', 'Veracruz', 1, '2026-11-19 04:55:49');
INSERT INTO instituciones (id, subsistema_id, nombre, clave_cct, campus_plantel, municipio, localidad, activo, creado_en) VALUES (8, 3, 'Campus Torrente Viver - División de Ingenierías', '30USU0071B', NULL, 'Boca del Río', 'Boca del Río', 1, '2026-11-19 04:55:49');
INSERT INTO instituciones (id, subsistema_id, nombre, clave_cct, campus_plantel, municipio, localidad, activo, creado_en) VALUES (9, 4, 'División de Ingeniería', '30UTV0010E', NULL, 'Cuitláhuac', 'Cuitláhuac', 1, '2026-11-19 04:55:49');
INSERT INTO instituciones (id, subsistema_id, nombre, clave_cct, campus_plantel, municipio, localidad, activo, creado_en) VALUES (10, 5, 'División de Ingeniería Mecatrónica y Química', '30DIT0010M', NULL, 'Veracruz', 'Veracruz', 1, '2026-11-19 23:33:49');
INSERT INTO instituciones (id, subsistema_id, nombre, clave_cct, campus_plantel, municipio, localidad, activo, creado_en) VALUES (11, 6, 'Escuela de Medicina y Ciencias de la Salud', '30MSU0025M', NULL, 'Xalapa', 'Xalapa', 1, '2026-11-19 23:33:49');
INSERT INTO instituciones (id, subsistema_id, nombre, clave_cct, campus_plantel, municipio, localidad, activo, creado_en) VALUES (12, 7, 'Escuela de Derecho y Ciencias Sociales', '30MSU0018D', NULL, 'Xalapa', 'Xalapa', 1, '2026-11-19 23:33:49');

-- Instrumento vigente: 7 dimensiones y sus reactivos
INSERT INTO rubros (id, numero, nombre, descripcion, contexto, orden, activo) VALUES (1, 1, 'Gobernanza y Gestión Institucional', 'Transparencia, normatividad, órganos colegiados y toma de decisiones institucionales.', 'Esta dimensión valida, mediante soportes documentales y marcos normativos, la estructura organizacional y los procesos de toma de decisiones. Su propósito es verificar formalmente que el liderazgo, la planeación estratégica y la gestión administrativa se ejecuten mediante mecanismos comprobables de participación democrática, ética, transparencia y rendición de cuentas, articulados para sustentar la operación de las funciones sustantivas institucionales: docencia, investigación y vinculación.', 1, 1);
INSERT INTO preguntas (id, rubro_id, numero, texto, version, activo) VALUES (1, 1, 2, 'La institución cuenta con normatividad, lineamientos o documentos que garantizan la participación equitativa y democrática de la comunidad académica en los procesos de planeación.', '2.0', 1);
INSERT INTO preguntas (id, rubro_id, numero, texto, version, activo) VALUES (2, 1, 3, 'El Plan de Desarrollo Institucional (o documento estratégico equivalente) evidencia la integración formal de las propuestas derivadas de los órganos colegiados institucionales.', '2.0', 1);
INSERT INTO preguntas (id, rubro_id, numero, texto, version, activo) VALUES (3, 1, 4, 'Las actas y resoluciones de los órganos colegiados documentan la aplicación de criterios orientados a elevar la calidad de la formación integral.', '2.0', 1);
INSERT INTO preguntas (id, rubro_id, numero, texto, version, activo) VALUES (4, 1, 5, 'Los manuales de procedimientos y gestión institucional (o documentos equivalentes) establecen lineamientos explícitos para respaldar y agilizar el desarrollo de las funciones sustantivas (docencia, investigación o vinculación).', '2.0', 1);
INSERT INTO preguntas (id, rubro_id, numero, texto, version, activo) VALUES (5, 1, 6, 'La institución dispone de informes oficiales que comprueban la aplicación de criterios de eficiencia, honestidad y austeridad en su gestión administrativa.', '2.0', 1);
INSERT INTO preguntas (id, rubro_id, numero, texto, version, activo) VALUES (6, 1, 7, 'Existen actas documentales que avalan que el 100% del presupuesto institucional es asignado y autorizado mediante votación directa y unánime del estudiantado.', '2.0', 1);
INSERT INTO preguntas (id, rubro_id, numero, texto, version, activo) VALUES (7, 1, 8, 'La institución publica y actualiza reportes formales de rendición de cuentas que evidencian el ejercicio y destino de los recursos financieros ante la sociedad y las autoridades competentes.', '2.0', 1);
INSERT INTO rubros (id, numero, nombre, descripcion, contexto, orden, activo) VALUES (2, 2, 'Desarrollo Académico y Formación Profesional', 'Pertinencia de los programas educativos, trayectorias escolares y formación del estudiantado.', 'Esta dimensión verifica documentalmente la pertinencia del modelo educativo, la arquitectura de los planes de estudio y las trayectorias curriculares. Evalúa la existencia y sistematización de metodologías didácticas formales, diagnósticos de necesidades regionales y estudios de congruencia del perfil de egreso que garanticen, con base en evidencias, el desarrollo humano integral, el fomento del pensamiento crítico y el máximo logro de aprendizajes del estudiantado.', 2, 1);
INSERT INTO preguntas (id, rubro_id, numero, texto, version, activo) VALUES (8, 2, 9, 'El modelo educativo o los programas de estudio documentan métodos de enseñanza orientados al desarrollo del pensamiento crítico y reflexivo en el estudiantado.', '2.0', 1);
INSERT INTO preguntas (id, rubro_id, numero, texto, version, activo) VALUES (9, 2, 10, 'Los planes o programas de estudio evidencian la incorporación formal de estrategias curriculares o extracurriculares dirigidas al desarrollo humano integral del estudiantado.', '2.0', 1);
INSERT INTO preguntas (id, rubro_id, numero, texto, version, activo) VALUES (10, 2, 11, 'Las planeaciones académicas o secuencias didácticas registran la integración operativa de herramientas tecnológicas diseñadas para facilitar los procesos de aprendizaje.', '2.0', 1);
INSERT INTO preguntas (id, rubro_id, numero, texto, version, activo) VALUES (11, 2, 12, 'Los documentos institucionales de diseño y actualización curricular anexan diagnósticos formales sobre las necesidades sociales, culturales y productivas del estado de Veracruz.', '2.0', 1);
INSERT INTO preguntas (id, rubro_id, numero, texto, version, activo) VALUES (12, 2, 13, 'La malla curricular integra asignaturas o ejes transversales verificables que promueven los valores del humanismo mexicano, el compromiso social y la cultura de paz.', '2.0', 1);
INSERT INTO preguntas (id, rubro_id, numero, texto, version, activo) VALUES (13, 2, 14, 'La institución dispone de instrumentos aplicados y sistematizados (como estudios de seguimiento de egresados) que evalúan la congruencia entre el perfil de egreso y el desempeño profesional.', '2.0', 1);
INSERT INTO preguntas (id, rubro_id, numero, texto, version, activo) VALUES (14, 2, 15, 'Los estudios de factibilidad o documentos de pertinencia que sustentan la oferta educativa, comprueban explícitamente su alineación con el Plan Veracruzano de Desarrollo (PVD 20252030).', '2.0', 1);
INSERT INTO rubros (id, numero, nombre, descripcion, contexto, orden, activo) VALUES (3, 3, 'Investigación y Generación de Conocimiento', 'Producción científica, cuerpos académicos, financiamiento y divulgación del conocimiento.', 'Esta dimensión acredita la formalización y operatividad de las políticas, el financiamiento y la infraestructura institucional dispuestos para impulsar la investigación científica y el desarrollo tecnológico. Comprueba documentalmente la integración del criterio de «Innovación Social» (PNEAES) a través de registros de incentivos académicos, proyectos interdisciplinarios, publicaciones y transferencia de conocimiento que generen soluciones objetivas en beneficio de las comunidades.', 3, 1);
INSERT INTO preguntas (id, rubro_id, numero, texto, version, activo) VALUES (15, 3, 16, 'Los registros de proyectos de los cuerpos académicos (o grupos de investigación) documentan que sus Líneas de Generación y Aplicación del Conocimiento (LGAC) abordan prioritariamente problemáticas locales o regionales.', '2.0', 1);
INSERT INTO preguntas (id, rubro_id, numero, texto, version, activo) VALUES (16, 3, 17, 'La normatividad institucional cuenta con lineamientos o políticas vigentes que regulan y evidencian los incentivos otorgados para la publicación científica, la divulgación y la transferencia del conocimiento.', '2.0', 1);
INSERT INTO preguntas (id, rubro_id, numero, texto, version, activo) VALUES (17, 3, 18, 'La institución mantiene un padrón, registro o expediente de proyectos interdisciplinarios de innovación social operados conjuntamente por la plantilla docente, el estudiantado y actores externos.', '2.0', 1);
INSERT INTO preguntas (id, rubro_id, numero, texto, version, activo) VALUES (18, 3, 19, 'La institución cuenta con informes técnicos o resultados de las investigaciones concluidas que evidencian aportes concretos orientados a la reducción de brechas de desigualdad socioeconómica en su área de influencia.', '2.0', 1);
INSERT INTO preguntas (id, rubro_id, numero, texto, version, activo) VALUES (19, 3, 20, 'Existen documentos oficiales que avalan que el diseño o rediseño de los planes y programas de estudio cumple rigurosamente con los estándares de calidad del Tratado Académico de Copenhague.', '2.0', 1);
INSERT INTO preguntas (id, rubro_id, numero, texto, version, activo) VALUES (20, 3, 21, 'La institución dispone de convenios, actas o minutas formales que acreditan su integración y participación en redes de investigación orientadas a la generación de datos para la mejora continua.', '2.0', 1);
INSERT INTO rubros (id, numero, nombre, descripcion, contexto, orden, activo) VALUES (4, 4, 'Vinculación y Compromiso con la Responsabilidad Social', 'Relación con el entorno, sector productivo, servicio social y compromiso comunitario.', 'Esta dimensión documenta la vigencia, operatividad y sistematización de las redes de colaboración (convenios) que la IES establece con los sectores público, productivo y social. Constata mediante registros e informes institucionales que el Servicio Social, las prácticas profesionales y los programas de extensión cultural operen efectivamente como mecanismos medibles de retribución, emprendimiento solidario y atención a necesidades comunitarias.', 4, 1);
INSERT INTO preguntas (id, rubro_id, numero, texto, version, activo) VALUES (21, 4, 22, 'El padrón institucional (o documento equivalente) indica la vigencia y operatividad de convenios o redes de colaboración orientados al desarrollo de proyectos con los sectores público, productivo y social.', '2.0', 1);
INSERT INTO preguntas (id, rubro_id, numero, texto, version, activo) VALUES (22, 4, 23, 'Las guías didácticas, planeaciones, manuales de prácticas o documentos equivalentes registran actividades académicas orientadas a la inserción o intervención directa del estudiantado en su entorno social.', '2.0', 1);
INSERT INTO preguntas (id, rubro_id, numero, texto, version, activo) VALUES (23, 4, 24, 'Los informes técnicos o bitácoras institucionales evidencian la participación conjunta de docentes y estudiantes en proyectos estructurados con impacto comprobable en el bienestar social y la diversidad.', '2.0', 1);
INSERT INTO preguntas (id, rubro_id, numero, texto, version, activo) VALUES (24, 4, 25, 'Los reglamentos, lineamientos o reportes de resultados del Servicio Social y Prácticas Profesionales acreditan formalmente su operación como mecanismos de retribución y solución a necesidades comunitarias.', '2.0', 1);
INSERT INTO preguntas (id, rubro_id, numero, texto, version, activo) VALUES (25, 4, 26, 'Las memorias, documentos, reportes institucionales o portafolios de evidencias constatan la ejecución de programas de extensión, arte y cultura orientados a la difusión del conocimiento y la vinculación social.', '2.0', 1);
INSERT INTO preguntas (id, rubro_id, numero, texto, version, activo) VALUES (26, 4, 27, 'La institución cuenta con convocatorias, registros o programas formativos vigentes que comprueban el fomento institucional al emprendimiento social, la economía solidaria y la sustentabilidad ambiental.', '2.0', 1);
INSERT INTO rubros (id, numero, nombre, descripcion, contexto, orden, activo) VALUES (5, 5, 'Inclusión, Equidad e Interculturalidad', 'Acceso equitativo, atención a grupos vulnerables, perspectiva de género e interculturalidad.', 'Esta dimensión evalúa la madurez normativa y operativa con la que la IES desmantela las barreras estructurales de discriminación. Verifica la existencia, aplicación sistemática y evaluación continua de acciones afirmativas, adaptaciones de accesibilidad, proyectos de diálogo intercultural y protocolos oficiales diseñados para prevenir, sancionar y erradicar la violencia de género, el hostigamiento o cualquier barrera de aprendizaje.', 5, 1);
INSERT INTO preguntas (id, rubro_id, numero, texto, version, activo) VALUES (27, 5, 28, 'Los registros institucionales o normativas evidencian la implementación formal de acciones (becas, cuotas, tutorías) orientadas al acceso, permanencia y egreso oportuno de estudiantes pertenecientes a grupos históricamente vulnerados.', '2.0', 1);
INSERT INTO preguntas (id, rubro_id, numero, texto, version, activo) VALUES (28, 5, 29, 'Los documentos de infraestructura, manuales operativos o valoraciones tecnológicas documentan el cumplimiento de las adaptaciones de accesibilidad universal (física, digital y de materiales) para personas con discapacidad.', '2.0', 1);
INSERT INTO preguntas (id, rubro_id, numero, texto, version, activo) VALUES (29, 5, 30, 'La normatividad institucional cuenta con protocolos formalmente publicados y estructuras operativas (ej. unidades o comités) vigentes para la prevención, atención, sanción y erradicación de la violencia de género, hostigamiento y discriminación.', '2.0', 1);
INSERT INTO preguntas (id, rubro_id, numero, texto, version, activo) VALUES (30, 5, 31, 'Para fines de control documental en la validación de este instrumento, por favor seleccione la opción «Inexistente».', '2.0', 1);
INSERT INTO preguntas (id, rubro_id, numero, texto, version, activo) VALUES (31, 5, 32, 'Las planeaciones didácticas, catálogos de proyectos o planes de trabajo evidencian la ejecución de acciones estructuradas para el diálogo intercultural y la incorporación de saberes de pueblos originarios y afrodescendientes en la academia.', '2.0', 1);
INSERT INTO preguntas (id, rubro_id, numero, texto, version, activo) VALUES (32, 5, 33, 'Los documentos institucionales, actas de participación o registros de actividades extracurriculares comprueban mecanismos específicos que aseguran la integración y el reconocimiento de estudiantes de pueblos indígenas y comunidades afrodescendientes.', '2.0', 1);
INSERT INTO preguntas (id, rubro_id, numero, texto, version, activo) VALUES (33, 5, 34, 'La institución dispone de portafolios de evidencias, memorias de vinculación o planes de estudio que acreditan proyectos activos enfocados en la preservación, uso y valoración de las lenguas originarias de la región.', '2.0', 1);
INSERT INTO preguntas (id, rubro_id, numero, texto, version, activo) VALUES (34, 5, 35, 'Los programas (o proyectos) curriculares, perfiles de egreso y programas de estudio evidencian documentalmente la transversalización de la perspectiva de género y la promoción de la igualdad sustantiva.', '2.0', 1);
INSERT INTO rubros (id, numero, nombre, descripcion, contexto, orden, activo) VALUES (6, 6, 'Evaluación Institucional, Gestión de Datos y Mejora Continua', 'Sistemas de información, evaluación del desempeño, acreditación y mejora continua.', 'Esta dimensión valora el nivel de consolidación de los sistemas articulados de autoevaluación institucional. Verifica mediante registros, informes y dictámenes la existencia de sistemas de información analítica, la toma de decisiones directivas fundamentada en datos empíricos y la elaboración oficial de Planes de Mejora Continua que sistematicen metas, indicadores y aseguren la participación comprobable de la comunidad educativa.', 6, 1);
INSERT INTO preguntas (id, rubro_id, numero, texto, version, activo) VALUES (35, 6, 36, 'Los manuales operativos, plataformas de gestión o reportes oficiales documentan el funcionamiento de un sistema articulado de autoevaluación que monitorea los indicadores cualitativos y cuantitativos de los procesos académicos.', '2.0', 1);
INSERT INTO preguntas (id, rubro_id, numero, texto, version, activo) VALUES (36, 6, 37, 'Las actas de los órganos colegiados o los dictámenes de planeación y asignación presupuestal evidencian que las decisiones estratégicas se fundamentan explícitamente en el análisis de datos de desempeño institucional.', '2.0', 1);
INSERT INTO preguntas (id, rubro_id, numero, texto, version, activo) VALUES (37, 6, 38, 'Los informes de evaluación interna integran los registros documentales (encuestas aplicadas, minutas de grupos focales, actas de asambleas) que comprueban la captura y sistematización formal de la retroalimentación de la comunidad institucional.', '2.0', 1);
INSERT INTO preguntas (id, rubro_id, numero, texto, version, activo) VALUES (38, 6, 39, 'La institución dispone de Planes de Mejora Continua, debidamente autorizados, que derivan de los diagnósticos previos y establecen documentalmente metas, indicadores de evaluación y responsables directos.', '2.0', 1);
INSERT INTO preguntas (id, rubro_id, numero, texto, version, activo) VALUES (39, 6, 40, 'Los acervos institucionales (repositorios, gacetas, portafolios de evidencias) constatan la ejecución de procesos estandarizados para documentar, sistematizar y difundir las buenas prácticas educativas y de gestión.', '2.0', 1);
INSERT INTO rubros (id, numero, nombre, descripcion, contexto, orden, activo) VALUES (7, 7, 'Vanguardia, Innovación Social y Desarrollo Tecnológico', 'Innovación educativa, transformación digital, transferencia tecnológica y emprendimiento social.', 'Esta dimensión acredita, mediante inventarios técnicos, normatividad y registros operativos, la capacidad instalada de la institución para integrar ecosistemas digitales, modalidades no escolarizadas y entornos híbridos. Comprueba formalmente la apropiación sociotécnica, la digitalización de procesos administrativos, el uso ético de tecnologías emergentes (como la Inteligencia Artificial) y la ejecución sistemática de programas de formación en competencias digitales para el cuerpo académico.', 7, 1);
INSERT INTO preguntas (id, rubro_id, numero, texto, version, activo) VALUES (40, 7, 41, 'Los inventarios de licenciamiento, bitácoras técnicas o reportes de infraestructura documentan la operatividad de las plataformas digitales y tecnológicas necesarias para soportar entornos de aprendizaje virtuales, híbridos o multimodales.', '2.0', 1);
INSERT INTO preguntas (id, rubro_id, numero, texto, version, activo) VALUES (41, 7, 42, 'Existe normatividad institucional formal que prohíbe de manera estricta y definitiva el uso de cualquier ecosistema digital, plataforma virtual o tecnología de la información en todos los procesos de enseñanza.', '2.0', 1);
INSERT INTO preguntas (id, rubro_id, numero, texto, version, activo) VALUES (42, 7, 43, 'Los registros de capacitación, constancias emitidas o catálogos formativos acreditan la ejecución de programas continuos dirigidos a la plantilla docente para el desarrollo de competencias o saberes digitales e innovación educativa.', '2.0', 1);
INSERT INTO preguntas (id, rubro_id, numero, texto, version, activo) VALUES (43, 7, 44, 'La normatividad interna dispone de lineamientos, acuerdos o protocolos oficiales que regulan y promueven el uso ético, crítico y pedagógico de herramientas de Inteligencia Artificial (IA) y tecnologías emergentes.', '2.0', 1);
INSERT INTO preguntas (id, rubro_id, numero, texto, version, activo) VALUES (44, 7, 45, 'Los manuales de procedimientos, reportes de calidad o portales oficiales comprueban la digitalización operativa de los trámites escolares y servicios administrativos clave orientados a optimizar la atención comunitaria.', '2.0', 1);
INSERT INTO preguntas (id, rubro_id, numero, texto, version, activo) VALUES (45, 7, 46, 'La institución cuenta con tableros de control, anuarios estadísticos o reportes de indicadores de desempeño generados por un sistema de monitoreo interno, los cuales evidencian la medición del impacto de las políticas educativas sobre la eficiencia terminal.', '2.0', 1);

-- Aviso de privacidad integral vigente
INSERT INTO avisos_privacidad (titulo, contenido, version, activo) VALUES ('Aviso de Privacidad Integral de la Evaluación Diagnóstica IES', 'AVISO DE PRIVACIDAD INTEGRAL DEL SISTEMA DE EVALUACIÓN DIAGNÓSTICA DE INSTITUCIONES DE EDUCACIÓN SUPERIOR

La Secretaría de Educación de Veracruz (SEV), a través de la Dirección General de Evaluación, con domicilio en la ciudad de Xalapa, Veracruz, es responsable del tratamiento de los datos personales que usted proporcione al registrar su cuenta institucional y al responder el instrumento de evaluación diagnóstica.

I. Datos personales que se recaban
Se recaban los siguientes datos de identificación y contacto: nombre completo, título, cargo, número de empleado o matrícula, correo electrónico institucional, teléfono, institución de educación superior a la que pertenece y documento de validación institucional. También se recaban las respuestas del cuestionario y la información complementaria de evaluación externa.

II. Finalidades del tratamiento
1. Verificar la identidad y el carácter de responsable de la institución de educación superior.
2. Administrar el acceso al Portal IES y dar seguimiento a la participación institucional.
3. Integrar, resguardar y analizar las respuestas de cada periodo de evaluación.
4. Generar indicadores, reportes y comparativas para la toma de decisiones educativas.
5. Atender solicitudes de acceso, reaperturas, aclaraciones y notificaciones relacionadas con el proceso de evaluación.

III. Fundamento legal
El tratamiento se realiza con fundamento en la Ley General de Protección de Datos Personales en Posesión de Sujetos Obligados, la Ley de Protección de Datos Personales en Posesión de Sujetos Obligados para el Estado de Veracruz de Ignacio de la Llave, la Ley General de Transparencia y Acceso a la Información Pública y demás normativa aplicable.

IV. Transferencias
La información agregada podrá compartirse con las áreas competentes de la SEV y, en su caso, con autoridades educativas federales, únicamente para fines estadísticos, de evaluación y de planeación educativa. No se comercializan datos personales ni se transfieren para finalidades distintas a las señaladas.

V. Conservación y seguridad
Los datos se conservan durante el tiempo necesario para cumplir con las finalidades descritas y con las obligaciones legales aplicables. Se protegen mediante controles de acceso, cifrado de contraseñas, registros de auditoría y respaldos periódicos de la información.

VI. Derechos ARCO
Usted puede solicitar el acceso, rectificación, cancelación u oposición al tratamiento de sus datos personales, así como revocar el consentimiento otorgado, a través de la unidad de transparencia de la Secretaría de Educación de Veracruz, presentando la solicitud correspondiente con los requisitos que establece la normativa aplicable.

VII. Consentimiento y cambios
Al marcar la opción de aceptación, usted manifiesta que ha leído y comprendido este aviso y otorga su consentimiento para el tratamiento de sus datos personales en los términos descritos. Cualquier modificación a este aviso se publicará en el Portal IES con su nueva versión y fecha de actualización.

Última actualización: versión 2.0.', '2.0', 1);

-- ----------------------------------------------------------------------------
-- Historial de Evaluación Externa (Datos Complementarios): reactivos 47 a 51
-- ----------------------------------------------------------------------------
-- Este apartado es configurable desde el módulo Instrumento. El tipo de
-- respuesta permite opciones, año o texto libre. No se promedia con la escala
-- de madurez de las siete dimensiones.
INSERT INTO rubros (id, numero, nombre, descripcion, contexto, orden, activo, es_complementario)
VALUES (8, 8, 'Historial de Evaluación Externa (Datos Complementarios)', 'Participación en el SEAES, evaluaciones de otros organismos y comentarios complementarios.', 'Este apartado recopila información complementaria sobre la participación de la institución en procesos de evaluación externa. Sus respuestas no forman parte del índice de madurez institucional; se utilizan para integrar el historial institucional y orientar acciones de acompañamiento de la SEV.', 8, 1, 1);

INSERT INTO preguntas (id, rubro_id, numero, texto, tipo_respuesta, opciones, obligatoria, ayuda, version, activo)
VALUES (46, 8, 47, '¿La institución ha participado en el Sistema de Evaluación y Acreditación de la Educación Superior (SEAES)?', 'opcion', '["Sí", "No", "En proceso de integración"]', 1, 'Seleccione una opción.', '1.0', 1);

INSERT INTO preguntas (id, rubro_id, numero, texto, tipo_respuesta, opciones, obligatoria, ayuda, version, activo)
VALUES (47, 8, 48, 'Indique el año más reciente en que la institución participó en el SEAES.', 'anio', '["2022", "2023", "2024", "2025", "2026"]', 1, 'Seleccione el año más reciente (2022–2026).', '1.0', 1);

INSERT INTO preguntas (id, rubro_id, numero, texto, tipo_respuesta, opciones, obligatoria, ayuda, version, activo)
VALUES (48, 8, 49, '¿La institución ha sido evaluada o acreditada por otros organismos externos?', 'opcion', '["Sí", "No"]', 1, 'Seleccione una opción.', '1.0', 1);

INSERT INTO preguntas (id, rubro_id, numero, texto, tipo_respuesta, opciones, obligatoria, ayuda, version, activo)
VALUES (49, 8, 50, 'Especifique el organismo evaluador o acreditador, el año y el nivel o estatus obtenido.', 'texto', NULL, 1, 'Incluya organismo, año y nivel o estatus.', '1.0', 1);

INSERT INTO preguntas (id, rubro_id, numero, texto, tipo_respuesta, opciones, obligatoria, ayuda, version, activo)
VALUES (50, 8, 51, 'Comentarios adicionales sobre el historial de evaluación externa (opcional).', 'texto', NULL, 0, 'Campo opcional.', '1.0', 1);

-- Periodo inicial: se crea el periodo del año en curso, abierto.
INSERT INTO periodos (anio, numero, nombre, estado, fecha_apertura)
VALUES (YEAR(CURDATE()), 1, CONCAT(YEAR(CURDATE()), '-1'), 'ABIERTO', UTC_TIMESTAMP());
