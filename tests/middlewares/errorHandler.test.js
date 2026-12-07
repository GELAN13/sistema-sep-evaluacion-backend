const env = require('../../src/config/env');
const { notFound, errorHandler } = require('../../src/middlewares/errorHandler');

const respuesta = () => {
  const res = { status: jest.fn(), json: jest.fn() };
  res.status.mockReturnValue(res);
  res.json.mockReturnValue(res);
  return res;
};

const req = { method: 'GET', originalUrl: '/api/prueba' };

beforeEach(() => {
  jest.spyOn(console, 'error').mockImplementation(() => {});
});

afterEach(() => {
  jest.restoreAllMocks();
});

describe('errorHandler - pruebas de caja blanca', () => {
  test('TC-ERR-01 notFound genera un error 404', () => {
    const next = jest.fn();
    notFound(req, {}, next);
    expect(next.mock.calls[0][0].statusCode).toBe(404);
    expect(next.mock.calls[0][0].codigo).toBe('RUTA_NO_ENCONTRADA');
  });

  test('TC-ERR-02 responde un AppError con su codigo y mensaje', () => {
    const res = respuesta();
    const error = { statusCode: 400, message: 'Dato invalido', codigo: 'VALIDACION' };
    errorHandler(error, req, res, jest.fn());
    expect(res.status).toHaveBeenCalledWith(400);
    expect(res.json).toHaveBeenCalledWith(
      expect.objectContaining({ mensaje: 'Dato invalido', codigo: 'VALIDACION' })
    );
  });

  test('TC-ERR-03 convierte ER_DUP_ENTRY en 409', () => {
    const res = respuesta();
    errorHandler({ code: 'ER_DUP_ENTRY', message: 'duplicado' }, req, res, jest.fn());
    expect(res.status).toHaveBeenCalledWith(409);
    expect(res.json).toHaveBeenCalledWith(
      expect.objectContaining({ codigo: 'REGISTRO_DUPLICADO' })
    );
  });

  test('TC-ERR-04 convierte errores de llave foranea en 400', () => {
    const res = respuesta();
    errorHandler({ code: 'ER_NO_REFERENCED_ROW_2' }, req, res, jest.fn());
    expect(res.status).toHaveBeenCalledWith(400);
    expect(res.json).toHaveBeenCalledWith(
      expect.objectContaining({ codigo: 'REFERENCIA_INVALIDA' })
    );
  });

  test('TC-ERR-05 convierte errores de datos nulos o truncados en 400', () => {
    const res = respuesta();
    errorHandler({ code: 'ER_BAD_NULL_ERROR' }, req, res, jest.fn());
    expect(res.json).toHaveBeenCalledWith(expect.objectContaining({ codigo: 'DATOS_INVALIDOS' }));
  });

  test('TC-ERR-06 convierte JSON mal formado en 400', () => {
    const res = respuesta();
    errorHandler({ type: 'entity.parse.failed' }, req, res, jest.fn());
    expect(res.json).toHaveBeenCalledWith(expect.objectContaining({ codigo: 'JSON_INVALIDO' }));
  });

  test('TC-ERR-07 convierte cuerpo demasiado grande en 413', () => {
    const res = respuesta();
    errorHandler({ type: 'entity.too.large' }, req, res, jest.fn());
    expect(res.status).toHaveBeenCalledWith(413);
  });

  test('TC-ERR-08 convierte LIMIT_FILE_SIZE en 413', () => {
    const res = respuesta();
    errorHandler({ code: 'LIMIT_FILE_SIZE' }, req, res, jest.fn());
    expect(res.status).toHaveBeenCalledWith(413);
    expect(res.json).toHaveBeenCalledWith(
      expect.objectContaining({ codigo: 'ARCHIVO_DEMASIADO_GRANDE' })
    );
  });

  test('TC-ERR-09 responde 500 para errores no controlados', () => {
    const res = respuesta();
    errorHandler(new Error('fallo inesperado'), req, res, jest.fn());
    expect(res.status).toHaveBeenCalledWith(500);
    expect(res.json).toHaveBeenCalledWith(
      expect.objectContaining({ codigo: 'ERROR_INTERNO', ruta: 'GET /api/prueba' })
    );
  });

  test('TC-ERR-10 en produccion oculta el mensaje interno', () => {
    const res = respuesta();
    const anterior = env.esProduccion;
    env.esProduccion = true;
    errorHandler(new Error('secreto interno'), req, res, jest.fn());
    expect(res.json).toHaveBeenCalledWith(
      expect.objectContaining({ mensaje: expect.stringContaining('error interno') })
    );
    env.esProduccion = anterior;
  });
});
