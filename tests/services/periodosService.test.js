jest.mock('../../src/config/db', () => ({ query: jest.fn(), transaccion: jest.fn() }));
jest.mock('../../src/services/bitacoraService', () => ({ registrar: jest.fn() }));

const db = require('../../src/config/db');
const bitacora = require('../../src/services/bitacoraService');
const periodosService = require('../../src/services/periodosService');
const { AppError } = require('../../src/utils/AppError');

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

describe('PeriodosService - pruebas de caja blanca', () => {
  test('TC-PER-01 listar devuelve los periodos', async () => {
    db.query.mockResolvedValueOnce({ rows: [{ id: 1, nombre: '2026-1' }] });
    await expect(periodosService.listar()).resolves.toEqual({
      periodos: [{ id: 1, nombre: '2026-1' }]
    });
  });

  test('TC-PER-02 crear registra un periodo y su bitacora', async () => {
    db.query
      .mockResolvedValueOnce({ insertId: 10, affectedRows: 1 })
      .mockResolvedValueOnce({ rows: [{ id: 10, nombre: '2026-1', estado: 'PLANEADO' }] });

    const resultado = await periodosService.crear(
      { anio: 2026, numero: 1, nombre: '2026-1' },
      1
    );

    expect(resultado.periodo.id).toBe(10);
    expect(db.query).toHaveBeenNthCalledWith(
      1,
      expect.stringContaining('INSERT INTO periodos'),
      [2026, 1, '2026-1', 1]
    );
    expect(bitacora.registrar).toHaveBeenCalledWith(
      expect.objectContaining({ accion: 'PERIODO_CREADO', entidad: 'periodos', entidadId: 10 })
    );
  });

  test('TC-PER-03 crear genera nombre automatico cuando no se envia', async () => {
    db.query
      .mockResolvedValueOnce({ insertId: 11 })
      .mockResolvedValueOnce({ rows: [{ id: 11 }] });

    await periodosService.crear({ anio: 2026, numero: 3 }, 1);

    expect(db.query).toHaveBeenNthCalledWith(
      1,
      expect.any(String),
      [2026, 3, '2026-3', 1]
    );
  });

  test('TC-PER-04 crear con anio fuera de rango lanza VALIDACION', async () => {
    const error = await capturarError(periodosService.crear({ anio: 1999, numero: 1 }, 1));
    expect(error).toBeInstanceOf(AppError);
    expect(error.codigo).toBe('VALIDACION');
    expect(db.query).not.toHaveBeenCalled();
  });

  test('TC-PER-05 crear con nombre demasiado corto lanza VALIDACION', async () => {
    const error = await capturarError(
      periodosService.crear({ anio: 2026, numero: 1, nombre: 'ab' }, 1)
    );
    expect(error.codigo).toBe('VALIDACION');
  });

  test('TC-PER-06 cambiarEstado rechaza estados no permitidos', async () => {
    const error = await capturarError(periodosService.cambiarEstado(1, 'PAUSADO', 1));
    expect(error.statusCode).toBe(400);
    expect(error.codigo).toBe('ESTADO_INVALIDO');
  });

  test('TC-PER-07 cambiarEstado lanza PERIODO_NO_ENCONTRADO', async () => {
    conTransaccion({ query: jest.fn().mockResolvedValueOnce({ rows: [] }) });
    const error = await capturarError(periodosService.cambiarEstado(99, 'ABIERTO', 1));
    expect(error.statusCode).toBe(404);
    expect(error.codigo).toBe('PERIODO_NO_ENCONTRADO');
  });

  test('TC-PER-08 cambiarEstado a ABIERTO cierra los demas periodos', async () => {
    const query = jest
      .fn()
      .mockResolvedValueOnce({ rows: [{ id: 1, nombre: '2026-1' }] })
      .mockResolvedValueOnce({ affectedRows: 1 })
      .mockResolvedValueOnce({ affectedRows: 1 })
      .mockResolvedValueOnce({ rows: [{ id: 1, estado: 'ABIERTO' }] })
      .mockResolvedValueOnce({ affectedRows: 1 });
    conTransaccion({ query });

    const resultado = await periodosService.cambiarEstado(1, 'ABIERTO', 7);

    expect(query).toHaveBeenNthCalledWith(2, expect.stringContaining('UPDATE periodos'), [1]);
    expect(resultado.periodo.estado).toBe('ABIERTO');
    expect(resultado.mensaje).toContain('abierto');
  });

  test('TC-PER-09 cambiarEstado a CERRADO devuelve el mensaje correspondiente', async () => {
    const query = jest
      .fn()
      .mockResolvedValueOnce({ rows: [{ id: 1, nombre: '2026-1' }] })
      .mockResolvedValueOnce({ affectedRows: 1 })
      .mockResolvedValueOnce({ rows: [{ id: 1, estado: 'CERRADO' }] })
      .mockResolvedValueOnce({ affectedRows: 1 });
    conTransaccion({ query });

    const resultado = await periodosService.cambiarEstado(1, 'CERRADO', 7);
    expect(resultado.mensaje).toContain('cerrado');
  });

  test('TC-PER-10 obtenerAviso devuelve el aviso vigente', async () => {
    db.query.mockResolvedValueOnce({ rows: [{ id: 3, titulo: 'Aviso' }] });
    await expect(periodosService.obtenerAviso()).resolves.toEqual({ aviso: { id: 3, titulo: 'Aviso' } });
  });

  test('TC-PER-11 publicarAviso desactiva anteriores e inserta la nueva version', async () => {
    const query = jest
      .fn()
      .mockResolvedValueOnce({ affectedRows: 2 })
      .mockResolvedValueOnce({ insertId: 20 })
      .mockResolvedValueOnce({ affectedRows: 1 })
      .mockResolvedValueOnce({ rows: [{ id: 20, version: '2.0' }] });
    conTransaccion({ query });

    const resultado = await periodosService.publicarAviso(
      { titulo: 'Aviso de privacidad integral', contenido: 'x'.repeat(60), version: '2.0' },
      1
    );

    expect(resultado.aviso.id).toBe(20);
    expect(query).toHaveBeenNthCalledWith(1, expect.stringContaining('UPDATE avisos_privacidad'));
  });

  test('TC-PER-12 publicarAviso rechaza titulo corto', async () => {
    const error = await capturarError(
      periodosService.publicarAviso({ titulo: 'Corto', contenido: 'x'.repeat(60) }, 1)
    );
    expect(error.codigo).toBe('VALIDACION');
  });

  test('TC-PER-13 publicarAviso rechaza contenido menor a 50 caracteres', async () => {
    const error = await capturarError(
      periodosService.publicarAviso({ titulo: 'Aviso suficiente', contenido: 'corto' }, 1)
    );
    expect(error.codigo).toBe('VALIDACION');
  });

  test('TC-PER-14 listarInstrumento agrupa preguntas por rubro', async () => {
    db.query.mockResolvedValueOnce({
      rows: [
        { rubro_id: 1, rubro_numero: 1, rubro_nombre: 'Gobernanza', rubro_descripcion: 'd', rubro_activo: 1, pregunta_id: 10, numero: 1, texto: 'P1', version: '1.0', pregunta_activa: 1 },
        { rubro_id: 1, rubro_numero: 1, rubro_nombre: 'Gobernanza', rubro_descripcion: 'd', rubro_activo: 1, pregunta_id: 11, numero: 2, texto: 'P2', version: '1.0', pregunta_activa: 1 },
        { rubro_id: 2, rubro_numero: 2, rubro_nombre: 'Academico', rubro_descripcion: 'd', rubro_activo: 1, pregunta_id: null }
      ]
    });

    const { rubros } = await periodosService.listarInstrumento();
    expect(rubros).toHaveLength(2);
    expect(rubros[0].preguntas).toHaveLength(2);
    expect(rubros[1].preguntas).toHaveLength(0);
  });

  test('TC-PER-15 agregarPregunta calcula el consecutivo dentro del rubro', async () => {
    const query = jest
      .fn()
      .mockResolvedValueOnce({ rows: [{ id: 1 }] })
      .mockResolvedValueOnce({ rows: [{ siguiente: 4 }] })
      .mockResolvedValueOnce({ insertId: 30 })
      .mockResolvedValueOnce({ affectedRows: 1 })
      .mockResolvedValueOnce({ rows: [{ id: 30, numero: 4 }] });
    conTransaccion({ query });

    const resultado = await periodosService.agregarPregunta(
      1,
      { texto: 'Pregunta con longitud suficiente' },
      1
    );

    expect(resultado.pregunta.numero).toBe(4);
    expect(query).toHaveBeenNthCalledWith(3, expect.any(String), [
      1,
      4,
      'Pregunta con longitud suficiente',
      'escala',
      null,
      1,
      null,
      '1.0',
      true
    ]);
  });

  test('TC-PER-16 agregarPregunta con rubro inexistente lanza RUBRO_NO_ENCONTRADO', async () => {
    conTransaccion({ query: jest.fn().mockResolvedValueOnce({ rows: [] }) });
    const error = await capturarError(
      periodosService.agregarPregunta(99, { texto: 'Pregunta con longitud suficiente' }, 1)
    );
    expect(error.statusCode).toBe(404);
    expect(error.codigo).toBe('RUBRO_NO_ENCONTRADO');
  });

  test('TC-PER-17 actualizarPregunta actualiza texto y estado', async () => {
    db.query
      .mockResolvedValueOnce({ rows: [{ id: 10 }] })
      .mockResolvedValueOnce({ affectedRows: 1 })
      .mockResolvedValueOnce({ rows: [{ id: 10, texto: 'Nuevo texto', activo: 0 }] });

    const resultado = await periodosService.actualizarPregunta(
      10,
      { texto: 'Nuevo texto con longitud suficiente', activo: false },
      1
    );

    expect(resultado.pregunta.activo).toBe(0);
    expect(db.query).toHaveBeenNthCalledWith(2, expect.any(String), [
      'Nuevo texto con longitud suficiente',
      null,
      null,
      null,
      null,
      false,
      10
    ]);
  });

  test('TC-PER-18 actualizarPregunta inexistente lanza PREGUNTA_NO_ENCONTRADA', async () => {
    db.query.mockResolvedValueOnce({ rows: [] });
    const error = await capturarError(periodosService.actualizarPregunta(99, { activo: true }, 1));
    expect(error.codigo).toBe('PREGUNTA_NO_ENCONTRADA');
  });

  test('TC-PER-19 actualizarRubro actualiza los campos enviados', async () => {
    db.query
      .mockResolvedValueOnce({ rows: [{ id: 1 }] })
      .mockResolvedValueOnce({ affectedRows: 1 })
      .mockResolvedValueOnce({ rows: [{ id: 1, nombre: 'Nuevo rubro' }] });

    const resultado = await periodosService.actualizarRubro(1, { nombre: 'Nuevo rubro', activo: true }, 1);
    expect(resultado.rubro.nombre).toBe('Nuevo rubro');
    expect(bitacora.registrar).toHaveBeenCalledWith(
      expect.objectContaining({ accion: 'RUBRO_ACTUALIZADO' })
    );
  });

  test('TC-PER-20 actualizarRubro inexistente lanza RUBRO_NO_ENCONTRADO', async () => {
    db.query.mockResolvedValueOnce({ rows: [] });
    const error = await capturarError(periodosService.actualizarRubro(99, { activo: true }, 1));
    expect(error.codigo).toBe('RUBRO_NO_ENCONTRADO');
  });
});
