jest.mock('nodemailer', () => ({
  createTransport: jest.fn(),
  createTestAccount: jest.fn(),
  getTestMessageUrl: jest.fn()
}));
jest.mock('../../src/config/db', () => ({ query: jest.fn() }));

const nodemailer = require('nodemailer');
const db = require('../../src/config/db');
const env = require('../../src/config/env');
const mail = require('../../src/services/mailService');

const ultimoRegistro = () => db.query.mock.calls[db.query.mock.calls.length - 1][1];

beforeEach(() => {
  jest.spyOn(console, 'log').mockImplementation(() => {});
  db.query.mockResolvedValue({ affectedRows: 1 });
});

afterEach(() => {
  jest.restoreAllMocks();
});

describe('MailService - pruebas de caja blanca', () => {
  test('TC-MAI-01 enviar en modo consola simula y registra el correo', async () => {
    const resultado = await mail.enviar({
      destinatario: 'usuario@sev.gob.mx',
      asunto: 'Prueba',
      html: '<p>Hola <strong>mundo</strong></p>'
    });

    expect(resultado.estado).toBe('SIMULADO');
    expect(ultimoRegistro()).toEqual([
      'usuario@sev.gob.mx',
      'Prueba',
      'Hola mundo',
      'console',
      'SIMULADO',
      null
    ]);
  });

  test('TC-MAI-02 correoSolicitudRecibida usa el correo del solicitante', async () => {
    const resultado = await mail.correoSolicitudRecibida({
      solicitud: { folio: 'SOL-2026-0001', email: 'maria@ies.edu.mx', titulo: 'Mtra.', nombre_completo: 'Maria' },
      institucion: 'ITX',
      subsistema: 'TECNM'
    });
    expect(resultado.estado).toBe('SIMULADO');
    expect(ultimoRegistro()[0]).toBe('maria@ies.edu.mx');
    expect(ultimoRegistro()[1]).toContain('SOL-2026-0001');
  });

  test('TC-MAI-03 correoAccesoAprobado incluye las credenciales', async () => {
    const resultado = await mail.correoAccesoAprobado({
      usuario: { email: 'maria@ies.edu.mx', titulo: 'Mtra.', nombre_completo: 'Maria' },
      password: 'Temp12345',
      institucion: 'ITX',
      subsistema: 'TECNM'
    });
    expect(resultado.estado).toBe('SIMULADO');
    expect(ultimoRegistro()[2]).toContain('Temp12345');
  });

  test('TC-MAI-04 correoSolicitudRechazada incluye el motivo', async () => {
    const resultado = await mail.correoSolicitudRechazada({
      solicitud: { folio: 'SOL-2026-0001', email: 'maria@ies.edu.mx', titulo: 'Mtra.', nombre_completo: 'Maria' },
      institucion: 'ITX',
      motivo: 'Documento ilegible'
    });
    expect(resultado.estado).toBe('SIMULADO');
    expect(ultimoRegistro()[2]).toContain('Documento ilegible');
  });

  test('TC-MAI-05 correoRestablecimiento envia la nueva contrasena', async () => {
    const resultado = await mail.correoRestablecimiento({
      usuario: { email: 'usuario@sev.gob.mx', nombre_completo: 'Usuario', titulo: null },
      password: 'NuevaTemp1'
    });
    expect(resultado.estado).toBe('SIMULADO');
    expect(ultimoRegistro()[2]).toContain('NuevaTemp1');
  });

  test('TC-MAI-06 correoReaperturaAutorizada notifica periodo e institucion', async () => {
    const resultado = await mail.correoReaperturaAutorizada({
      usuario: { email: 'u@sev.gob.mx', nombre_completo: 'Usuario', titulo: 'Lic.' },
      institucion: 'ITX',
      periodo: '2025-2'
    });
    expect(resultado.estado).toBe('SIMULADO');
    expect(ultimoRegistro()[2]).toContain('2025-2');
  });

  test('TC-MAI-07 correoNuevaSolicitudAdmin envia a todos los administradores', async () => {
    const resultado = await mail.correoNuevaSolicitudAdmin({
      admins: [{ email: 'admin1@sev.gob.mx' }, { email: 'admin2@sev.gob.mx' }],
      solicitud: { folio: 'SOL-2026-0001', titulo: 'Mtra.', nombre_completo: 'Maria', email: 'maria@ies.edu.mx' },
      institucion: 'ITX',
      subsistema: 'TECNM'
    });

    expect(resultado).toHaveLength(2);
    expect(db.query).toHaveBeenCalledTimes(2);
  });

  test('TC-MAI-08 si falla el guardado del registro el envio continua', async () => {
    db.query.mockRejectedValueOnce(new Error('tabla bloqueada'));
    const resultado = await mail.enviar({
      destinatario: 'usuario@sev.gob.mx',
      asunto: 'Prueba',
      html: '<p>Hola</p>'
    });
    expect(resultado.estado).toBe('SIMULADO');
  });

  test('TC-MAI-09 si el proveedor SMTP falla devuelve estado ERROR', async () => {
    env.mail.mode = 'ethereal';
    nodemailer.createTestAccount.mockResolvedValueOnce({
      user: 'cuenta',
      smtp: { host: 'smtp.test', port: 587, secure: false }
    });
    nodemailer.createTransport.mockReturnValueOnce({
      sendMail: jest.fn().mockRejectedValueOnce(new Error('SMTP caido'))
    });

    const resultado = await mail.enviar({
      destinatario: 'usuario@sev.gob.mx',
      asunto: 'Prueba',
      html: '<p>Hola</p>'
    });

    expect(resultado.estado).toBe('ERROR');
    expect(resultado.error).toBe('SMTP caido');
    env.mail.mode = 'console';
  });
});
