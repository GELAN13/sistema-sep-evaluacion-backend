jest.mock('../../src/config/db', () => ({ query: jest.fn(), transaccion: jest.fn() }));
jest.mock('../../src/services/mailService', () => ({
  correoRestablecimiento: jest.fn().mockResolvedValue({ estado: 'ENVIADO' }),
  correoReaperturaAutorizada: jest.fn().mockResolvedValue({ estado: 'ENVIADO' })
}));
jest.mock('../../src/services/bitacoraService', () => ({ registrar: jest.fn() }));

const db = require('../../src/config/db');
const mail = require('../../src/services/mailService');
const bitacora = require('../../src/services/bitacoraService');
const adminService = require('../../src/services/adminService');
const { AppError } = require('../../src/utils/AppError');

const capturarError = async (promesa) => {
  try {
    await promesa;
  } catch (error) {
    return error;
  }
  return null;
};

const datosUsuario = (extra = {}) => ({
  nombre_completo: 'Carlos Mendez Rios',
  titulo: 'Lic.',
  cargo: 'Analista',
  email: 'carlos@sev.gob.mx',
  rol: 'CONSULTA',
  ...extra
});

describe('AdminService - pruebas de caja blanca', () => {
  test('TC-ADM-01 listarUsuarios devuelve usuarios y resumen', async () => {
    db.query
      .mockResolvedValueOnce({ rows: [{ id: 1 }] })
      .mockResolvedValueOnce({ rows: [{ total: 1 }] });

    const resultado = await adminService.listarUsuarios({ rol: 'CONSULTA' });
    expect(resultado.usuarios).toHaveLength(1);
    expect(resultado.resumen.total).toBe(1);
    expect(db.query).toHaveBeenNthCalledWith(
      1,
      expect.stringContaining('WHERE u.rol = ?'),
      ['CONSULTA']
    );
  });

  test('TC-ADM-02 listarUsuarios con rol invalido lanza FILTRO_INVALIDO', async () => {
    const error = await capturarError(adminService.listarUsuarios({ rol: 'SUPERADMIN' }));
    expect(error.codigo).toBe('FILTRO_INVALIDO');
  });

  test('TC-ADM-03 crearUsuario exitoso genera contrasena temporal y bitacora', async () => {
    db.query
      .mockResolvedValueOnce({ rows: [] })
      .mockResolvedValueOnce({ insertId: 70 })
      .mockResolvedValueOnce({ rows: [{ id: 70, nombre_completo: 'Carlos Mendez Rios', email: 'carlos@sev.gob.mx', rol: 'CONSULTA', activo: 1 }] });

    const resultado = await adminService.crearUsuario(datosUsuario(), 1);

    expect(resultado.usuario.id).toBe(70);
    expect(resultado.password_temporal).toBeUndefined();
    expect(db.query).toHaveBeenNthCalledWith(
      2,
      expect.stringContaining('INSERT INTO usuarios'),
      ['Carlos Mendez Rios', 'Lic.', 'Analista', null, null, 'carlos@sev.gob.mx', expect.any(String), 'CONSULTA', null, null]
    );
    expect(bitacora.registrar).toHaveBeenCalledWith(
      expect.objectContaining({ accion: 'USUARIO_CREADO' })
    );
  });

  test('TC-ADM-04 crearUsuario con rol invalido lanza ROL_INVALIDO', async () => {
    const error = await capturarError(adminService.crearUsuario(datosUsuario({ rol: 'OTRO' }), 1));
    expect(error.statusCode).toBe(400);
    expect(error.codigo).toBe('ROL_INVALIDO');
  });

  test('TC-ADM-05 crearUsuario SUBSISTEMA sin subsistema lanza SUBSISTEMA_REQUERIDO', async () => {
    const error = await capturarError(adminService.crearUsuario(datosUsuario({ rol: 'SUBSISTEMA' }), 1));
    expect(error.codigo).toBe('SUBSISTEMA_REQUERIDO');
  });

  test('TC-ADM-06 crearUsuario INSTITUCION sin institucion lanza INSTITUCION_REQUERIDA', async () => {
    const error = await capturarError(adminService.crearUsuario(datosUsuario({ rol: 'INSTITUCION' }), 1));
    expect(error.codigo).toBe('INSTITUCION_REQUERIDA');
  });

  test('TC-ADM-07 crearUsuario INSTITUCION inexistente lanza INSTITUCION_INVALIDA', async () => {
    db.query.mockResolvedValueOnce({ rows: [] });
    const error = await capturarError(
      adminService.crearUsuario(datosUsuario({ rol: 'INSTITUCION', institucion_id: 99 }), 1)
    );
    expect(error.codigo).toBe('INSTITUCION_INVALIDA');
  });

  test('TC-ADM-08 crearUsuario INSTITUCION toma el subsistema de la institucion', async () => {
    db.query
      .mockResolvedValueOnce({ rows: [{ subsistema_id: 2 }] })
      .mockResolvedValueOnce({ rows: [] })
      .mockResolvedValueOnce({ insertId: 71 })
      .mockResolvedValueOnce({ rows: [{ id: 71, email: 'carlos@sev.gob.mx' }] });

    await adminService.crearUsuario(
      datosUsuario({ rol: 'INSTITUCION', institucion_id: 5 }),
      1
    );

    expect(db.query).toHaveBeenNthCalledWith(
      3,
      expect.stringContaining('INSERT INTO usuarios'),
      expect.arrayContaining([2, 5])
    );
  });

  test('TC-ADM-09 crearUsuario con correo duplicado lanza EMAIL_DUPLICADO', async () => {
    db.query.mockResolvedValueOnce({ rows: [{ id: 1 }] });
    const error = await capturarError(adminService.crearUsuario(datosUsuario(), 1));
    expect(error.statusCode).toBe(409);
    expect(error.codigo).toBe('EMAIL_DUPLICADO');
  });

  test('TC-ADM-10 crearUsuario con correo invalido lanza EMAIL_INVALIDO', async () => {
    const error = await capturarError(
      adminService.crearUsuario(datosUsuario({ email: 'sin-arroba' }), 1)
    );
    expect(error.codigo).toBe('EMAIL_INVALIDO');
  });

  test('TC-ADM-11 crearUsuario con fallo de correo devuelve contrasena temporal', async () => {
    db.query
      .mockResolvedValueOnce({ rows: [] })
      .mockResolvedValueOnce({ insertId: 72 })
      .mockResolvedValueOnce({ rows: [{ id: 72, email: 'carlos@sev.gob.mx' }] });
    mail.correoRestablecimiento.mockResolvedValueOnce({ estado: 'ERROR' });

    const resultado = await adminService.crearUsuario(datosUsuario(), 1);
    expect(resultado.password_temporal).toBeTruthy();
  });

  test('TC-ADM-12 cambiarEstado desactiva un usuario', async () => {
    db.query
      .mockResolvedValueOnce({ rows: [{ id: 2, rol: 'INSTITUCION', email: 'u@sev.gob.mx' }] })
      .mockResolvedValueOnce({ affectedRows: 1 })
      .mockResolvedValueOnce({ rows: [{ id: 2, activo: 0 }] });

    const resultado = await adminService.cambiarEstado(2, false, 1);
    expect(resultado.usuario.activo).toBe(0);
    expect(bitacora.registrar).toHaveBeenCalledWith(
      expect.objectContaining({ accion: 'USUARIO_DESACTIVADO' })
    );
  });

  test('TC-ADM-13 cambiarEstado sin valor activo lanza VALIDACION', async () => {
    const error = await capturarError(adminService.cambiarEstado(2, undefined, 1));
    expect(error.codigo).toBe('VALIDACION');
  });

  test('TC-ADM-14 cambiarEstado no permite desactivar la propia cuenta', async () => {
    const error = await capturarError(adminService.cambiarEstado(1, false, 1));
    expect(error.statusCode).toBe(400);
    expect(error.codigo).toBe('OPERACION_NO_PERMITIDA');
  });

  test('TC-ADM-15 cambiarEstado de usuario inexistente lanza USUARIO_NO_ENCONTRADO', async () => {
    db.query.mockResolvedValueOnce({ rows: [] });
    const error = await capturarError(adminService.cambiarEstado(99, false, 1));
    expect(error.statusCode).toBe(404);
    expect(error.codigo).toBe('USUARIO_NO_ENCONTRADO');
  });

  test('TC-ADM-16 cambiarEstado protege al ultimo administrador principal', async () => {
    db.query
      .mockResolvedValueOnce({ rows: [{ id: 2, rol: 'ROL_PRINCIPAL' }] })
      .mockResolvedValueOnce({ rows: [{ total: 1 }] });
    const error = await capturarError(adminService.cambiarEstado(2, false, 1));
    expect(error.codigo).toBe('ULTIMO_ADMIN');
  });

  test('TC-ADM-17 restablecerPassword genera hash y envia correo', async () => {
    db.query
      .mockResolvedValueOnce({ rows: [{ id: 2, nombre_completo: 'Usuario', email: 'u@sev.gob.mx' }] })
      .mockResolvedValueOnce({ affectedRows: 1 });

    const resultado = await adminService.restablecerPassword(2, 1);

    expect(resultado.mensaje).toContain('enviada');
    expect(db.query).toHaveBeenNthCalledWith(
      2,
      expect.stringContaining('UPDATE usuarios'),
      [expect.any(String), 2]
    );
    expect(bitacora.registrar).toHaveBeenCalledWith(
      expect.objectContaining({ accion: 'PASSWORD_RESTABLECIDO' })
    );
  });

  test('TC-ADM-18 restablecerPassword de usuario inexistente lanza USUARIO_NO_ENCONTRADO', async () => {
    db.query.mockResolvedValueOnce({ rows: [] });
    const error = await capturarError(adminService.restablecerPassword(99, 1));
    expect(error.codigo).toBe('USUARIO_NO_ENCONTRADO');
  });

  test('TC-ADM-19 bitacora filtra por accion', async () => {
    db.query.mockResolvedValueOnce({
      rows: [{ accion: 'USUARIO_CREADO' }, { accion: 'PERIODO_CREADO' }]
    });
    const resultado = await adminService.bitacora({ accion: 'USUARIO_CREADO' });
    expect(resultado.eventos).toHaveLength(1);
    expect(resultado.eventos[0].accion).toBe('USUARIO_CREADO');
  });

  test('TC-ADM-20 listarReaperturas devuelve pendientes', async () => {
    db.query.mockResolvedValueOnce({ rows: [{ cuestionario_id: 9 }] });
    await expect(adminService.listarReaperturas()).resolves.toEqual({
      reaperturas: [{ cuestionario_id: 9 }]
    });
  });

  test('TC-ADM-21 autorizarReapertura actualiza el cuestionario y notifica', async () => {
    const query = jest
      .fn()
      .mockResolvedValueOnce({ affectedRows: 1 })
      .mockResolvedValueOnce({ rows: [{ id: 9, institucion_nombre: 'ITX', periodo_nombre: '2025-2', email: 'u@sev.gob.mx', nombre_completo: 'Usuario' }] })
      .mockResolvedValueOnce({ affectedRows: 1 });
    db.transaccion.mockImplementation(async (fn) => fn({ query }));

    const resultado = await adminService.autorizarReapertura(9, 1);

    expect(resultado.mensaje).toContain('Reapertura autorizada');
    expect(mail.correoReaperturaAutorizada).toHaveBeenCalled();
  });

  test('TC-ADM-22 autorizarReapertura sin solicitud lanza REAPERTURA_NO_PENDIENTE', async () => {
    const query = jest.fn().mockResolvedValueOnce({ affectedRows: 0 });
    db.transaccion.mockImplementation(async (fn) => fn({ query }));
    const error = await capturarError(adminService.autorizarReapertura(9, 1));
    expect(error.statusCode).toBe(404);
    expect(error.codigo).toBe('REAPERTURA_NO_PENDIENTE');
  });

  test('TC-ADM-23 rechazarReapertura limpia la solicitud', async () => {
    db.query.mockResolvedValueOnce({ affectedRows: 1 });
    const resultado = await adminService.rechazarReapertura(9, 1);
    expect(resultado.mensaje).toContain('rechazada');
  });

  test('TC-ADM-24 rechazarReapertura sin solicitud lanza REAPERTURA_NO_PENDIENTE', async () => {
    db.query.mockResolvedValueOnce({ affectedRows: 0 });
    const error = await capturarError(adminService.rechazarReapertura(9, 1));
    expect(error.codigo).toBe('REAPERTURA_NO_PENDIENTE');
  });
});
