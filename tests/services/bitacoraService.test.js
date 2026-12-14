jest.mock('../../src/config/db', () => ({ query: jest.fn() }));

const db = require('../../src/config/db');
const bitacora = require('../../src/services/bitacoraService');

beforeEach(() => {
  jest.spyOn(console, 'error').mockImplementation(() => {});
});

afterEach(() => {
  jest.restoreAllMocks();
});

describe('BitacoraService - pruebas de caja blanca', () => {
  test('TC-BIT-01 registrar serializa el detalle en JSON', async () => {
    db.query.mockResolvedValueOnce({ affectedRows: 1 });
    await bitacora.registrar({
      usuarioId: 1,
      accion: 'USUARIO_CREADO',
      entidad: 'usuarios',
      entidadId: 5,
      detalle: { email: 'u@sev.gob.mx' }
    });

    expect(db.query).toHaveBeenCalledWith(expect.any(String), [
      1,
      'USUARIO_CREADO',
      'usuarios',
      5,
      '{"email":"u@sev.gob.mx"}',
      null,
      null
    ]);
  });

  test('TC-BIT-02 registrar conserva el detalle cuando ya es texto', async () => {
    db.query.mockResolvedValueOnce({ affectedRows: 1 });
    await bitacora.registrar({ accion: 'LOGIN', entidad: 'usuarios', detalle: 'texto plano' });
    expect(db.query.mock.calls[0][1][4]).toBe('texto plano');
  });

  test('TC-BIT-03 registrar convierte detalle nulo a null', async () => {
    db.query.mockResolvedValueOnce({ affectedRows: 1 });
    await bitacora.registrar({ accion: 'LOGIN', entidad: 'usuarios' });
    expect(db.query.mock.calls[0][1]).toEqual([null, 'LOGIN', 'usuarios', null, null, null, null]);
  });

  test('TC-BIT-04 registrar no interrumpe la operacion si falla la base', async () => {
    db.query.mockRejectedValueOnce(new Error('tabla bloqueada'));
    await expect(
      bitacora.registrar({ accion: 'LOGIN', entidad: 'usuarios' })
    ).resolves.toBeUndefined();
    expect(console.error).toHaveBeenCalled();
  });

  test('TC-BIT-05 listar devuelve los eventos', async () => {
    db.query.mockResolvedValueOnce({ rows: [{ id: 1, accion: 'LOGIN' }] });
    await expect(bitacora.listar()).resolves.toEqual([{ id: 1, accion: 'LOGIN' }]);
  });
});
