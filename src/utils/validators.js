const { AppError } = require('./AppError');

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

/** Normaliza un correo electrónico. */
const normalizarEmail = (email) => String(email || '').trim().toLowerCase();

/** Indica si el valor es un entero positivo. */
const esEnteroPositivo = (valor) => {
  const numero = Number(valor);
  return Number.isInteger(numero) && numero > 0;
};

/** Convierte un valor a entero positivo. */
const parsearEnteroPositivo = (valor, campo) => {
  if (valor === undefined || valor === null || valor === '') return null;
  if (!esEnteroPositivo(valor)) {
    throw new AppError(400, `El campo ${campo} debe ser un número entero positivo.`, 'FILTRO_INVALIDO');
  }
  return Number(valor);
};

/** Valida un entero dentro del rango permitido. */
const exigirEntero = (valor, campo, { min = 1, max = Number.MAX_SAFE_INTEGER } = {}) => {
  const numero = Number(valor);
  if (!Number.isInteger(numero) || numero < min || numero > max) {
    throw new AppError(
      400,
      `El campo ${campo} debe ser un número entero entre ${min} y ${max}.`,
      'VALIDACION'
    );
  }
  return numero;
};

/** Valida y recorta un texto de búsqueda. */
const parsearTextoFiltro = (valor, campo, maxLongitud = 100) => {
  if (valor === undefined || valor === null) return null;
  const texto = String(valor).trim();
  if (!texto) return null;
  if (texto.length > maxLongitud) {
    throw new AppError(400, `El campo ${campo} excede la longitud permitida.`, 'FILTRO_INVALIDO');
  }
  return texto;
};

/** Valida el formato de un correo. */
const validarEmail = (email) => {
  const normalizado = normalizarEmail(email);
  if (normalizado.length > 150 || !EMAIL_REGEX.test(normalizado)) {
    throw new AppError(400, 'El correo electrónico no tiene un formato válido.', 'EMAIL_INVALIDO');
  }
  return normalizado;
};

/** Valida un texto obligatorio. */
const exigirTexto = (valor, campo, { min = 2, max = 150 } = {}) => {
  const texto = String(valor ?? '').trim();
  if (texto.length < min || texto.length > max) {
    throw new AppError(
      400,
      `El campo ${campo} debe tener entre ${min} y ${max} caracteres.`,
      'VALIDACION'
    );
  }
  return texto;
};

/** Valida un texto opcional. */
const textoOpcional = (valor, campo, { max = 250 } = {}) => {
  if (valor === undefined || valor === null) return null;
  const texto = String(valor).trim();
  if (!texto) return null;
  if (texto.length > max) {
    throw new AppError(400, `El campo ${campo} excede ${max} caracteres.`, 'VALIDACION');
  }
  return texto;
};

/** Valida la fortaleza mínima de una contraseña. */
const validarPassword = (password, campo = 'contraseña') => {
  if (typeof password !== 'string' || password.length < 8 || password.length > 72) {
    throw new AppError(
      400,
      `La ${campo} debe tener entre 8 y 72 caracteres.`,
      'PASSWORD_INVALIDA'
    );
  }
  return password;
};

/** Convierte un valor a booleano estricto. */
const parsearBooleano = (valor, campo) => {
  if (typeof valor === 'boolean') return valor;
  if (valor === 'true' || valor === 1 || valor === '1') return true;
  if (valor === 'false' || valor === 0 || valor === '0') return false;
  if (valor === undefined || valor === null) return null;
  throw new AppError(400, `El campo ${campo} debe ser verdadero o falso.`, 'VALIDACION');
};

/** Valida el formato de un teléfono. */
const validarTelefono = (valor) => {
  const telefono = String(valor ?? '').trim();
  if (!/^[0-9+()\s-]{7,30}$/.test(telefono)) {
    throw new AppError(400, 'El teléfono no tiene un formato válido.', 'TELEFONO_INVALIDO');
  }
  return telefono;
};

/** Escapa los comodines de LIKE. */
const escaparLike = (texto) => String(texto).replace(/[\\%_]/g, (caracter) => `\\${caracter}`);

const TITULOS_VALIDOS = ['Lic.', 'Ing.', 'Mtro.', 'Mtra.', 'Dr.', 'Dra.'];
/** Normaliza un título académico. */
const normalizarTitulo = (valor) => {
  const titulo = String(valor ?? '').trim();
  if (!TITULOS_VALIDOS.includes(titulo)) {
    throw new AppError(400, 'El grado académico debe ser Lic., Ing., Mtro., Mtra., Dr. o Dra.', 'TITULO_INVALIDO');
  }
  return titulo;
};

module.exports = {
  normalizarEmail,
  esEnteroPositivo,
  parsearEnteroPositivo,
  exigirEntero,
  parsearTextoFiltro,
  validarEmail,
  exigirTexto,
  textoOpcional,
  validarPassword,
  parsearBooleano,
  validarTelefono,
  normalizarTitulo,
  escaparLike,
  TITULOS_VALIDOS
};
