jest.mock('../../src/config/db', () => ({ query: jest.fn() }));

const jwt = require('jsonwebtoken');
const db = require('../../src/config/db');
const env = require('../../src/config/env');
const { verificarToken, permitirRoles, permitirAdmin } = require('../../src/middlewares/authMiddleware');

const token = (payload, opciones = {}) =>
  jwt.sign(payload, env.jwt.secret, { issuer: 'sistema-sep-evaluacion', expiresIn: '1h', ...opciones });

const ejecutar = async (req) => {
  const next = jest.fn();
  await verificarToken(req, {}, next);
  return next;
};

describe('authMiddleware - pruebas de caja blanca', () => {
  test('TC-MID-01 rechaza peticiones sin token Bearer', async () => {
    const next = await ejecutar({ headers: {} });
    expect(next).toHaveBeenCalledWith(expect.objectContaining({ statusCode: 401, codigo: 'TOKEN_NO_PROPORCIONADO' }));
  });

  test('TC-MID-02 rechaza esquemas distintos a Bearer', async () => {
    const next = await ejecutar({ headers: { authorization: 'Basic abc' } });
    expect(next.mock.calls[0][0].codigo).toBe('TOKEN_NO_PROPORCIONADO');
  });

  test('TC-MID-03 rechaza un token invalido', async () => {
    const next = await ejecutar({ headers: { authorization: 'Bearer token-falso' } });
    expect(next.mock.calls[0][0].statusCode).toBe(401);
    expect(next.mock.calls[0][0].codigo).toBe('TOKEN_INVALIDO');
  });

  test('TC-MID-04 distingue un token expirado', async () => {
    const expirado = token({ sub: '1' }, { expiresIn: -10 });
    const next = await ejecutar({ headers: { authorization: `Bearer ${expirado}` } });
    expect(next.mock.calls[0][0].codigo).toBe('TOKEN_EXPIRADO');
  });

  test('TC-MID-05 rechaza un subject no numerico', async () => {
    const next = await ejecutar({ headers: { authorization: `Bearer ${token({ sub: 'abc' })}` } });
    expect(next.mock.calls[0][0].codigo).toBe('TOKEN_INVALIDO');
  });

  test('TC-MID-06 rechaza un token de usuario inexistente', async () => {
    db.query.mockResolvedValueOnce({ rows: [] });
    const next = await ejecutar({ headers: { authorization: `Bearer ${token({ sub: '1' })}` } });
    expect(next.mock.calls[0][0].statusCode).toBe(401);
    expect(next.mock.calls[0][0].codigo).toBe('USUARIO_INEXISTENTE');
  });

  test('TC-MID-07 rechaza una cuenta desactivada', async () => {
    db.query.mockResolvedValueOnce({ rows: [{ id: 1, activo: 0 }] });
    const next = await ejecutar({ headers: { authorization: `Bearer ${token({ sub: '1' })}` } });
    expect(next.mock.calls[0][0].statusCode).toBe(403);
    expect(next.mock.calls[0][0].codigo).toBe('USUARIO_INACTIVO');
  });

  test('TC-MID-08 token valido carga el usuario en la peticion', async () => {
    const usuario = { id: 1, activo: 1, rol: 'INSTITUCION', institucion_id: 5 };
    db.query.mockResolvedValueOnce({ rows: [usuario] });
    const req = { headers: { authorization: `Bearer ${token({ sub: '1' })}` } };
    const next = await ejecutar(req);
    expect(req.usuario).toEqual(usuario);
    expect(next).toHaveBeenCalledWith();
  });

  test('TC-MID-09 permitirRoles deja pasar un rol autorizado', () => {
    const next = jest.fn();
    permitirRoles('ROL_PRINCIPAL', 'ADMIN_ACCESOS')(
      { usuario: { rol: 'ADMIN_ACCESOS' } },
      {},
      next
    );
    expect(next).toHaveBeenCalledWith();
  });

  test('TC-MID-10 permitirRoles bloquea un rol no autorizado', () => {
    const next = jest.fn();
    permitirRoles('ROL_PRINCIPAL')({ usuario: { rol: 'INSTITUCION' } }, {}, next);
    expect(next.mock.calls[0][0].statusCode).toBe(403);
    expect(next.mock.calls[0][0].codigo).toBe('ROL_NO_AUTORIZADO');
  });

  test('TC-MID-11 permitirRoles bloquea cuando no hay usuario autenticado', () => {
    const next = jest.fn();
    permitirRoles('ROL_PRINCIPAL')({}, {}, next);
    expect(next.mock.calls[0][0].codigo).toBe('ROL_NO_AUTORIZADO');
  });

  test('TC-MID-12 permitirAdmin admite administradores y rechaza instituciones', () => {
    const permitido = jest.fn();
    permitirAdmin({ usuario: { rol: 'ROL_PRINCIPAL' } }, {}, permitido);
    expect(permitido).toHaveBeenCalledWith();

    const denegado = jest.fn();
    permitirAdmin({ usuario: { rol: 'INSTITUCION' } }, {}, denegado);
    expect(denegado.mock.calls[0][0].codigo).toBe('ROL_NO_AUTORIZADO');
  });
});
