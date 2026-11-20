const { AppError } = require('./AppError');

const ROLES = {
  PRINCIPAL: 'ROL_PRINCIPAL',
  SUBSISTEMA: 'SUBSISTEMA',
  INSTITUCION: 'INSTITUCION'
};

const ROLES_VALIDOS = Object.values(ROLES);
const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

const normalizarEmail = (email) => String(email || '').trim().toLowerCase();

const esEnteroPositivo = (valor) => {
  const numero = Number(valor);
  return Number.isInteger(numero) && numero > 0;
};

const parsearEnteroPositivo = (valor, campo) => {
  if (valor === undefined || valor === null || valor === '') return null;
  if (!esEnteroPositivo(valor)) {
    throw new AppError(400, `El campo ${campo} debe ser un número entero positivo.`, 'FILTRO_INVALIDO');
  }
  return Number(valor);
};

const parsearTextoFiltro = (valor, campo, maxLongitud = 100) => {
  if (valor === undefined || valor === null) return null;
  const texto = String(valor).trim();
  if (!texto) return null;
  if (texto.length > maxLongitud) {
    throw new AppError(400, `El campo ${campo} excede la longitud permitida.`, 'FILTRO_INVALIDO');
  }
  return texto;
};

const validarEmail = (email) => {
  const normalizado = normalizarEmail(email);
  if (!EMAIL_REGEX.test(normalizado)) {
    throw new AppError(400, 'El correo electrónico no tiene un formato válido.', 'EMAIL_INVALIDO');
  }
  return normalizado;
};

const exigirTexto = (valor, campo, { min = 2, max = 150 } = {}) => {
  const texto = String(valor || '').trim();
  if (texto.length < min || texto.length > max) {
    throw new AppError(
      400,
      `El campo ${campo} debe tener entre ${min} y ${max} caracteres.`,
      'VALIDACION'
    );
  }
  return texto;
};

module.exports = {
  ROLES,
  ROLES_VALIDOS,
  normalizarEmail,
  esEnteroPositivo,
  parsearEnteroPositivo,
  parsearTextoFiltro,
  validarEmail,
  exigirTexto
};
