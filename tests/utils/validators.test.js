const {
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
} = require('../../src/utils/validators');
const { AppError } = require('../../src/utils/AppError');

const errorDe = (fn) => {
  try {
    fn();
  } catch (error) {
    return error;
  }
  return null;
};

describe('validators.js - pruebas de caja blanca', () => {
  test('TC-VAL-01 normalizarEmail recorta y convierte a minusculas', () => {
    expect(normalizarEmail('  Alumno@SEV.gob.MX  ')).toBe('alumno@sev.gob.mx');
    expect(normalizarEmail(null)).toBe('');
    expect(normalizarEmail(undefined)).toBe('');
  });

  test('TC-VAL-02 esEnteroPositivo acepta enteros mayores a cero', () => {
    expect(esEnteroPositivo(5)).toBe(true);
    expect(esEnteroPositivo('7')).toBe(true);
    expect(esEnteroPositivo(0)).toBe(false);
    expect(esEnteroPositivo(1.5)).toBe(false);
    expect(esEnteroPositivo('abc')).toBe(false);
  });

  test('TC-VAL-03 parsearEnteroPositivo devuelve null para vacios', () => {
    expect(parsearEnteroPositivo(undefined, 'id')).toBeNull();
    expect(parsearEnteroPositivo(null, 'id')).toBeNull();
    expect(parsearEnteroPositivo('', 'id')).toBeNull();
  });

  test('TC-VAL-04 parsearEnteroPositivo convierte valores validos', () => {
    expect(parsearEnteroPositivo('12', 'id')).toBe(12);
  });

  test('TC-VAL-05 parsearEnteroPositivo rechaza valores invalidos', () => {
    const error = errorDe(() => parsearEnteroPositivo('-2', 'subsistema'));
    expect(error).toBeInstanceOf(AppError);
    expect(error.statusCode).toBe(400);
    expect(error.codigo).toBe('FILTRO_INVALIDO');
  });

  test('TC-VAL-06 exigirEntero acepta el limite inferior y superior', () => {
    expect(exigirEntero(1, 'periodo', { min: 1, max: 4 })).toBe(1);
    expect(exigirEntero('4', 'periodo', { min: 1, max: 4 })).toBe(4);
  });

  test('TC-VAL-07 exigirEntero rechaza valores fuera de rango', () => {
    expect(errorDe(() => exigirEntero(5, 'periodo', { min: 1, max: 4 })).codigo).toBe('VALIDACION');
    expect(errorDe(() => exigirEntero('x', 'anio')).statusCode).toBe(400);
  });

  test('TC-VAL-08 parsearTextoFiltro devuelve null para valores vacios', () => {
    expect(parsearTextoFiltro(undefined, 'busqueda')).toBeNull();
    expect(parsearTextoFiltro('   ', 'busqueda')).toBeNull();
  });

  test('TC-VAL-09 parsearTextoFiltro recorta y valida longitud', () => {
    expect(parsearTextoFiltro('  hola  ', 'busqueda')).toBe('hola');
    expect(errorDe(() => parsearTextoFiltro('x'.repeat(101), 'busqueda')).codigo).toBe('FILTRO_INVALIDO');
  });

  test('TC-VAL-10 validarEmail acepta correos validos y normaliza', () => {
    expect(validarEmail(' Persona@SEV.gob.mx ')).toBe('persona@sev.gob.mx');
  });

  test('TC-VAL-11 validarEmail rechaza formatos invalidos', () => {
    expect(errorDe(() => validarEmail('correo-sin-arroba')).codigo).toBe('EMAIL_INVALIDO');
    expect(errorDe(() => validarEmail('a@b.c')).codigo).toBe('EMAIL_INVALIDO');
    expect(errorDe(() => validarEmail(`${'x'.repeat(150)}@a.com`)).codigo).toBe('EMAIL_INVALIDO');
  });

  test('TC-VAL-12 exigirTexto acepta texto dentro del rango', () => {
    expect(exigirTexto('  Juan Perez  ', 'nombre')).toBe('Juan Perez');
  });

  test('TC-VAL-13 exigirTexto rechaza texto corto o largo', () => {
    expect(errorDe(() => exigirTexto('ab', 'nombre', { min: 5 })).codigo).toBe('VALIDACION');
    expect(errorDe(() => exigirTexto('x'.repeat(151), 'nombre')).codigo).toBe('VALIDACION');
    expect(errorDe(() => exigirTexto(null, 'nombre')).codigo).toBe('VALIDACION');
  });

  test('TC-VAL-14 textoOpcional devuelve null o texto recortado', () => {
    expect(textoOpcional(null, 'cargo')).toBeNull();
    expect(textoOpcional('   ', 'cargo')).toBeNull();
    expect(textoOpcional('  Docente ', 'cargo')).toBe('Docente');
  });

  test('TC-VAL-15 textoOpcional rechaza textos que exceden el maximo', () => {
    expect(errorDe(() => textoOpcional('x'.repeat(251), 'cargo')).codigo).toBe('VALIDACION');
  });

  test('TC-VAL-16 validarPassword acepta de 8 a 72 caracteres', () => {
    expect(validarPassword('12345678')).toBe('12345678');
    expect(validarPassword('x'.repeat(72))).toHaveLength(72);
  });

  test('TC-VAL-17 validarPassword rechaza longitudes y tipos invalidos', () => {
    expect(errorDe(() => validarPassword('1234567')).codigo).toBe('PASSWORD_INVALIDA');
    expect(errorDe(() => validarPassword('x'.repeat(73))).codigo).toBe('PASSWORD_INVALIDA');
    expect(errorDe(() => validarPassword(12345678)).codigo).toBe('PASSWORD_INVALIDA');
  });

  test('TC-VAL-18 parsearBooleano interpreta booleanos, textos y numeros', () => {
    expect(parsearBooleano(true, 'activo')).toBe(true);
    expect(parsearBooleano('false', 'activo')).toBe(false);
    expect(parsearBooleano(1, 'activo')).toBe(true);
    expect(parsearBooleano('0', 'activo')).toBe(false);
    expect(parsearBooleano(null, 'activo')).toBeNull();
  });

  test('TC-VAL-19 parsearBooleano rechaza valores desconocidos', () => {
    expect(errorDe(() => parsearBooleano('quizas', 'activo')).codigo).toBe('VALIDACION');
  });

  test('TC-VAL-20 validarTelefono acepta formatos permitidos', () => {
    expect(validarTelefono('+52 (228) 123-4567')).toBe('+52 (228) 123-4567');
  });

  test('TC-VAL-21 validarTelefono rechaza formatos invalidos', () => {
    expect(errorDe(() => validarTelefono('abc')).codigo).toBe('TELEFONO_INVALIDO');
  });

  test('TC-VAL-22 normalizarTitulo acepta titulos del catalogo', () => {
    expect(TITULOS_VALIDOS).toContain('Dra.');
    expect(normalizarTitulo(' Mtra. ')).toBe('Mtra.');
  });

  test('TC-VAL-23 normalizarTitulo rechaza titulos no permitidos', () => {
    expect(errorDe(() => normalizarTitulo('Licenciado')).codigo).toBe('TITULO_INVALIDO');
  });

  test('TC-VAL-24 escaparLike neutraliza comodines de SQL LIKE', () => {
    expect(escaparLike('50%_a\\b')).toBe('50\\%\\_a\\\\b');
  });
});
