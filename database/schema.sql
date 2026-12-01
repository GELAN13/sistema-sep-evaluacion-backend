-- ============================================================================
--  SISTEMA DE EVALUACIÓN DIAGNÓSTICA PARA IES - SEV VERACRUZ
--  Motor: PostgreSQL 17
--
--  Este script reinicia el esquema público. Úselo solo en desarrollo o en la
--  instalación inicial. Para respaldos de producción use pg_dump.
-- ============================================================================

DROP SCHEMA IF EXISTS public CASCADE;
CREATE SCHEMA public;
SET client_encoding = 'UTF8';

-- ----------------------------------------------------------------------------
-- 1. Catálogo institucional
-- ----------------------------------------------------------------------------
CREATE TABLE subsistemas (
  id SERIAL PRIMARY KEY,
  nombre VARCHAR(150) NOT NULL,
  clave_oficial VARCHAR(30) NOT NULL UNIQUE,
  estado VARCHAR(100) NOT NULL DEFAULT 'Veracruz',
  region VARCHAR(100) NOT NULL,
  tipo_control VARCHAR(30) NOT NULL DEFAULT 'PUBLICA'
    CHECK (tipo_control IN ('PUBLICA', 'PRIVADA')),
  control_detalle VARCHAR(80) NOT NULL DEFAULT 'Pública Estatal',
  activo BOOLEAN NOT NULL DEFAULT TRUE,
  creado_en TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX idx_subsistemas_region ON subsistemas (region);
CREATE INDEX idx_subsistemas_control ON subsistemas (tipo_control, control_detalle);

CREATE TABLE instituciones (
  id SERIAL PRIMARY KEY,
  subsistema_id INT NOT NULL REFERENCES subsistemas(id) ON DELETE CASCADE ON UPDATE CASCADE,
  nombre VARCHAR(150) NOT NULL,
  clave_cct VARCHAR(30) NOT NULL UNIQUE,
  campus_plantel VARCHAR(150),
  municipio VARCHAR(100) NOT NULL,
  localidad VARCHAR(100),
  direccion VARCHAR(250),
  contacto VARCHAR(150),
  activo BOOLEAN NOT NULL DEFAULT TRUE,
  creado_en TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX idx_instituciones_subsistema ON instituciones (subsistema_id);
CREATE INDEX idx_instituciones_municipio ON instituciones (municipio);

-- ----------------------------------------------------------------------------
-- 2. Usuarios, roles y solicitudes de acceso
-- ----------------------------------------------------------------------------
CREATE TABLE usuarios (
  id SERIAL PRIMARY KEY,
  nombre_completo VARCHAR(150) NOT NULL,
  titulo VARCHAR(20),
  cargo VARCHAR(120),
  numero_empleado VARCHAR(50),
  telefono VARCHAR(30),
  email VARCHAR(150) NOT NULL UNIQUE,
  password_hash VARCHAR(255) NOT NULL,
  rol VARCHAR(20) NOT NULL
    CHECK (rol IN ('ROL_PRINCIPAL', 'ADMIN_ACCESOS', 'CONSULTA', 'SUBSISTEMA', 'INSTITUCION')),
  subsistema_id INT REFERENCES subsistemas(id) ON DELETE SET NULL ON UPDATE CASCADE,
  institucion_id INT REFERENCES instituciones(id) ON DELETE SET NULL ON UPDATE CASCADE,
  activo BOOLEAN NOT NULL DEFAULT TRUE,
  debe_cambiar_password BOOLEAN NOT NULL DEFAULT FALSE,
  ultimo_acceso TIMESTAMPTZ,
  creado_en TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX idx_usuarios_rol ON usuarios (rol);
CREATE INDEX idx_usuarios_subsistema ON usuarios (subsistema_id);
CREATE INDEX idx_usuarios_institucion ON usuarios (institucion_id);

CREATE TABLE solicitudes_acceso (
  id SERIAL PRIMARY KEY,
  folio VARCHAR(24) NOT NULL UNIQUE,
  nombre_completo VARCHAR(150) NOT NULL,
  titulo VARCHAR(20) NOT NULL,
  cargo VARCHAR(120) NOT NULL,
  numero_empleado VARCHAR(50) NOT NULL,
  email VARCHAR(150) NOT NULL,
  telefono VARCHAR(30) NOT NULL,
  subsistema_id INT NOT NULL REFERENCES subsistemas(id) ON DELETE CASCADE ON UPDATE CASCADE,
  institucion_id INT NOT NULL REFERENCES instituciones(id) ON DELETE CASCADE ON UPDATE CASCADE,
  documento_archivo VARCHAR(255) NOT NULL,
  documento_nombre VARCHAR(255) NOT NULL,
  documento_mime VARCHAR(100),
  estado VARCHAR(20) NOT NULL DEFAULT 'PENDIENTE'
    CHECK (estado IN ('PENDIENTE', 'APROBADA', 'RECHAZADA')),
  motivo_rechazo TEXT,
  usuario_id INT REFERENCES usuarios(id) ON DELETE SET NULL ON UPDATE CASCADE,
  revisado_por INT REFERENCES usuarios(id) ON DELETE SET NULL ON UPDATE CASCADE,
  revisado_en TIMESTAMPTZ,
  correo_enviado_en TIMESTAMPTZ,
  creado_en TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX idx_solicitudes_estado ON solicitudes_acceso (estado);
CREATE INDEX idx_solicitudes_subsistema ON solicitudes_acceso (subsistema_id);
CREATE INDEX idx_solicitudes_institucion ON solicitudes_acceso (institucion_id);
CREATE UNIQUE INDEX ux_solicitud_pendiente_email
  ON solicitudes_acceso (LOWER(email)) WHERE estado = 'PENDIENTE';

-- ----------------------------------------------------------------------------
-- 3. Periodos, aviso de privacidad e instrumento
-- ----------------------------------------------------------------------------
CREATE TABLE periodos (
  id SERIAL PRIMARY KEY,
  anio INT NOT NULL CHECK (anio BETWEEN 2000 AND 2100),
  numero INT NOT NULL CHECK (numero BETWEEN 1 AND 4),
  nombre VARCHAR(20) NOT NULL UNIQUE,
  estado VARCHAR(16) NOT NULL DEFAULT 'PLANEADO'
    CHECK (estado IN ('PLANEADO', 'ABIERTO', 'CERRADO')),
  fecha_apertura TIMESTAMPTZ,
  fecha_cierre TIMESTAMPTZ,
  creado_por INT REFERENCES usuarios(id) ON DELETE SET NULL ON UPDATE CASCADE,
  creado_en TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (anio, numero)
);
-- Solo puede existir un periodo abierto a la vez.
CREATE UNIQUE INDEX ux_periodo_abierto ON periodos (estado) WHERE estado = 'ABIERTO';

CREATE TABLE avisos_privacidad (
  id SERIAL PRIMARY KEY,
  titulo VARCHAR(180) NOT NULL,
  contenido TEXT NOT NULL,
  version VARCHAR(20) NOT NULL DEFAULT '1.0',
  activo BOOLEAN NOT NULL DEFAULT TRUE,
  actualizado_por INT REFERENCES usuarios(id) ON DELETE SET NULL ON UPDATE CASCADE,
  actualizado_en TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE rubros (
  id SERIAL PRIMARY KEY,
  numero INT NOT NULL UNIQUE CHECK (numero BETWEEN 1 AND 7),
  nombre VARCHAR(180) NOT NULL,
  descripcion TEXT,
  orden INT NOT NULL DEFAULT 0,
  activo BOOLEAN NOT NULL DEFAULT TRUE
);

CREATE TABLE preguntas (
  id SERIAL PRIMARY KEY,
  rubro_id INT NOT NULL REFERENCES rubros(id) ON DELETE CASCADE ON UPDATE CASCADE,
  numero INT NOT NULL CHECK (numero > 0),
  texto TEXT NOT NULL,
  version VARCHAR(20) NOT NULL DEFAULT '1.0',
  activo BOOLEAN NOT NULL DEFAULT TRUE,
  creado_en TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (rubro_id, numero)
);
CREATE INDEX idx_preguntas_rubro ON preguntas (rubro_id, numero);

CREATE TABLE niveles_madurez (
  valor INT PRIMARY KEY CHECK (valor BETWEEN 1 AND 5),
  descripcion VARCHAR(150) NOT NULL
);

-- ----------------------------------------------------------------------------
-- 4. Cuestionarios, respuestas y apartado complementario
-- ----------------------------------------------------------------------------
CREATE TABLE cuestionarios (
  id SERIAL PRIMARY KEY,
  institucion_id INT NOT NULL REFERENCES instituciones(id) ON DELETE CASCADE ON UPDATE CASCADE,
  periodo_id INT NOT NULL REFERENCES periodos(id) ON DELETE CASCADE ON UPDATE CASCADE,
  usuario_id INT REFERENCES usuarios(id) ON DELETE SET NULL ON UPDATE CASCADE,
  persona_responsable VARCHAR(150) NOT NULL,
  cargo_responsable VARCHAR(120) NOT NULL,
  estado VARCHAR(20) NOT NULL DEFAULT 'EN_CAPTURA'
    CHECK (estado IN ('EN_CAPTURA', 'ABIERTO', 'CERRADO', 'REABIERTO')),
  aviso_aceptado_en TIMESTAMPTZ,
  aviso_id INT REFERENCES avisos_privacidad(id) ON DELETE SET NULL ON UPDATE CASCADE,
  fecha_inicio TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  fecha_cierre TIMESTAMPTZ,
  motivo_reapertura TEXT,
  reapertura_solicitada_en TIMESTAMPTZ,
  reapertura_autorizada_por INT REFERENCES usuarios(id) ON DELETE SET NULL ON UPDATE CASCADE,
  reapertura_autorizada_en TIMESTAMPTZ,
  veces_reaperturado INT NOT NULL DEFAULT 0,
  actualizado_en TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (institucion_id, periodo_id)
);
CREATE INDEX idx_cuestionarios_estado ON cuestionarios (estado);
CREATE INDEX idx_cuestionarios_periodo ON cuestionarios (periodo_id);

CREATE TABLE respuestas (
  id SERIAL PRIMARY KEY,
  cuestionario_id INT NOT NULL REFERENCES cuestionarios(id) ON DELETE CASCADE ON UPDATE CASCADE,
  pregunta_id INT NOT NULL REFERENCES preguntas(id) ON DELETE CASCADE ON UPDATE CASCADE,
  valor INT NOT NULL CHECK (valor BETWEEN 1 AND 5),
  fecha_respuesta TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (cuestionario_id, pregunta_id)
);
CREATE INDEX idx_respuestas_pregunta ON respuestas (pregunta_id);
CREATE INDEX idx_respuestas_cuestionario ON respuestas (cuestionario_id);

CREATE TABLE evaluacion_externa (
  id SERIAL PRIMARY KEY,
  cuestionario_id INT NOT NULL UNIQUE REFERENCES cuestionarios(id) ON DELETE CASCADE ON UPDATE CASCADE,
  participacion_previa BOOLEAN NOT NULL DEFAULT FALSE,
  anio_participacion INT,
  acreditaciones BOOLEAN NOT NULL DEFAULT FALSE,
  especificacion_acreditacion TEXT,
  comentarios TEXT,
  actualizado_en TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ----------------------------------------------------------------------------
-- 5. Auditoría y correos
-- ----------------------------------------------------------------------------
CREATE TABLE bitacora (
  id SERIAL PRIMARY KEY,
  usuario_id INT REFERENCES usuarios(id) ON DELETE SET NULL ON UPDATE CASCADE,
  accion VARCHAR(60) NOT NULL,
  entidad VARCHAR(60) NOT NULL,
  entidad_id INT,
  detalle TEXT,
  creado_en TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX idx_bitacora_fecha ON bitacora (creado_en DESC);

CREATE TABLE correos (
  id SERIAL PRIMARY KEY,
  destinatario VARCHAR(150) NOT NULL,
  asunto VARCHAR(200) NOT NULL,
  cuerpo TEXT NOT NULL,
  modo VARCHAR(20) NOT NULL,
  estado VARCHAR(20) NOT NULL DEFAULT 'ENVIADO'
    CHECK (estado IN ('ENVIADO', 'ERROR', 'SIMULADO')),
  error TEXT,
  creado_en TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
