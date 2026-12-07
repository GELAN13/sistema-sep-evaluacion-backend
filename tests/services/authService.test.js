jest.mock('../../src/config/db', () => ({ query: jest.fn() }));

const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const db = require('../../src/config/db');
const env = require('../../src/config/env');
const authService = require('../../src/services/authService');
const { AppError } = require('../../src/utils/AppError');

const PASSWORD = 'Password123';
let hash;

const usuarioFila = (extra = {}) => ({
  id: 1,
  nombre_completo: 'Ana Torres',
  titulo: 'Mtra.',
  cargo: 'Directora',
  numero_empleado: 'EMP-1',
  telefono: '2281234567',
  email: 'ana@sev.gob.mx',
  password_hash: hash,
  rol: 'INSTITUCION',
  subsistema_id: 2,
  institucion_id: 5,
  activo: 1,
  debe_cambiar_password: 0,
  ultimo_acceso: null,
  ...extra
});

const capturarError = async (promesa) => {
  try {
    await promesa;
  } catch (error) {
    return error;
  }
  return null;
};

beforeAll(() => {
  hash = bcrypt.hashSync(PASSWORD, 4);
});

describe('AuthService - pruebas de caja blanca', () => {
  test('TC-AUT-01 login exitoso devuelve token y usuario publico', async () => {
    db.query
      .mockResolvedValueOnce({ rows: [usuarioFila()] })
      .mockResolvedValueOnce({ rows: [], affectedRows: 1 });

    const resultado = await authService.login({ email: ' ANA@SEV.gob.mx ', password: PASSWORD });

    expect(resultado.token).toBeTruthy();
    expect(resultado.tipo).toBe('Bearer');
    expect(resultado.usuario.email).toBe('ana@sev.gob.mx');
    expect(resultado.usuario).not.toHaveProperty('password_hash');
    const payload = jwt.verify(resultado.token, env.jwt.secret, { issuer: 'sistema-sep-evaluacion' });
    expect(payload.sub).toBe('1');
  });

  test('TC-AUT-02 login sin correo o contrasena lanza DATOS_INCOMPLETOS', async () => {
    const error = await capturarError(authService.login({ email: '', password: '' }));
    expect(error).toBeInstanceOf(AppError);
    expect(error.codigo).toBe('DATOS_INCOMPLETOS');
  });

  test('TC-AUT-03 login con contrasena mayor a 72 lanza PASSWORD_INVALIDA', async () => {
    const error = await capturarError(
      authService.login({ email: 'ana@sev.gob.mx', password: 'x'.repeat(73) })
    );
    expect(error.statusCode).toBe(400);
    expect(error.codigo).toBe('PASSWORD_INVALIDA');
  });

  test('TC-AUT-04 login con correo inexistente lanza CREDENCIALES_INVALIDAS', async () => {
    db.query.mockResolvedValueOnce({ rows: [] });
    const error = await capturarError(
      authService.login({ email: 'nadie@sev.gob.mx', password: PASSWORD })
    );
    expect(error.statusCode).toBe(401);
    expect(error.codigo).toBe('CREDENCIALES_INVALIDAS');
  });

  test('TC-AUT-05 login con contrasena incorrecta lanza CREDENCIALES_INVALIDAS', async () => {
    db.query.mockResolvedValueOnce({ rows: [usuarioFila()] });
    const error = await capturarError(
      authService.login({ email: 'ana@sev.gob.mx', password: 'OtraClave123' })
    );
    expect(error.statusCode).toBe(401);
    expect(error.codigo).toBe('CREDENCIALES_INVALIDAS');
  });

  test('TC-AUT-06 login con cuenta inactiva lanza USUARIO_INACTIVO', async () => {
    db.query.mockResolvedValueOnce({ rows: [usuarioFila({ activo: 0 })] });
    const error = await capturarError(
      authService.login({ email: 'ana@sev.gob.mx', password: PASSWORD })
    );
    expect(error.statusCode).toBe(403);
    expect(error.codigo).toBe('USUARIO_INACTIVO');
  });

  test('TC-AUT-07 perfil devuelve el usuario autenticado', async () => {
    db.query.mockResolvedValueOnce({ rows: [usuarioFila()] });
    const perfil = await authService.perfil(1);
    expect(perfil.nombre_completo).toBe('Ana Torres');
    expect(perfil.debe_cambiar_password).toBe(false);
  });

  test('TC-AUT-08 perfil de usuario inexistente lanza USUARIO_NO_ENCONTRADO', async () => {
    db.query.mockResolvedValueOnce({ rows: [] });
    const error = await capturarError(authService.perfil(999));
    expect(error.statusCode).toBe(404);
    expect(error.codigo).toBe('USUARIO_NO_ENCONTRADO');
  });

  test('TC-AUT-09 cambiarPassword exitoso actualiza el hash', async () => {
    db.query
      .mockResolvedValueOnce({ rows: [{ password_hash: hash }] })
      .mockResolvedValueOnce({ rows: [], affectedRows: 1 });

    const resultado = await authService.cambiarPassword(1, {
      password_actual: PASSWORD,
      password_nueva: 'NuevaClave456'
    });

    expect(resultado.mensaje).toContain('actualizada');
    expect(db.query).toHaveBeenLastCalledWith(expect.stringContaining('UPDATE usuarios'), [
      1,
      expect.any(String)
    ]);
  });

  test('TC-AUT-10 cambiarPassword rechaza contrasena nueva igual a la actual', async () => {
    const error = await capturarError(
      authService.cambiarPassword(1, {
        password_actual: PASSWORD,
        password_nueva: PASSWORD
      })
    );
    expect(error.codigo).toBe('PASSWORD_REPETIDA');
  });

  test('TC-AUT-11 cambiarPassword rechaza contrasena actual incorrecta', async () => {
    db.query.mockResolvedValueOnce({ rows: [{ password_hash: hash }] });
    const error = await capturarError(
      authService.cambiarPassword(1, {
        password_actual: 'Incorrecta123',
        password_nueva: 'NuevaClave456'
      })
    );
    expect(error.statusCode).toBe(400);
    expect(error.codigo).toBe('PASSWORD_INCORRECTA');
  });

  test('TC-AUT-12 cambiarPassword con usuario inexistente lanza USUARIO_NO_ENCONTRADO', async () => {
    db.query.mockResolvedValueOnce({ rows: [] });
    const error = await capturarError(
      authService.cambiarPassword(999, {
        password_actual: PASSWORD,
        password_nueva: 'NuevaClave456'
      })
    );
    expect(error.statusCode).toBe(404);
    expect(error.codigo).toBe('USUARIO_NO_ENCONTRADO');
  });

  test('TC-AUT-13 cambiarPassword con longitud invalida lanza PASSWORD_INVALIDA', async () => {
    const error = await capturarError(
      authService.cambiarPassword(1, { password_actual: 'corta', password_nueva: 'NuevaClave456' })
    );
    expect(error.codigo).toBe('PASSWORD_INVALIDA');
  });

  test('TC-AUT-14 usuarioPublico normaliza campos nulos y banderas', () => {
    const publico = authService.usuarioPublico(usuarioFila({ titulo: null, debe_cambiar_password: 1 }));
    expect(publico.titulo).toBeNull();
    expect(publico.debe_cambiar_password).toBe(true);
    expect(publico.estado).toBeNull();
    expect(publico.rol).toBe('INSTITUCION');
  });
});
