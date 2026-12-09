jest.mock('../../src/config/db', () => ({ query: jest.fn(), transaccion: jest.fn() }));
jest.mock('../../src/services/mailService', () => ({
  correoSolicitudRecuperacionRecibida: jest.fn().mockResolvedValue({ estado: 'SIMULADO' }),
  correoNuevaRecuperacionAdmin: jest.fn().mockResolvedValue([{ estado: 'SIMULADO' }]),
  correoRecuperacionAprobada: jest.fn().mockResolvedValue({ estado: 'ENVIADO' }),
  correoRecuperacionRechazada: jest.fn().mockResolvedValue({ estado: 'ENVIADO' })
}));
jest.mock('../../src/services/bitacoraService', () => ({ registrar: jest.fn() }));

const db = require('../../src/config/db');
const mail = require('../../src/services/mailService');
const recuperacionService = require('../../src/services/recuperacionService');

const capturarError = async (promesa) => {
  try {
    await promesa;
  } catch (error) {
    return error;
  }
  return null;
};

const usuario = (extra = {}) => ({
  id: 7,
  nombre_completo: 'Maria Lopez Hernandez',
  titulo: 'Mtra.',
  email: 'maria@ies.edu.mx',
  numero_empleado: 'EMP-100',
  activo: 1,
  ...extra
});

const solicitudFila = (extra = {}) => ({
  id: 12,
  folio: 'REC-2026-0012',
  usuario_id: 7,
  email: 'maria@ies.edu.mx',
  motivo: 'Olvide mi contrasena y no puedo ingresar al sistema.',
  estado: 'PENDIENTE',
  creado_en: new Date('2026-12-09T10:00:00Z'),
  ...extra
});

const conTransaccion = (cliente) => {
  db.transaccion.mockImplementation(async (fn) => fn(cliente));
};

beforeEach(() => {
  jest.clearAllMocks();
  mail.correoSolicitudRecuperacionRecibida.mockResolvedValue({ estado: 'SIMULADO' });
  mail.correoNuevaRecuperacionAdmin.mockResolvedValue([{ estado: 'SIMULADO' }]);
  mail.correoRecuperacionAprobada.mockResolvedValue({ estado: 'ENVIADO' });
  mail.correoRecuperacionRechazada.mockResolvedValue({ estado: 'ENVIADO' });
});

describe('RecuperacionService - pruebas de caja blanca', () => {
  test('TC-REC-01 solicitar con cuenta valida crea folio pendiente y notifica', async () => {
    db.query
      .mockResolvedValueOnce({ rows: [usuario()] })
      .mockResolvedValueOnce({ rows: [] })
      .mockResolvedValueOnce({ rows: [{ consecutivo: 12 }] })
      .mockResolvedValueOnce({ insertId: 12 })
      .mockResolvedValueOnce({ rows: [solicitudFila()] })
      .mockResolvedValueOnce({ rows: [{ email: 'admin@sev.gob.mx' }] });

    const resultado = await recuperacionService.solicitar({
      email: 'maria@ies.edu.mx',
      motivo: 'Olvide mi contrasena y no puedo ingresar al sistema.'
    });

    expect(resultado.solicitud.folio).toBe('REC-2026-0012');
    expect(resultado.solicitud.estado).toBe('PENDIENTE');
    expect(db.query).toHaveBeenCalledWith(
      expect.stringContaining('INSERT INTO solicitudes_recuperacion'),
      expect.arrayContaining(['REC-2026-0012', 7, 'maria@ies.edu.mx', expect.any(String), 'PENDIENTE', null])
    );
    expect(mail.correoSolicitudRecuperacionRecibida).toHaveBeenCalled();
    expect(mail.correoNuevaRecuperacionAdmin).toHaveBeenCalled();
  });

  test('TC-REC-02 solicitar con correo inexistente responde PENDIENTE sin revelar la cuenta', async () => {
    db.query
      .mockResolvedValueOnce({ rows: [] })
      .mockResolvedValueOnce({ rows: [] })
      .mockResolvedValueOnce({ rows: [{ consecutivo: 13 }] })
      .mockResolvedValueOnce({ insertId: 13 })
      .mockResolvedValueOnce({ rows: [solicitudFila({ usuario_id: null, email: 'nadie@ies.edu.mx', estado: 'PENDIENTE' })] });

    const resultado = await recuperacionService.solicitar({
      email: 'nadie@ies.edu.mx',
      motivo: 'No recuerdo mi contrasena institucional.'
    });

    expect(resultado.solicitud.estado).toBe('PENDIENTE');
    expect(db.query).toHaveBeenCalledWith(
      expect.stringContaining('INSERT INTO solicitudes_recuperacion'),
      expect.arrayContaining(['REC-2026-0013', null, 'nadie@ies.edu.mx', expect.any(String), 'PENDIENTE', null])
    );
    expect(mail.correoSolicitudRecuperacionRecibida).not.toHaveBeenCalled();
    expect(mail.correoNuevaRecuperacionAdmin).not.toHaveBeenCalled();
  });

  test('TC-REC-03 solicitar con una solicitud pendiente lanza RECUPERACION_PENDIENTE sin filtrar el folio', async () => {
    db.query
      .mockResolvedValueOnce({ rows: [usuario()] })
      .mockResolvedValueOnce({ rows: [{ id: 1, folio: 'REC-2026-0001' }] });

    const error = await capturarError(
      recuperacionService.solicitar({
        email: 'maria@ies.edu.mx',
        motivo: 'Olvide mi contrasena y no puedo ingresar al sistema.'
      })
    );

    expect(error.statusCode).toBe(409);
    expect(error.codigo).toBe('RECUPERACION_PENDIENTE');
    expect(error.message).not.toContain('REC-2026-0001');
  });

  test('TC-REC-04 consultarFolio enmascara el correo registrado', async () => {
    db.query.mockResolvedValueOnce({
      rows: [solicitudFila({ email: 'maria@ies.edu.mx', estado: 'APROBADA' })]
    });

    const resultado = await recuperacionService.consultarFolio('rec-2026-0012');

    expect(resultado.email).toBe('ma***@ies.edu.mx');
    expect(resultado.estado).toBe('APROBADA');
  });

  test('TC-REC-05 aprobar genera contrasena temporal y exige cambiarla', async () => {
    const cliente = {
      query: jest
        .fn()
        .mockResolvedValueOnce({ rows: [solicitudFila()] })
        .mockResolvedValueOnce({ rows: [usuario({ rol: 'INSTITUCION' })] })
        .mockResolvedValueOnce({ affectedRows: 1 })
        .mockResolvedValueOnce({ affectedRows: 1 })
        .mockResolvedValueOnce({ rows: [solicitudFila({ estado: 'APROBADA' })] })
        .mockResolvedValueOnce({ affectedRows: 1 })
    };
    conTransaccion(cliente);
    db.query.mockResolvedValue({ affectedRows: 1 });

    const resultado = await recuperacionService.aprobar(12, 1);

    expect(resultado.password_temporal).toBeUndefined();
    expect(mail.correoRecuperacionAprobada).toHaveBeenCalled();
    expect(cliente.query).toHaveBeenCalledWith(
      expect.stringContaining('debe_cambiar_password = TRUE'),
      expect.any(Array)
    );
    expect(db.query).toHaveBeenCalledWith(
      expect.stringContaining('correo_enviado_en = UTC_TIMESTAMP()'),
      [12]
    );
  });

  test('TC-REC-06 si el correo falla al aprobar, devuelve la contrasena temporal', async () => {
    mail.correoRecuperacionAprobada.mockResolvedValue({ estado: 'ERROR', error: 'SMTP caido' });
    const cliente = {
      query: jest
        .fn()
        .mockResolvedValueOnce({ rows: [solicitudFila()] })
        .mockResolvedValueOnce({ rows: [usuario()] })
        .mockResolvedValueOnce({ affectedRows: 1 })
        .mockResolvedValueOnce({ affectedRows: 1 })
        .mockResolvedValueOnce({ rows: [solicitudFila({ estado: 'APROBADA' })] })
        .mockResolvedValueOnce({ affectedRows: 1 })
    };
    conTransaccion(cliente);

    const resultado = await recuperacionService.aprobar(12, 1);

    expect(resultado.password_temporal).toEqual(expect.any(String));
    expect(resultado.mensaje).toContain('no fue posible enviar el correo');
    expect(db.query).not.toHaveBeenCalled();
  });

  test('TC-REC-07 rechazar exige un motivo y notifica al usuario', async () => {
    const cliente = {
      query: jest
        .fn()
        .mockResolvedValueOnce({ rows: [solicitudFila()] })
        .mockResolvedValueOnce({ affectedRows: 1 })
        .mockResolvedValueOnce({ rows: [solicitudFila({ estado: 'RECHAZADA' })] })
        .mockResolvedValueOnce({ affectedRows: 1 })
    };
    conTransaccion(cliente);
    db.query.mockResolvedValueOnce({ rows: [usuario()] });

    const resultado = await recuperacionService.rechazar(
      12,
      'No fue posible validar la identidad del solicitante.',
      1
    );

    expect(resultado.solicitud.estado).toBe('RECHAZADA');
    expect(mail.correoRecuperacionRechazada).toHaveBeenCalledWith(
      expect.objectContaining({ folio: 'REC-2026-0012' })
    );
  });

  test('TC-REC-08 rechazar con motivo corto lanza VALIDACION', async () => {
    const error = await capturarError(recuperacionService.rechazar(12, 'corto', 1));
    expect(error.codigo).toBe('VALIDACION');
    expect(db.transaccion).not.toHaveBeenCalled();
  });
});
