const { AppError } = require('../../src/utils/AppError');
const { asyncHandler } = require('../../src/utils/asyncHandler');

describe('AppError y asyncHandler - pruebas de caja blanca', () => {
  test('TC-UTL-01 AppError conserva codigo HTTP, mensaje y clave', () => {
    const error = new AppError(404, 'No encontrado', 'NO_ENCONTRADO');
    expect(error).toBeInstanceOf(Error);
    expect(error.name).toBe('AppError');
    expect(error.statusCode).toBe(404);
    expect(error.message).toBe('No encontrado');
    expect(error.codigo).toBe('NO_ENCONTRADO');
    expect(error.esOperacional).toBe(true);
  });

  test('TC-UTL-02 AppError usa ERROR como codigo por defecto', () => {
    expect(new AppError(500, 'Falla').codigo).toBe('ERROR');
  });

  test('TC-UTL-03 asyncHandler ejecuta el controlador y no llama next()', async () => {
    const req = {};
    const res = {};
    const next = jest.fn();
    const controlador = jest.fn().mockResolvedValue('ok');
    await asyncHandler(controlador)(req, res, next);
    expect(controlador).toHaveBeenCalledWith(req, res, next);
    expect(next).not.toHaveBeenCalled();
  });

  test('TC-UTL-04 asyncHandler envia a next() el error rechazado', async () => {
    const error = new Error('fallo asincrono');
    const next = jest.fn();
    await asyncHandler(() => Promise.reject(error))({}, {}, next);
    expect(next).toHaveBeenCalledWith(error);
  });
});
