jest.mock('multer', () => {
  const multerMock = jest.fn(() => ({
    single: () => (req, res, cb) => cb(global.__multerError || null)
  }));
  multerMock.memoryStorage = jest.fn(() => ({}));
  return multerMock;
});

const multer = require('multer');
const { recibirDocumento, TIPOS_PERMITIDOS } = require('../../src/middlewares/upload');

const opciones = multer.mock.calls[0][0];

afterEach(() => {
  delete global.__multerError;
});

describe('upload middleware - pruebas de caja blanca', () => {
  test('TC-UPL-01 acepta solo PDF, JPG, PNG y WEBP', () => {
    expect([...TIPOS_PERMITIDOS]).toEqual([
      'application/pdf',
      'image/jpeg',
      'image/png',
      'image/webp'
    ]);
    expect(TIPOS_PERMITIDOS.has('application/x-msdownload')).toBe(false);
  });

  test('TC-UPL-02 fileFilter admite un tipo permitido', () => {
    const cb = jest.fn();
    opciones.fileFilter({}, { mimetype: 'application/pdf' }, cb);
    expect(cb).toHaveBeenCalledWith(null, true);
  });

  test('TC-UPL-03 fileFilter rechaza un tipo no permitido', () => {
    const cb = jest.fn();
    opciones.fileFilter({}, { mimetype: 'text/html' }, cb);
    const error = cb.mock.calls[0][0];
    expect(error.statusCode).toBe(400);
    expect(error.codigo).toBe('TIPO_ARCHIVO_INVALIDO');
  });

  test('TC-UPL-04 limita el archivo a un elemento y al tamano configurado', () => {
    expect(opciones.limits.files).toBe(1);
    expect(opciones.limits.fileSize).toBe(8 * 1024 * 1024);
  });

  test('TC-UPL-05 recibirDocumento continua cuando no hay error', () => {
    const next = jest.fn();
    recibirDocumento({}, {}, next);
    expect(next).toHaveBeenCalledWith();
  });

  test('TC-UPL-06 traduce LIMIT_FILE_SIZE a 413', () => {
    global.__multerError = { code: 'LIMIT_FILE_SIZE' };
    const next = jest.fn();
    recibirDocumento({}, {}, next);
    expect(next.mock.calls[0][0].statusCode).toBe(413);
    expect(next.mock.calls[0][0].codigo).toBe('ARCHIVO_DEMASIADO_GRANDE');
  });

  test('TC-UPL-07 traduce LIMIT_UNEXPECTED_FILE a 400', () => {
    global.__multerError = { code: 'LIMIT_UNEXPECTED_FILE' };
    const next = jest.fn();
    recibirDocumento({}, {}, next);
    expect(next.mock.calls[0][0].statusCode).toBe(400);
    expect(next.mock.calls[0][0].codigo).toBe('ARCHIVO_INESPERADO');
  });

  test('TC-UPL-08 propaga cualquier otro error de carga', () => {
    const original = new Error('fallo de disco');
    global.__multerError = original;
    const next = jest.fn();
    recibirDocumento({}, {}, next);
    expect(next).toHaveBeenCalledWith(original);
  });
});
