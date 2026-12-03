-- ============================================================================
--  SISTEMA DE EVALUACIÓN INSTITUCIONAL SEP
--  Base de datos: sistema_sep_evaluacion
--  Motor: MySQL 8.0+ / MySQL Innovation (probado en MySQL 26.10)
--  Contraseña de todos los usuarios de prueba: 123456
-- ============================================================================
--  NOTA: este script reinicia la base de datos para que pueda ejecutarse
--  varias veces sin duplicar información. No usarlo en producción con datos.
--
--  OBSOLETO: conserva el esquema antiguo (modulos / respuestas.institucion_id)
--  y no coincide con el esquema vigente. Para instalar el sistema use:
--      npm run db:setup
--  que aplica database/schema.sql y carga los datos de demostración.
-- ============================================================================

DROP DATABASE IF EXISTS sistema_sep_evaluacion;
CREATE DATABASE sistema_sep_evaluacion
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;

USE sistema_sep_evaluacion;

-- ----------------------------------------------------------------------------
-- 1. Catálogo geográfico y jerárquico
-- ----------------------------------------------------------------------------
CREATE TABLE subsistemas (
  id INT AUTO_INCREMENT PRIMARY KEY,
  nombre VARCHAR(150) NOT NULL,
  clave_oficial VARCHAR(30) NOT NULL UNIQUE,
  estado VARCHAR(100) NOT NULL,
  region VARCHAR(100) NOT NULL,
  tipo_control VARCHAR(30) NOT NULL DEFAULT 'PUBLICA',
  control_detalle VARCHAR(60) NOT NULL DEFAULT 'Pública Estatal',
  activo BOOLEAN NOT NULL DEFAULT TRUE,
  creado_en TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_subsistemas_estado (estado),
  INDEX idx_subsistemas_region (region),
  INDEX idx_subsistemas_control (tipo_control)
) ENGINE=InnoDB;

CREATE TABLE instituciones (
  id INT AUTO_INCREMENT PRIMARY KEY,
  subsistema_id INT NOT NULL,
  nombre VARCHAR(150) NOT NULL,
  clave_cct VARCHAR(30) NOT NULL UNIQUE,
  municipio VARCHAR(100) NOT NULL,
  activo BOOLEAN NOT NULL DEFAULT TRUE,
  creado_en TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_instituciones_subsistema
    FOREIGN KEY (subsistema_id) REFERENCES subsistemas(id)
    ON DELETE CASCADE ON UPDATE CASCADE,
  INDEX idx_instituciones_subsistema (subsistema_id),
  INDEX idx_instituciones_municipio (municipio)
) ENGINE=InnoDB;

-- ----------------------------------------------------------------------------
-- 2. Usuarios y control de roles
-- ----------------------------------------------------------------------------
CREATE TABLE usuarios (
  id INT AUTO_INCREMENT PRIMARY KEY,
  nombre_completo VARCHAR(150) NOT NULL,
  email VARCHAR(120) NOT NULL UNIQUE,
  password_hash VARCHAR(255) NOT NULL,
  rol ENUM('ROL_PRINCIPAL', 'SUBSISTEMA', 'INSTITUCION') NOT NULL,
  subsistema_id INT NULL,
  institucion_id INT NULL,
  activo BOOLEAN NOT NULL DEFAULT TRUE,
  ultimo_acceso TIMESTAMP NULL DEFAULT NULL,
  creado_en TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_usuarios_subsistema
    FOREIGN KEY (subsistema_id) REFERENCES subsistemas(id)
    ON DELETE SET NULL ON UPDATE CASCADE,
  CONSTRAINT fk_usuarios_institucion
    FOREIGN KEY (institucion_id) REFERENCES instituciones(id)
    ON DELETE SET NULL ON UPDATE CASCADE,
  -- La consistencia rol/asignación se valida también en el backend.
  INDEX idx_usuarios_rol (rol)
) ENGINE=InnoDB;

-- ----------------------------------------------------------------------------
-- 3. Módulos y preguntas
-- ----------------------------------------------------------------------------
CREATE TABLE modulos (
  id INT AUTO_INCREMENT PRIMARY KEY,
  nombre VARCHAR(100) NOT NULL,
  descripcion TEXT,
  orden INT NOT NULL DEFAULT 0
) ENGINE=InnoDB;

CREATE TABLE preguntas (
  id INT AUTO_INCREMENT PRIMARY KEY,
  modulo_id INT NOT NULL,
  numero_pregunta INT NOT NULL,
  texto_pregunta TEXT NOT NULL,
  activo BOOLEAN NOT NULL DEFAULT TRUE,
  CONSTRAINT fk_preguntas_modulo
    FOREIGN KEY (modulo_id) REFERENCES modulos(id)
    ON DELETE CASCADE ON UPDATE CASCADE,
  UNIQUE KEY unique_modulo_numero (modulo_id, numero_pregunta)
) ENGINE=InnoDB;

-- ----------------------------------------------------------------------------
-- 4. Respuestas (escala 1 a 5)
-- ----------------------------------------------------------------------------
CREATE TABLE respuestas (
  id INT AUTO_INCREMENT PRIMARY KEY,
  institucion_id INT NOT NULL,
  pregunta_id INT NOT NULL,
  valor TINYINT NOT NULL,
  fecha_respuesta TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
    ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT chk_respuesta_valor CHECK (valor BETWEEN 1 AND 5),
  UNIQUE KEY unique_institucion_pregunta (institucion_id, pregunta_id),
  CONSTRAINT fk_respuestas_institucion
    FOREIGN KEY (institucion_id) REFERENCES instituciones(id)
    ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT fk_respuestas_pregunta
    FOREIGN KEY (pregunta_id) REFERENCES preguntas(id)
    ON DELETE CASCADE ON UPDATE CASCADE,
  INDEX idx_respuestas_pregunta (pregunta_id)
) ENGINE=InnoDB;

-- ============================================================================
-- DATOS DE PRUEBA
-- ============================================================================

INSERT INTO subsistemas (id, nombre, clave_oficial, estado, region, tipo_control, control_detalle) VALUES
(1, 'Universidad Veracruzana', '30MSU0940B', 'Veracruz', 'Capital', 'PUBLICA', 'Pública Estatal'),
(2, 'TecNM - Instituto Tecnológico Superior de Xalapa', '30EIT0001Z', 'Veracruz', 'Capital', 'PUBLICA', 'Pública Estatal'),
(3, 'Universidad Cristóbal Colón (UCC)', '30MSU0001U', 'Veracruz', 'Sotavento', 'PRIVADA', 'Privada con RVOE Estatal (SEV)'),
(4, 'Universidad Tecnológica del Centro de Veracruz', '30MSU1200C', 'Veracruz', 'Las Montañas', 'PUBLICA', 'Pública Estatal'),
(5, 'TecNM - Instituto Tecnológico de Veracruz', '30DIT0001F', 'Veracruz', 'Sotavento', 'PUBLICA', 'Pública Federal'),
(6, 'Universidad Anáhuac Veracruz - Campus Xalapa', '30MSU0025A', 'Veracruz', 'Capital', 'PRIVADA', 'Privada con RVOE Federal (SEP)'),
(7, 'Universidad de Xalapa (UX)', '30MSU0018X', 'Veracruz', 'Capital', 'PRIVADA', 'Privada con RVOE Estatal (SEV)');

INSERT INTO instituciones (id, subsistema_id, nombre, clave_cct, municipio) VALUES
(1, 1, 'Facultad de Contaduría y Administración', '30USU0010A', 'Xalapa'),
(2, 1, 'Facultad de Ingeniería', '30USU0011B', 'Boca del Río'),
(3, 1, 'Facultad de Enfermería', '30USU0012C', 'Xalapa'),
(4, 1, 'Facultad de Ciencias Administrativas y Sociales', '30USU0013D', 'Xalapa'),
(5, 2, 'Departamento de Sistemas Computacionales', '30EIT0010C', 'Xalapa'),
(6, 2, 'Departamento de Ciencias Económico-Administrativas', '30EIT0011D', 'Xalapa'),
(7, 3, 'Campus Calasanz - División de Negocios', '30USU0070A', 'Veracruz'),
(8, 3, 'Campus Torrente Viver - División de Ingenierías', '30USU0071B', 'Boca del Río'),
(9, 4, 'División de Ingeniería', '30UTV0010E', 'Cuitláhuac'),
(10, 5, 'División de Ingeniería Mecatrónica y Química', '30DIT0010M', 'Veracruz'),
(11, 6, 'Escuela de Medicina y Ciencias de la Salud', '30MSU0025M', 'Xalapa'),
(12, 7, 'Escuela de Derecho y Ciencias Sociales', '30MSU0018D', 'Xalapa');

-- Contraseña de todos los usuarios: 123456
-- Hash bcrypt generado con bcryptjs (10 rondas).
INSERT INTO usuarios
  (id, nombre_completo, email, password_hash, rol, subsistema_id, institucion_id)
VALUES
(1, 'Dirección General de Educación Universitaria - SEV', 'admin@sev.gob.mx',
 '$2b$10$WBfHZZrinl5fMbZtdYv1WuLNe5UaBAv/LbHTW0M0VIDlXm0kuoO4u', 'ROL_PRINCIPAL', NULL, NULL),
(2, 'Rectoría Universidad Veracruzana', 'rectoria@uv.mx',
 '$2b$10$WBfHZZrinl5fMbZtdYv1WuLNe5UaBAv/LbHTW0M0VIDlXm0kuoO4u', 'SUBSISTEMA', 1, NULL),
(3, 'Dirección Facultad de Contaduría', 'fca@uv.mx',
 '$2b$10$WBfHZZrinl5fMbZtdYv1WuLNe5UaBAv/LbHTW0M0VIDlXm0kuoO4u', 'INSTITUCION', 1, 1),
(4, 'Dirección Facultad de Ingeniería', 'ingenieria@uv.mx',
 '$2b$10$WBfHZZrinl5fMbZtdYv1WuLNe5UaBAv/LbHTW0M0VIDlXm0kuoO4u', 'INSTITUCION', 1, 2),
(5, 'Rectoría Universidad Cristóbal Colón', 'rectoria@ucc.mx',
 '$2b$10$WBfHZZrinl5fMbZtdYv1WuLNe5UaBAv/LbHTW0M0VIDlXm0kuoO4u', 'SUBSISTEMA', 3, NULL),
(6, 'Jefatura de Sistemas Computacionales', 'sistemas@xalapa.tecnm.mx',
 '$2b$10$WBfHZZrinl5fMbZtdYv1WuLNe5UaBAv/LbHTW0M0VIDlXm0kuoO4u', 'INSTITUCION', 2, 5),
(7, 'Dirección General de Evaluación SEP/SEV', 'admin@sep.gob.mx',
 '$2b$10$WBfHZZrinl5fMbZtdYv1WuLNe5UaBAv/LbHTW0M0VIDlXm0kuoO4u', 'ROL_PRINCIPAL', NULL, NULL);

INSERT INTO modulos (id, nombre, descripcion, orden) VALUES
(1, 'Gobernanza', 'Transparencia, normatividad y toma de decisiones institucionales.', 1),
(2, 'Inversión', 'Asignación y eficiencia del gasto en proyectos educativos.', 2),
(3, 'Deuda (Educativa y Financiera)', 'Sostenibilidad financiera, pasivos y rezago educativo.', 3),
(4, 'Inclusión', 'Equidad de acceso, becas y atención a grupos vulnerables.', 4),
(5, 'Evaluación', 'Indicadores de calidad, acreditación y mejora continua.', 5),
(6, 'Infraestructura', 'Equipamiento tecnológico, aulas y conectividad.', 6);

-- 30 preguntas: 6 módulos x 5 reactivos
INSERT INTO preguntas (modulo_id, numero_pregunta, texto_pregunta) VALUES
-- Módulo 1: Gobernanza
(1, 1, '¿Cuenta la institución con órganos colegiados activos y reglamentos actualizados?'),
(1, 2, '¿Se publican de manera transparente los informes anuales de gestión y presupuesto?'),
(1, 3, '¿Existen mecanismos formales de rendición de cuentas ante la comunidad educativa?'),
(1, 4, '¿Los procesos de designación de autoridades cumplen con la normatividad vigente?'),
(1, 5, '¿Se aplican protocolos efectivos de ética y prevención de conflictos de interés?'),
-- Módulo 2: Inversión
(2, 1, '¿El presupuesto asignado cubre las necesidades operativas prioritarias del ciclo escolar?'),
(2, 2, '¿Se destina un porcentaje específico a proyectos de innovación e investigación?'),
(2, 3, '¿Los procesos de licitación y compras se realizan bajo criterios de eficiencia y austeridad?'),
(2, 4, '¿Existe un plan de inversión multianual alineado al plan de desarrollo institucional?'),
(2, 5, '¿Se evalúa el retorno social y académico de las inversiones realizadas?'),
-- Módulo 3: Deuda
(3, 1, '¿La institución mantiene sus obligaciones fiscales y de seguridad social al corriente?'),
(3, 2, '¿El nivel de endeudamiento financiero permite operar sin comprometer la nómina?'),
(3, 3, '¿Existen estrategias activas para reducir el rezago educativo y la deserción (deuda educativa)?'),
(3, 4, '¿Se cuenta con reservas financieras para contingencias operativas?'),
(3, 5, '¿Los pasivos con proveedores se liquidan dentro de los plazos contractuales?'),
-- Módulo 4: Inclusión
(4, 1, '¿Las instalaciones cuentan con accesibilidad universal para personas con discapacidad?'),
(4, 2, '¿Existen programas de becas internas para estudiantes en situación de vulnerabilidad?'),
(4, 3, '¿Se implementan protocolos de igualdad de género y erradicación de la violencia?'),
(4, 4, '¿Se ofrece acompañamiento psicopedagógico para prevenir el abandono escolar?'),
(4, 5, '¿La matrícula refleja políticas activas de inclusión de comunidades indígenas o rurales?'),
-- Módulo 5: Evaluación
(5, 1, '¿Los programas educativos cuentan con acreditaciones vigentes por organismos externos?'),
(5, 2, '¿Se realizan evaluaciones periódicas al desempeño docente con retroalimentación?'),
(5, 3, '¿Se da seguimiento sistemático a la empleabilidad de los egresados?'),
(5, 4, '¿Los resultados de las evaluaciones se utilizan para actualizar los planes de estudio?'),
(5, 5, '¿Existen indicadores clave de desempeño (KPIs) monitoreados trimestralmente?'),
-- Módulo 6: Infraestructura
(6, 1, '¿Las aulas y laboratorios cumplen con las normas de seguridad y protección civil?'),
(6, 2, '¿La conectividad a internet cubre adecuadamente las necesidades académicas y administrativas?'),
(6, 3, '¿El equipo de cómputo y software especializado se encuentra actualizado?'),
(6, 4, '¿Existe un programa preventivo de mantenimiento para las instalaciones físicas?'),
(6, 5, '¿Los espacios bibliotecarios y acervo digital son suficientes para la matrícula actual?');

-- Respuestas de demostración (valores deterministas, sin RAND)
-- Institución 1: evaluación completa y con nivel alto.
INSERT INTO respuestas (institucion_id, pregunta_id, valor)
SELECT 1, p.id, LEAST(5, 4 + MOD(p.id + p.modulo_id * 2, 3))
FROM preguntas p;

-- Institución 2: evaluación parcial (22 de 30) con nivel medio.
INSERT INTO respuestas (institucion_id, pregunta_id, valor)
SELECT 2, p.id, LEAST(5, 3 + MOD(p.id + p.modulo_id, 3))
FROM preguntas p
WHERE p.id <= 22;

-- Institución 3: evaluación completa con nivel medio.
INSERT INTO respuestas (institucion_id, pregunta_id, valor)
SELECT 3, p.id, 3 + MOD(p.id + p.modulo_id, 2)
FROM preguntas p;

-- Institución 5: evaluación completa con nivel alto.
INSERT INTO respuestas (institucion_id, pregunta_id, valor)
SELECT 5, p.id, LEAST(5, 4 + MOD(p.id * 2 + p.modulo_id, 3))
FROM preguntas p;

-- Institución 6: evaluación parcial (15 de 30).
INSERT INTO respuestas (institucion_id, pregunta_id, valor)
SELECT 6, p.id, 3 + MOD(p.id + p.modulo_id, 2)
FROM preguntas p
WHERE p.id <= 15;

-- Institución 7: evaluación completa con nivel alto.
INSERT INTO respuestas (institucion_id, pregunta_id, valor)
SELECT 7, p.id, LEAST(5, 4 + MOD(p.id + p.modulo_id, 3))
FROM preguntas p;

-- Institución 9: evaluación casi completa con nivel bajo-medio.
INSERT INTO respuestas (institucion_id, pregunta_id, valor)
SELECT 9, p.id, 2 + MOD(p.id + p.modulo_id * 2, 3)
FROM preguntas p
WHERE p.id <= 27;

-- La institución 4 y 8 quedan sin captura para demostrar el estado "Pendiente".

-- ============================================================================
-- VERIFICACIÓN
-- ============================================================================
SELECT 'subsistemas' AS tabla, COUNT(*) AS registros FROM subsistemas
UNION ALL SELECT 'instituciones', COUNT(*) FROM instituciones
UNION ALL SELECT 'usuarios', COUNT(*) FROM usuarios
UNION ALL SELECT 'modulos', COUNT(*) FROM modulos
UNION ALL SELECT 'preguntas', COUNT(*) FROM preguntas
UNION ALL SELECT 'respuestas', COUNT(*) FROM respuestas;
