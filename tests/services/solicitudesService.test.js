jest.mock('../../src/config/db', () => ({ query: jest.fn(), transaccion: jest.fn() }));
jest.mock('../../src/services/mailService', () => ({
  correoSolicitudRecibida: jest.fn().mockResolvedValue({ estado: 'SIMULADO' }),
  correoNuevaSolicitudAdmin: jest.fn().mockResolvedValue([{ estado: 'SIMULADO' }]),
  correoAccesoAprobado: jest.fn().mockResolvedValue({ estado: 'ENVIADO' }),
  correoSolicitudRechazada: jest.fn().mockResolvedValue({ estado: 'ENVIADO' })
}));
jest.mock('../../src/services/bitacoraService', () => ({ registrar: jest.fn() }));
jest.mock('../../src/services/documentosService', () => ({
  subir: jest.fn(),
  eliminar: jest.fn(),
  abrir: jest.fn()
}));

const db = require('../../src/config/db');
const mail = require('../../src/services/mailService');
const documentos = require('../../src/services/documentosService');
const solicitudesService = require('../../src/services/solicitudesService');
const { AppError } = require('../../src/utils/AppError');

const archivo = () => ({
  buffer: Buffer.from('%PDF-1.4 prueba'),
  mimetype: 'application/pdf',
  originalname: 'validacion.pdf'
});

const datosValidos = () => ({
  nombre_completo: 'Maria Lopez Hernandez',
  titulo: 'Mtra.',
  cargo: 'Directora de Planeacion',
  numero_empleado: 'EMP-100',
  email: 'maria@ies.edu.mx',
  telefono: '+52 228 123 4567',
  subsistema_id: 2,
  institucion_id: 5
});

const institucionFila = (extra = {}) => ({
  id: 5,
  institucion_nombre: 'Instituto Tecnologico de Xalapa',
  subsistema_id: 2,
  subsistema_nombre: 'TECNM',
  subsistema_activo: 1,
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

const conTransaccion = (cliente) => {
  db.transaccion.mockImplementation(async (fn) => fn(cliente));
};

beforeEach(() => {
  documentos.subir.mockResolvedValue({ clave: 'solicitudes/2026/SOL-2026-0008-abc.pdf', tamano: 12 });
  documentos.abrir.mockResolvedValue({ flujo: 'stream', nombre: 'validacion.pdf', mime: 'application/pdf' });
});

describe('SolicitudesService - pruebas de caja blanca', () => {
  test('TC-SOL-01 registrar crea la solicitud con folio y documento', async () => {
    db.query
      .mockResolvedValueOnce({ rows: [institucionFila()] })
      .mockResolvedValueOnce({ rows: [] })
      .mockResolvedValueOnce({ rows: [] })
      .mockResolvedValueOnce({ rows: [{ consecutivo: 8 }] })
      .mockResolvedValueOnce({ insertId: 50 })
      .mockResolvedValueOnce({ rows: [{ id: 50, folio: 'SOL-2026-0008', email: 'maria@ies.edu.mx' }] })
      .mockResolvedValueOnce({ rows: [{ email: 'admin@sev.gob.mx' }] });

    const resultado = await solicitudesService.registrar(datosValidos(), archivo());

    const anio = new Date().getFullYear();
    expect(documentos.subir).toHaveBeenCalledWith(
      expect.objectContaining({ folio: `SOL-${anio}-0008`, nombreOriginal: 'validacion.pdf' })
    );
    expect(resultado.solicitud.id).toBe(50);
    expect(resultado.mensaje).toContain('Solicitud registrada');
    expect(mail.correoSolicitudRecibida).toHaveBeenCalled();
    expect(mail.correoNuevaSolicitudAdmin).toHaveBeenCalled();
  });

  test('TC-SOL-02 registrar sin documento lanza DOCUMENTO_REQUERIDO', async () => {
    const error = await capturarError(solicitudesService.registrar(datosValidos(), null));
    expect(error.statusCode).toBe(400);
    expect(error.codigo).toBe('DOCUMENTO_REQUERIDO');
    expect(db.query).not.toHaveBeenCalled();
  });

  test('TC-SOL-03 registrar con nombre demasiado corto lanza VALIDACION', async () => {
    const error = await capturarError(
      solicitudesService.registrar({ ...datosValidos(), nombre_completo: 'Ana' }, archivo())
    );
    expect(error.codigo).toBe('VALIDACION');
  });

  test('TC-SOL-04 registrar con institucion inexistente lanza INSTITUCION_INVALIDA', async () => {
    db.query.mockResolvedValueOnce({ rows: [] });
    const error = await capturarError(solicitudesService.registrar(datosValidos(), archivo()));
    expect(error.statusCode).toBe(400);
    expect(error.codigo).toBe('INSTITUCION_INVALIDA');
  });

  test('TC-SOL-05 registrar con subsistema inactivo lanza SUBSISTEMA_INACTIVO', async () => {
    db.query.mockResolvedValueOnce({ rows: [institucionFila({ subsistema_activo: 0 })] });
    const error = await capturarError(solicitudesService.registrar(datosValidos(), archivo()));
    expect(error.codigo).toBe('SUBSISTEMA_INACTIVO');
  });

  test('TC-SOL-06 registrar con institucion de otro subsistema lanza INCONSISTENCIA', async () => {
    db.query.mockResolvedValueOnce({ rows: [institucionFila({ subsistema_id: 3 })] });
    const error = await capturarError(solicitudesService.registrar(datosValidos(), archivo()));
    expect(error.codigo).toBe('INCONSISTENCIA');
  });

  test('TC-SOL-07 registrar con correo ya registrado lanza USUARIO_EXISTENTE', async () => {
    db.query
      .mockResolvedValueOnce({ rows: [institucionFila()] })
      .mockResolvedValueOnce({ rows: [{ id: 9 }] });
    const error = await capturarError(solicitudesService.registrar(datosValidos(), archivo()));
    expect(error.statusCode).toBe(409);
    expect(error.codigo).toBe('USUARIO_EXISTENTE');
  });

  test('TC-SOL-08 registrar con solicitud pendiente lanza SOLICITUD_PENDIENTE', async () => {
    db.query
      .mockResolvedValueOnce({ rows: [institucionFila()] })
      .mockResolvedValueOnce({ rows: [] })
      .mockResolvedValueOnce({ rows: [{ id: 7, folio: 'SOL-2026-0007' }] });
    const error = await capturarError(solicitudesService.registrar(datosValidos(), archivo()));
    expect(error.statusCode).toBe(409);
    expect(error.codigo).toBe('SOLICITUD_PENDIENTE');
  });

  test('TC-SOL-09 registrar revierte el documento si falla el guardado', async () => {
    db.query
      .mockResolvedValueOnce({ rows: [institucionFila()] })
      .mockResolvedValueOnce({ rows: [] })
      .mockResolvedValueOnce({ rows: [] })
      .mockResolvedValueOnce({ rows: [{ consecutivo: 8 }] });
    documentos.subir.mockRejectedValueOnce(
      new AppError(503, 'Sin almacenamiento', 'ALMACENAMIENTO_NO_DISPONIBLE')
    );

    const error = await capturarError(solicitudesService.registrar(datosValidos(), archivo()));
    expect(error.codigo).toBe('ALMACENAMIENTO_NO_DISPONIBLE');
    expect(documentos.eliminar).not.toHaveBeenCalled();
  });

  test('TC-SOL-10 consultarFolio devuelve el estado por folio', async () => {
    db.query.mockResolvedValueOnce({ rows: [{ folio: 'SOL-2026-0008', estado: 'PENDIENTE' }] });
    await expect(solicitudesService.consultarFolio('SOL-2026-0008')).resolves.toEqual({
      folio: 'SOL-2026-0008',
      estado: 'PENDIENTE'
    });
  });

  test('TC-SOL-11 consultarFolio inexistente lanza FOLIO_NO_ENCONTRADO', async () => {
    db.query.mockResolvedValueOnce({ rows: [] });
    const error = await capturarError(solicitudesService.consultarFolio('SOL-2026-9999'));
    expect(error.statusCode).toBe(404);
    expect(error.codigo).toBe('FOLIO_NO_ENCONTRADO');
  });

  test('TC-SOL-12 consultarFolio con folio invalido lanza VALIDACION', async () => {
    const error = await capturarError(solicitudesService.consultarFolio('ab'));
    expect(error.codigo).toBe('VALIDACION');
  });

  test('TC-SOL-13 listar aplica filtros y devuelve resumen', async () => {
    db.query
      .mockResolvedValueOnce({ rows: [{ id: 1 }] })
      .mockResolvedValueOnce({ rows: [{ total: 1, pendientes: 1 }] });

    const resultado = await solicitudesService.listar({ estado: 'PENDIENTE', busqueda: 'Maria' });

    expect(resultado.solicitudes).toHaveLength(1);
    expect(resultado.resumen.pendientes).toBe(1);
    expect(db.query).toHaveBeenNthCalledWith(
      1,
      expect.stringContaining('WHERE sa.estado = ?'),
      ['PENDIENTE', '%Maria%', '%Maria%', '%Maria%', '%Maria%']
    );
  });

  test('TC-SOL-14 listar con estado invalido lanza FILTRO_INVALIDO', async () => {
    const error = await capturarError(solicitudesService.listar({ estado: 'ARCHIVADA' }));
    expect(error.codigo).toBe('FILTRO_INVALIDO');
  });

  test('TC-SOL-15 obtenerPorId devuelve la solicitud', async () => {
    db.query.mockResolvedValueOnce({ rows: [{ id: 1, folio: 'SOL-2026-0001' }] });
    await expect(solicitudesService.obtenerPorId(1)).resolves.toEqual({
      id: 1,
      folio: 'SOL-2026-0001'
    });
  });

  test('TC-SOL-16 obtenerPorId inexistente lanza SOLICITUD_NO_ENCONTRADA', async () => {
    db.query.mockResolvedValueOnce({ rows: [] });
    const error = await capturarError(solicitudesService.obtenerPorId(1));
    expect(error.codigo).toBe('SOLICITUD_NO_ENCONTRADA');
  });

  test('TC-SOL-17 abrirDocumento delega en el servicio de almacenamiento', async () => {
    const resultado = await solicitudesService.abrirDocumento({
      documento_archivo: 'solicitudes/2026/a.pdf',
      documento_nombre: 'a.pdf',
      documento_mime: 'application/pdf'
    });
    expect(documentos.abrir).toHaveBeenCalledWith({
      clave: 'solicitudes/2026/a.pdf',
      nombre: 'a.pdf',
      mime: 'application/pdf'
    });
    expect(resultado.flujo).toBe('stream');
  });

  test('TC-SOL-18 abrirDocumento sin clave lanza DOCUMENTO_NO_ENCONTRADO', async () => {
    const error = await capturarError(solicitudesService.abrirDocumento({}));
    expect(error.statusCode).toBe(404);
    expect(error.codigo).toBe('DOCUMENTO_NO_ENCONTRADO');
  });

  test('TC-SOL-19 aprobar crea el usuario y no expone la contrasena si el correo se envia', async () => {
    const query = jest
      .fn()
      .mockResolvedValueOnce({ rows: [{ id: 1, estado: 'PENDIENTE', folio: 'SOL-2026-0001', email: 'maria@ies.edu.mx', nombre_completo: 'Maria', titulo: 'Mtra.', cargo: 'Directora', numero_empleado: '1', telefono: '228', subsistema_id: 2, institucion_id: 5 }] })
      .mockResolvedValueOnce({ rows: [] })
      .mockResolvedValueOnce({ insertId: 60 })
      .mockResolvedValueOnce({ affectedRows: 1 })
      .mockResolvedValueOnce({ rows: [{ id: 1, estado: 'APROBADA' }] })
      .mockResolvedValueOnce({ rows: [{ institucion_nombre: 'ITX', subsistema_nombre: 'TECNM' }] })
      .mockResolvedValueOnce({ affectedRows: 1 });
    conTransaccion({ query });
    db.query.mockResolvedValueOnce({ affectedRows: 1 });

    const resultado = await solicitudesService.aprobar(1, 9);

    expect(resultado.usuario.id).toBe(60);
    expect(resultado.password_temporal).toBeUndefined();
    expect(resultado.mensaje).toContain('credenciales');
  });

  test('TC-SOL-20 aprobar solicitud inexistente lanza SOLICITUD_NO_ENCONTRADA', async () => {
    conTransaccion({ query: jest.fn().mockResolvedValueOnce({ rows: [] }) });
    const error = await capturarError(solicitudesService.aprobar(99, 9));
    expect(error.statusCode).toBe(404);
    expect(error.codigo).toBe('SOLICITUD_NO_ENCONTRADA');
  });

  test('TC-SOL-21 aprobar solicitud ya revisada lanza SOLICITUD_YA_REVISADA', async () => {
    conTransaccion({ query: jest.fn().mockResolvedValueOnce({ rows: [{ id: 1, estado: 'APROBADA' }] }) });
    const error = await capturarError(solicitudesService.aprobar(1, 9));
    expect(error.statusCode).toBe(409);
    expect(error.codigo).toBe('SOLICITUD_YA_REVISADA');
  });

  test('TC-SOL-22 aprobar con correo ya registrado lanza USUARIO_EXISTENTE', async () => {
    const query = jest
      .fn()
      .mockResolvedValueOnce({ rows: [{ id: 1, estado: 'PENDIENTE', email: 'maria@ies.edu.mx' }] })
      .mockResolvedValueOnce({ rows: [{ id: 3 }] });
    conTransaccion({ query });
    const error = await capturarError(solicitudesService.aprobar(1, 9));
    expect(error.codigo).toBe('USUARIO_EXISTENTE');
  });

  test('TC-SOL-23 aprobar con error de correo devuelve la contrasena temporal', async () => {
    const query = jest
      .fn()
      .mockResolvedValueOnce({ rows: [{ id: 1, estado: 'PENDIENTE', folio: 'SOL-2026-0001', email: 'maria@ies.edu.mx', nombre_completo: 'Maria', titulo: 'Mtra.', cargo: 'Directora', numero_empleado: '1', telefono: '228', subsistema_id: 2, institucion_id: 5 }] })
      .mockResolvedValueOnce({ rows: [] })
      .mockResolvedValueOnce({ insertId: 60 })
      .mockResolvedValueOnce({ affectedRows: 1 })
      .mockResolvedValueOnce({ rows: [{ id: 1, estado: 'APROBADA' }] })
      .mockResolvedValueOnce({ rows: [] })
      .mockResolvedValueOnce({ affectedRows: 1 });
    conTransaccion({ query });
    mail.correoAccesoAprobado.mockResolvedValueOnce({ estado: 'ERROR', error: 'SMTP caido' });

    const resultado = await solicitudesService.aprobar(1, 9);
    expect(resultado.password_temporal).toBeTruthy();
    expect(resultado.mensaje).toContain('no fue posible enviar');
  });

  test('TC-SOL-24 rechazar registra motivo y notifica', async () => {
    const query = jest
      .fn()
      .mockResolvedValueOnce({ rows: [{ id: 1, estado: 'PENDIENTE', folio: 'SOL-2026-0001', email: 'maria@ies.edu.mx', nombre_completo: 'Maria', titulo: 'Mtra.', institucion_id: 5 }] })
      .mockResolvedValueOnce({ affectedRows: 1 })
      .mockResolvedValueOnce({ rows: [{ id: 1, estado: 'RECHAZADA' }] })
      .mockResolvedValueOnce({ rows: [{ institucion_nombre: 'ITX' }] })
      .mockResolvedValueOnce({ affectedRows: 1 });
    conTransaccion({ query });

    const resultado = await solicitudesService.rechazar(1, 'Documento ilegible o vencido', 9);

    expect(resultado.solicitud.estado).toBe('RECHAZADA');
    expect(mail.correoSolicitudRechazada).toHaveBeenCalledWith(
      expect.objectContaining({ motivo: 'Documento ilegible o vencido' })
    );
  });

  test('TC-SOL-25 rechazar con motivo corto lanza VALIDACION', async () => {
    const error = await capturarError(solicitudesService.rechazar(1, 'corto', 9));
    expect(error.codigo).toBe('VALIDACION');
  });

  test('TC-SOL-26 rechazar solicitud inexistente lanza SOLICITUD_NO_ENCONTRADA', async () => {
    conTransaccion({ query: jest.fn().mockResolvedValueOnce({ rows: [] }) });
    const error = await capturarError(solicitudesService.rechazar(99, 'Documento ilegible o vencido', 9));
    expect(error.codigo).toBe('SOLICITUD_NO_ENCONTRADA');
  });

  test('TC-SOL-27 rechazar solicitud ya revisada lanza SOLICITUD_YA_REVISADA', async () => {
    conTransaccion({ query: jest.fn().mockResolvedValueOnce({ rows: [{ id: 1, estado: 'RECHAZADA' }] }) });
    const error = await capturarError(solicitudesService.rechazar(1, 'Documento ilegible o vencido', 9));
    expect(error.codigo).toBe('SOLICITUD_YA_REVISADA');
  });

  test('TC-SOL-28 catalogosParaAdmin devuelve subsistemas e instituciones', async () => {
    db.query
      .mockResolvedValueOnce({ rows: [{ id: 1 }] })
      .mockResolvedValueOnce({ rows: [{ id: 5 }] });

    await expect(solicitudesService.catalogosParaAdmin()).resolves.toEqual({
      subsistemas: [{ id: 1 }],
      instituciones: [{ id: 5 }]
    });
  });
});
