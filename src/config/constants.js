/** Constantes compartidas de roles y reglas del sistema. */
const ROLES = {
  PRINCIPAL: 'ROL_PRINCIPAL',
  ADMIN_ACCESOS: 'ADMIN_ACCESOS',
  CONSULTA: 'CONSULTA',
  SUBSISTEMA: 'SUBSISTEMA',
  INSTITUCION: 'INSTITUCION'
};

const ROLES_ADMIN = [ROLES.PRINCIPAL, ROLES.ADMIN_ACCESOS];
const ROLES_VALIDOS = Object.values(ROLES);

const ESTADOS_SOLICITUD = {
  PENDIENTE: 'PENDIENTE',
  APROBADA: 'APROBADA',
  RECHAZADA: 'RECHAZADA'
};

const ESTADOS_PERIODO = {
  PLANEADO: 'PLANEADO',
  ABIERTO: 'ABIERTO',
  CERRADO: 'CERRADO'
};

const ESTADOS_CUESTIONARIO = {
  EN_CAPTURA: 'EN_CAPTURA',
  ABIERTO: 'ABIERTO',
  CERRADO: 'CERRADO',
  REABIERTO: 'REABIERTO'
};

const ESCALA = [
  { valor: 1, descripcion: 'Inexistente o no documentado' },
  { valor: 2, descripcion: 'Existente parcialmente' },
  { valor: 3, descripcion: 'Diseñado y existe formalmente' },
  { valor: 4, descripcion: 'Implementado y opera sistemáticamente' },
  { valor: 5, descripcion: 'Evaluado y en mejora continua' }
];

const RUBROS_BASE = [
  {
    numero: 1,
    nombre: 'Gobernanza y gestión institucional',
    descripcion:
      'Transparencia, normatividad, órganos colegiados y toma de decisiones institucionales.'
  },
  {
    numero: 2,
    nombre: 'Desarrollo académico y formación profesional',
    descripcion:
      'Pertinencia de los programas educativos, trayectorias escolares y formación del estudiantado.'
  },
  {
    numero: 3,
    nombre: 'Investigación y generación de conocimiento',
    descripcion:
      'Producción científica, cuerpos académicos, financiamiento y divulgación del conocimiento.'
  },
  {
    numero: 4,
    nombre: 'Vinculación y compromiso con la responsabilidad social',
    descripcion:
      'Relación con el entorno, sector productivo, servicio social y compromiso comunitario.'
  },
  {
    numero: 5,
    nombre: 'Inclusión, equidad e interculturalidad',
    descripcion:
      'Acceso equitativo, atención a grupos vulnerables, perspectiva de género e interculturalidad.'
  },
  {
    numero: 6,
    nombre: 'Evaluación institucional, gestión de datos y mejora continua',
    descripcion:
      'Sistemas de información, evaluación del desempeño, acreditación y mejora continua.'
  },
  {
    numero: 7,
    nombre: 'Vanguardia, innovación social y desarrollo tecnológico',
    descripcion:
      'Innovación educativa, transformación digital, transferencia tecnológica y emprendimiento social.'
  }
];

module.exports = {
  ROLES,
  ROLES_ADMIN,
  ROLES_VALIDOS,
  ESTADOS_SOLICITUD,
  ESTADOS_PERIODO,
  ESTADOS_CUESTIONARIO,
  ESCALA,
  RUBROS_BASE
};
