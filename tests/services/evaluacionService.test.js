jest.mock('../../src/config/db', () => ({ query: jest.fn(), transaccion: jest.fn() }));
jest.mock('../../src/services/bitacoraService', () => ({ registrar: jest.fn() }));

const db = require('../../src/config/db');
const bitacora = require('../../src/services/bitacoraService');
const evaluacionService = require('../../src/services/evaluacionService');
const { AppError } = require('../../src/utils/AppError');

const usuario = {
  id: 1,
  institucion_id: 5,
  nombre_completo: 'Ana Torres',
  titulo: 'Mtra.',
  cargo: 'Directora'
};

const institucion = { id: 5, nombre: 'ITX', subsistema_id: 2 };
const periodoAbierto = { id: 3, nombre: '2026-1', estado: 'ABIERTO' };
const cuestionarioAbierto = {
  id: 9,
  estado: 'ABIERTO',
  aviso_aceptado_en: '2026-01-01 10:00:00',
  fecha_inicio: '2026-01-01',
  fecha_cierre: null,
  motivo_reapertura: null,
  reapertura_solicitada_en: null,
  veces_reaperturado: 0,
  persona_responsable: 'Mtra. Ana Torres',
  cargo_responsable: 'Directora'
};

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

describe('EvaluacionService - pruebas de caja blanca', () => {
  test('TC-EVA-01 perfilInstitucion sin institucion lanza SIN_INSTITUCION', async () => {
    const error = await capturarError(evaluacionService.perfilInstitucion({ id: 1 }));
    expect(error.statusCode).toBe(403);
    expect(error.codigo).toBe('SIN_INSTITUCION');
  });

  test('TC-EVA-02 perfilInstitucion inexistente lanza INSTITUCION_NO_ENCONTRADA', async () => {
    db.query.mockResolvedValueOnce({ rows: [] });
    const error = await capturarError(evaluacionService.perfilInstitucion(usuario));
    expect(error.statusCode).toBe(404);
    expect(error.codigo).toBe('INSTITUCION_NO_ENCONTRADA');
  });

  test('TC-EVA-03 perfilInstitucion devuelve la institucion activa', async () => {
    db.query.mockResolvedValueOnce({ rows: [institucion] });
    await expect(evaluacionService.perfilInstitucion(usuario)).resolves.toEqual(institucion);
  });

  test('TC-EVA-04 resolverPeriodo por id devuelve el periodo solicitado', async () => {
    db.query.mockResolvedValueOnce({ rows: [periodoAbierto] });
    await expect(evaluacionService.resolverPeriodo(3)).resolves.toEqual(periodoAbierto);
  });

  test('TC-EVA-05 resolverPeriodo por id inexistente lanza PERIODO_NO_ENCONTRADO', async () => {
    db.query.mockResolvedValueOnce({ rows: [] });
    const error = await capturarError(evaluacionService.resolverPeriodo(99));
    expect(error.codigo).toBe('PERIODO_NO_ENCONTRADO');
  });

  test('TC-EVA-06 resolverPeriodo usa el periodo abierto cuando no se envia id', async () => {
    db.query.mockResolvedValueOnce({ rows: [periodoAbierto] });
    await expect(evaluacionService.resolverPeriodo()).resolves.toEqual(periodoAbierto);
  });

  test('TC-EVA-07 resolverPeriodo usa el ultimo periodo si no hay abierto', async () => {
    db.query
      .mockResolvedValueOnce({ rows: [] })
      .mockResolvedValueOnce({ rows: [{ id: 8, estado: 'CERRADO' }] });
    await expect(evaluacionService.resolverPeriodo()).resolves.toEqual({ id: 8, estado: 'CERRADO' });
  });

  test('TC-EVA-08 resolverPeriodo sin periodos lanza SIN_PERIODOS', async () => {
    db.query
      .mockResolvedValueOnce({ rows: [] })
      .mockResolvedValueOnce({ rows: [] });
    const error = await capturarError(evaluacionService.resolverPeriodo());
    expect(error.statusCode).toBe(404);
    expect(error.codigo).toBe('SIN_PERIODOS');
  });

  test('TC-EVA-09 obtenerCuestionario devuelve rubros, respuestas y progreso', async () => {
    db.query
      .mockResolvedValueOnce({ rows: [institucion] })
      .mockResolvedValueOnce({ rows: [periodoAbierto] })
      .mockResolvedValueOnce({ rows: [cuestionarioAbierto] })
      .mockResolvedValueOnce({ rows: [] })
      .mockResolvedValueOnce({ rows: [{ id: 1, titulo: 'Aviso' }] })
      .mockResolvedValueOnce({
        rows: [
          { rubro_id: 1, rubro_numero: 1, rubro_nombre: 'Gobernanza', rubro_descripcion: 'd', pregunta_id: 10, pregunta_numero: 1, pregunta_texto: 'P1', tipo_respuesta: 'escala', obligatoria: 1, version: '1.0' },
          { rubro_id: 1, rubro_numero: 1, rubro_nombre: 'Gobernanza', rubro_descripcion: 'd', pregunta_id: 11, pregunta_numero: 2, pregunta_texto: 'P2', tipo_respuesta: 'escala', obligatoria: 1, version: '1.0' }
        ]
      })
      .mockResolvedValueOnce({ rows: [{ pregunta_id: 10, valor: 4, valor_texto: null }] })
      .mockResolvedValueOnce({ rows: [{ total: 2 }] })
      .mockResolvedValueOnce({ rows: [{ respondidas: 1 }] })
      .mockResolvedValueOnce({ rows: [] })
      .mockResolvedValueOnce({ rows: [{ total: 2 }] })
      .mockResolvedValueOnce({ rows: [] });

    const data = await evaluacionService.obtenerCuestionario(usuario);

    expect(data.institucion.id).toBe(5);
    expect(data.rubros[0].preguntas[0].valor).toBe(4);
    expect(data.rubros[0].preguntas[0].tipo_respuesta).toBe('escala');
    expect(data.progreso).toEqual({
      respondidas: 1,
      total: 2,
      porcentaje: 50,
      obligatorias_respondidas: 1,
      obligatorias_total: 2,
      completo: false
    });
    expect(data.puede_editar).toBe(true);
    expect(data.cerrado).toBe(false);
  });

  test('TC-EVA-10 obtenerCuestionario crea el registro cuando el periodo esta abierto', async () => {
    db.query
      .mockResolvedValueOnce({ rows: [institucion] })
      .mockResolvedValueOnce({ rows: [periodoAbierto] })
      .mockResolvedValueOnce({ rows: [] })
      .mockResolvedValueOnce({ rows: [] })
      .mockResolvedValueOnce({ rows: [] })
      .mockResolvedValueOnce({ insertId: 9 })
      .mockResolvedValueOnce({ rows: [{ ...cuestionarioAbierto, estado: 'EN_CAPTURA', aviso_aceptado_en: null }] })
      .mockResolvedValueOnce({ rows: [] })
      .mockResolvedValueOnce({ rows: [] })
      .mockResolvedValueOnce({ rows: [{ total: 0 }] })
      .mockResolvedValueOnce({ rows: [{ respondidas: 0 }] })
      .mockResolvedValueOnce({ rows: [] })
      .mockResolvedValueOnce({ rows: [{ total: 0 }] })
      .mockResolvedValueOnce({ rows: [] });

    const data = await evaluacionService.obtenerCuestionario(usuario);

    expect(data.cuestionario.id).toBe(9);
    expect(bitacora.registrar).toHaveBeenCalledWith(
      expect.objectContaining({ accion: 'CUESTIONARIO_INICIADO' })
    );
  });

  test('TC-EVA-11 obtenerCuestionario cerrado no permite edicion', async () => {
    db.query
      .mockResolvedValueOnce({ rows: [institucion] })
      .mockResolvedValueOnce({ rows: [periodoAbierto] })
      .mockResolvedValueOnce({ rows: [{ ...cuestionarioAbierto, estado: 'CERRADO' }] })
      .mockResolvedValueOnce({ rows: [] })
      .mockResolvedValueOnce({ rows: [] })
      .mockResolvedValueOnce({ rows: [] })
      .mockResolvedValueOnce({ rows: [] })
      .mockResolvedValueOnce({ rows: [{ total: 0 }] })
      .mockResolvedValueOnce({ rows: [{ respondidas: 0 }] })
      .mockResolvedValueOnce({ rows: [] })
      .mockResolvedValueOnce({ rows: [{ total: 0 }] })
      .mockResolvedValueOnce({ rows: [] });

    const data = await evaluacionService.obtenerCuestionario(usuario);
    expect(data.puede_editar).toBe(false);
    expect(data.cerrado).toBe(true);
  });

  test('TC-EVA-12 aceptarAviso sin periodo abierto lanza PERIODO_NO_ABIERTO', async () => {
    db.query
      .mockResolvedValueOnce({ rows: [institucion] })
      .mockResolvedValueOnce({ rows: [] });
    const error = await capturarError(evaluacionService.aceptarAviso(usuario, {}));
    expect(error.statusCode).toBe(409);
    expect(error.codigo).toBe('PERIODO_NO_ABIERTO');
  });

  test('TC-EVA-13 aceptarAviso con cuestionario cerrado lanza CUESTIONARIO_CERRADO', async () => {
    db.query
      .mockResolvedValueOnce({ rows: [institucion] })
      .mockResolvedValueOnce({ rows: [periodoAbierto] })
      .mockResolvedValueOnce({ rows: [{ ...cuestionarioAbierto, estado: 'CERRADO' }] });
    const error = await capturarError(evaluacionService.aceptarAviso(usuario, { aviso_id: 1 }));
    expect(error.codigo).toBe('CUESTIONARIO_CERRADO');
  });

  test('TC-EVA-14 aceptarAviso registra la aceptacion', async () => {
    db.query
      .mockResolvedValueOnce({ rows: [institucion] })
      .mockResolvedValueOnce({ rows: [periodoAbierto] })
      .mockResolvedValueOnce({ rows: [cuestionarioAbierto] })
      .mockResolvedValueOnce({ affectedRows: 1 })
      .mockResolvedValueOnce({ rows: [{ ...cuestionarioAbierto, aviso_aceptado_en: '2026-01-01' }] });

    const resultado = await evaluacionService.aceptarAviso(usuario, { aviso_id: 1 });
    expect(resultado.mensaje).toContain('Aviso');
    expect(bitacora.registrar).toHaveBeenCalledWith(
      expect.objectContaining({ accion: 'AVISO_ACEPTADO' })
    );
  });

  test('TC-EVA-15 guardarRespuestas sin cuestionario lanza SIN_CUESTIONARIO', async () => {
    db.query
      .mockResolvedValueOnce({ rows: [institucion] })
      .mockResolvedValueOnce({ rows: [periodoAbierto] })
      .mockResolvedValueOnce({ rows: [] });
    const error = await capturarError(evaluacionService.guardarRespuestas(usuario, [{ pregunta_id: 1, valor: 3 }]));
    expect(error.statusCode).toBe(409);
    expect(error.codigo).toBe('SIN_CUESTIONARIO');
  });

  test('TC-EVA-16 guardarRespuestas sin aviso aceptado lanza AVISO_NO_ACEPTADO', async () => {
    db.query
      .mockResolvedValueOnce({ rows: [institucion] })
      .mockResolvedValueOnce({ rows: [periodoAbierto] })
      .mockResolvedValueOnce({ rows: [{ ...cuestionarioAbierto, aviso_aceptado_en: null }] });
    const error = await capturarError(evaluacionService.guardarRespuestas(usuario, [{ pregunta_id: 1, valor: 3 }]));
    expect(error.codigo).toBe('AVISO_NO_ACEPTADO');
  });

  test('TC-EVA-17 guardarRespuestas con cuestionario cerrado lanza CUESTIONARIO_CERRADO', async () => {
    db.query
      .mockResolvedValueOnce({ rows: [institucion] })
      .mockResolvedValueOnce({ rows: [periodoAbierto] })
      .mockResolvedValueOnce({ rows: [{ ...cuestionarioAbierto, estado: 'CERRADO' }] });
    const error = await capturarError(evaluacionService.guardarRespuestas(usuario, [{ pregunta_id: 1, valor: 3 }]));
    expect(error.codigo).toBe('CUESTIONARIO_CERRADO');
  });

  test('TC-EVA-18 guardarRespuestas con periodo cerrado lanza PERIODO_NO_ABIERTO', async () => {
    db.query
      .mockResolvedValueOnce({ rows: [institucion] })
      .mockResolvedValueOnce({ rows: [{ ...periodoAbierto, estado: 'CERRADO' }] })
      .mockResolvedValueOnce({ rows: [cuestionarioAbierto] });
    const error = await capturarError(evaluacionService.guardarRespuestas(usuario, [{ pregunta_id: 1, valor: 3 }]));
    expect(error.codigo).toBe('PERIODO_NO_ABIERTO');
  });

  test('TC-EVA-19 guardarRespuestas con arreglo vacio lanza SIN_RESPUESTAS', async () => {
    db.query
      .mockResolvedValueOnce({ rows: [institucion] })
      .mockResolvedValueOnce({ rows: [periodoAbierto] })
      .mockResolvedValueOnce({ rows: [cuestionarioAbierto] });
    const error = await capturarError(evaluacionService.guardarRespuestas(usuario, []));
    expect(error.codigo).toBe('SIN_RESPUESTAS');
  });

  test('TC-EVA-20 guardarRespuestas con mas de 60 reactivos lanza DEMASIADAS_RESPUESTAS', async () => {
    db.query
      .mockResolvedValueOnce({ rows: [institucion] })
      .mockResolvedValueOnce({ rows: [periodoAbierto] })
      .mockResolvedValueOnce({ rows: [cuestionarioAbierto] });
    const respuestas = Array.from({ length: 61 }, (_, indice) => ({ pregunta_id: indice + 1, valor: 3 }));
    const error = await capturarError(evaluacionService.guardarRespuestas(usuario, respuestas));
    expect(error.codigo).toBe('DEMASIADAS_RESPUESTAS');
  });

  test('TC-EVA-21 guardarRespuestas con pregunta repetida lanza PREGUNTA_DUPLICADA', async () => {
    db.query
      .mockResolvedValueOnce({ rows: [institucion] })
      .mockResolvedValueOnce({ rows: [periodoAbierto] })
      .mockResolvedValueOnce({ rows: [cuestionarioAbierto] });
    const error = await capturarError(
      evaluacionService.guardarRespuestas(usuario, [
        { pregunta_id: 1, valor: 3 },
        { pregunta_id: 1, valor: 4 }
      ])
    );
    expect(error.codigo).toBe('PREGUNTA_DUPLICADA');
  });

  test('TC-EVA-22 guardarRespuestas con valor fuera de 1 a 5 lanza VALOR_INVALIDO', async () => {
    db.query
      .mockResolvedValueOnce({ rows: [institucion] })
      .mockResolvedValueOnce({ rows: [periodoAbierto] })
      .mockResolvedValueOnce({ rows: [cuestionarioAbierto] })
      .mockResolvedValueOnce({
        rows: [{ id: 1, numero: 1, tipo_respuesta: 'escala', obligatoria: 1 }]
      });
    const error = await capturarError(evaluacionService.guardarRespuestas(usuario, [{ pregunta_id: 1, valor: 6 }]));
    expect(error.codigo).toBe('VALOR_INVALIDO');
  });

  test('TC-EVA-23 guardarRespuestas con pregunta inexistente lanza PREGUNTA_INEXISTENTE', async () => {
    db.query
      .mockResolvedValueOnce({ rows: [institucion] })
      .mockResolvedValueOnce({ rows: [periodoAbierto] })
      .mockResolvedValueOnce({ rows: [cuestionarioAbierto] })
      .mockResolvedValueOnce({ rows: [{ id: 1 }] });
    const error = await capturarError(
      evaluacionService.guardarRespuestas(usuario, [
        { pregunta_id: 1, valor: 3 },
        { pregunta_id: 2, valor: 3 }
      ])
    );
    expect(error.codigo).toBe('PREGUNTA_INEXISTENTE');
  });

  test('TC-EVA-24 guardarRespuestas guarda y devuelve el progreso', async () => {
    db.query
      .mockResolvedValueOnce({ rows: [institucion] })
      .mockResolvedValueOnce({ rows: [periodoAbierto] })
      .mockResolvedValueOnce({ rows: [cuestionarioAbierto] })
      .mockResolvedValueOnce({
        rows: [
          { id: 1, numero: 1, tipo_respuesta: 'escala', obligatoria: 1 },
          { id: 2, numero: 2, tipo_respuesta: 'escala', obligatoria: 1 }
        ]
      })
      .mockResolvedValueOnce({ rows: [{ respondidas: 2 }] })
      .mockResolvedValueOnce({ rows: [{ total: 4 }] })
      .mockResolvedValueOnce({ rows: [{ respondidas: 2 }] })
      .mockResolvedValueOnce({ rows: [{ total: 4 }] });
    conTransaccion({ query: jest.fn().mockResolvedValue({ affectedRows: 1 }) });

    const resultado = await evaluacionService.guardarRespuestas(usuario, [
      { pregunta_id: 1, valor: 3 },
      { pregunta_id: 2, valor: 5 }
    ]);

    expect(resultado.guardadas).toBe(2);
    expect(resultado.progreso).toEqual({
      respondidas: 2,
      total: 4,
      porcentaje: 50,
      obligatorias_respondidas: 2,
      obligatorias_total: 4,
      completo: false
    });
  });

  test('TC-EVA-24b guardarRespuestas admite reactivos de texto y opción', async () => {
    db.query
      .mockResolvedValueOnce({ rows: [institucion] })
      .mockResolvedValueOnce({ rows: [periodoAbierto] })
      .mockResolvedValueOnce({ rows: [cuestionarioAbierto] })
      .mockResolvedValueOnce({
        rows: [
          { id: 47, numero: 47, tipo_respuesta: 'opcion', opciones: '["Sí","No"]', obligatoria: 1 },
          { id: 50, numero: 50, tipo_respuesta: 'texto', opciones: null, obligatoria: 1 }
        ]
      })
      .mockResolvedValueOnce({ rows: [{ respondidas: 2 }] })
      .mockResolvedValueOnce({ rows: [{ total: 51 }] })
      .mockResolvedValueOnce({ rows: [{ respondidas: 2 }] })
      .mockResolvedValueOnce({ rows: [{ total: 46 }] });
    const cliente = { query: jest.fn().mockResolvedValue({ affectedRows: 1 }) };
    conTransaccion(cliente);

    const resultado = await evaluacionService.guardarRespuestas(usuario, [
      { pregunta_id: 47, valor_texto: 'Sí' },
      { pregunta_id: 50, valor_texto: 'Organismo X, 2024, nivel 1' }
    ]);

    expect(resultado.guardadas).toBe(2);
    expect(cliente.query).toHaveBeenCalledWith(
      expect.stringContaining('INSERT INTO respuestas'),
      [9, 47, null, 'Sí']
    );
  });

  test('TC-EVA-24c guardarRespuestas rechaza una opción no configurada', async () => {
    db.query
      .mockResolvedValueOnce({ rows: [institucion] })
      .mockResolvedValueOnce({ rows: [periodoAbierto] })
      .mockResolvedValueOnce({ rows: [cuestionarioAbierto] })
      .mockResolvedValueOnce({
        rows: [{ id: 47, numero: 47, tipo_respuesta: 'opcion', opciones: '["Sí","No"]', obligatoria: 1 }]
      });
    const error = await capturarError(
      evaluacionService.guardarRespuestas(usuario, [{ pregunta_id: 47, valor_texto: 'Tal vez' }])
    );
    expect(error.codigo).toBe('OPCION_INVALIDA');
  });

  test('TC-EVA-25 guardarEvaluacionExterna guarda participacion y acreditaciones', async () => {
    db.query
      .mockResolvedValueOnce({ rows: [institucion] })
      .mockResolvedValueOnce({ rows: [periodoAbierto] })
      .mockResolvedValueOnce({ rows: [cuestionarioAbierto] })
      .mockResolvedValueOnce({ affectedRows: 1 })
      .mockResolvedValueOnce({ rows: [{ id: 4, participacion_previa: 1 }] });

    const resultado = await evaluacionService.guardarEvaluacionExterna(usuario, {
      participacion_previa: true,
      anio_participacion: 2020,
      acreditaciones: true,
      especificacion_acreditacion: 'Acreditacion nacional vigente',
      comentarios: 'Sin observaciones'
    });

    expect(resultado.mensaje).toContain('guardada');
    expect(db.query).toHaveBeenNthCalledWith(
      4,
      expect.stringContaining('INSERT INTO evaluacion_externa'),
      [9, true, 2020, true, 'Acreditacion nacional vigente', 'Sin observaciones']
    );
  });

  test('TC-EVA-26 evaluacion externa sin cuestionario lanza SIN_CUESTIONARIO', async () => {
    db.query
      .mockResolvedValueOnce({ rows: [institucion] })
      .mockResolvedValueOnce({ rows: [periodoAbierto] })
      .mockResolvedValueOnce({ rows: [] });
    const error = await capturarError(evaluacionService.guardarEvaluacionExterna(usuario, {}));
    expect(error.codigo).toBe('SIN_CUESTIONARIO');
  });

  test('TC-EVA-27 evaluacion externa con cuestionario cerrado lanza CUESTIONARIO_CERRADO', async () => {
    db.query
      .mockResolvedValueOnce({ rows: [institucion] })
      .mockResolvedValueOnce({ rows: [periodoAbierto] })
      .mockResolvedValueOnce({ rows: [{ ...cuestionarioAbierto, estado: 'CERRADO' }] });
    const error = await capturarError(evaluacionService.guardarEvaluacionExterna(usuario, {}));
    expect(error.codigo).toBe('CUESTIONARIO_CERRADO');
  });

  test('TC-EVA-28 evaluacion externa con anio invalido lanza VALIDACION', async () => {
    db.query
      .mockResolvedValueOnce({ rows: [institucion] })
      .mockResolvedValueOnce({ rows: [periodoAbierto] })
      .mockResolvedValueOnce({ rows: [cuestionarioAbierto] });
    const error = await capturarError(
      evaluacionService.guardarEvaluacionExterna(usuario, { participacion_previa: true, anio_participacion: 1900 })
    );
    expect(error.codigo).toBe('VALIDACION');
  });

  test('TC-EVA-29 evaluacion externa con especificacion corta lanza VALIDACION', async () => {
    db.query
      .mockResolvedValueOnce({ rows: [institucion] })
      .mockResolvedValueOnce({ rows: [periodoAbierto] })
      .mockResolvedValueOnce({ rows: [cuestionarioAbierto] });
    const error = await capturarError(
      evaluacionService.guardarEvaluacionExterna(usuario, { acreditaciones: true, especificacion_acreditacion: 'corta' })
    );
    expect(error.codigo).toBe('VALIDACION');
  });

  test('TC-EVA-30 cerrarCuestionario sin cuestionario lanza SIN_CUESTIONARIO', async () => {
    db.query
      .mockResolvedValueOnce({ rows: [institucion] })
      .mockResolvedValueOnce({ rows: [periodoAbierto] })
      .mockResolvedValueOnce({ rows: [] });
    const error = await capturarError(evaluacionService.cerrarCuestionario(usuario));
    expect(error.statusCode).toBe(404);
    expect(error.codigo).toBe('SIN_CUESTIONARIO');
  });

  test('TC-EVA-31 cerrarCuestionario ya cerrado lanza CUESTIONARIO_CERRADO', async () => {
    db.query
      .mockResolvedValueOnce({ rows: [institucion] })
      .mockResolvedValueOnce({ rows: [periodoAbierto] })
      .mockResolvedValueOnce({ rows: [{ ...cuestionarioAbierto, estado: 'CERRADO' }] });
    const error = await capturarError(evaluacionService.cerrarCuestionario(usuario));
    expect(error.codigo).toBe('CUESTIONARIO_CERRADO');
  });

  test('TC-EVA-32 cerrarCuestionario sin aviso aceptado lanza AVISO_NO_ACEPTADO', async () => {
    db.query
      .mockResolvedValueOnce({ rows: [institucion] })
      .mockResolvedValueOnce({ rows: [periodoAbierto] })
      .mockResolvedValueOnce({ rows: [{ ...cuestionarioAbierto, aviso_aceptado_en: null }] });
    const error = await capturarError(evaluacionService.cerrarCuestionario(usuario));
    expect(error.codigo).toBe('AVISO_NO_ACEPTADO');
  });

  test('TC-EVA-33 cerrarCuestionario incompleto lanza CUESTIONARIO_INCOMPLETO', async () => {
    db.query
      .mockResolvedValueOnce({ rows: [institucion] })
      .mockResolvedValueOnce({ rows: [periodoAbierto] })
      .mockResolvedValueOnce({ rows: [cuestionarioAbierto] })
      .mockResolvedValueOnce({ rows: [{ respondidas: 2 }] })
      .mockResolvedValueOnce({ rows: [{ total: 5 }] });
    const error = await capturarError(evaluacionService.cerrarCuestionario(usuario));
    expect(error.statusCode).toBe(400);
    expect(error.codigo).toBe('CUESTIONARIO_INCOMPLETO');
    expect(error.message).toContain('faltan 3');
  });

  test('TC-EVA-34 cerrarCuestionario completo lo deja cerrado', async () => {
    db.query
      .mockResolvedValueOnce({ rows: [institucion] })
      .mockResolvedValueOnce({ rows: [periodoAbierto] })
      .mockResolvedValueOnce({ rows: [cuestionarioAbierto] })
      .mockResolvedValueOnce({ rows: [{ respondidas: 5 }] })
      .mockResolvedValueOnce({ rows: [{ total: 5 }] })
      .mockResolvedValueOnce({ affectedRows: 1 })
      .mockResolvedValueOnce({ rows: [{ ...cuestionarioAbierto, estado: 'CERRADO' }] });

    const resultado = await evaluacionService.cerrarCuestionario(usuario);
    expect(resultado.cuestionario.estado).toBe('CERRADO');
    expect(bitacora.registrar).toHaveBeenCalledWith(
      expect.objectContaining({ accion: 'CUESTIONARIO_CERRADO' })
    );
  });

  test('TC-EVA-35 solicitarReapertura registra la solicitud del ultimo cuestionario cerrado', async () => {
    db.query
      .mockResolvedValueOnce({ rows: [institucion] })
      .mockResolvedValueOnce({ rows: [{ id: 9, estado: 'CERRADO', periodo_nombre: '2025-2' }] })
      .mockResolvedValueOnce({ rows: [] })
      .mockResolvedValueOnce({ affectedRows: 1 })
      .mockResolvedValueOnce({ rows: [{ id: 9, reapertura_solicitada_en: '2026-01-02' }] });

    const resultado = await evaluacionService.solicitarReapertura(usuario, {
      motivo: 'Es necesario corregir respuestas del rubro 2'
    });

    expect(resultado.cuestionario.id).toBe(9);
    expect(bitacora.registrar).toHaveBeenCalledWith(
      expect.objectContaining({ accion: 'REAPERTURA_SOLICITADA' })
    );
  });

  test('TC-EVA-36 solicitarReapertura de cuestionario no cerrado lanza CUESTIONARIO_NO_CERRADO', async () => {
    db.query
      .mockResolvedValueOnce({ rows: [institucion] })
      .mockResolvedValueOnce({ rows: [periodoAbierto] })
      .mockResolvedValueOnce({ rows: [{ ...cuestionarioAbierto, estado: 'ABIERTO' }] });
    const error = await capturarError(
      evaluacionService.solicitarReapertura(usuario, { motivo: 'Motivo suficientemente largo', periodo_id: 3 })
    );
    expect(error.statusCode).toBe(409);
    expect(error.codigo).toBe('CUESTIONARIO_NO_CERRADO');
  });

  test('TC-EVA-37 solicitarReapertura con solicitud pendiente lanza REAPERTURA_PENDIENTE', async () => {
    db.query
      .mockResolvedValueOnce({ rows: [institucion] })
      .mockResolvedValueOnce({ rows: [{ id: 9, estado: 'CERRADO' }] })
      .mockResolvedValueOnce({ rows: [{ id: 9 }] });
    const error = await capturarError(
      evaluacionService.solicitarReapertura(usuario, { motivo: 'Motivo suficientemente largo' })
    );
    expect(error.statusCode).toBe(409);
    expect(error.codigo).toBe('REAPERTURA_PENDIENTE');
  });

  test('TC-EVA-38 solicitarReapertura sin cuestionario cerrado lanza SIN_CUESTIONARIO_CERRADO', async () => {
    db.query
      .mockResolvedValueOnce({ rows: [institucion] })
      .mockResolvedValueOnce({ rows: [] });
    const error = await capturarError(
      evaluacionService.solicitarReapertura(usuario, { motivo: 'Motivo suficientemente largo' })
    );
    expect(error.codigo).toBe('SIN_CUESTIONARIO_CERRADO');
  });

  test('TC-EVA-39 resultados sin cuestionario devuelve estructuras vacias', async () => {
    db.query
      .mockResolvedValueOnce({ rows: [institucion] })
      .mockResolvedValueOnce({ rows: [periodoAbierto] })
      .mockResolvedValueOnce({ rows: [] });

    const data = await evaluacionService.resultados(usuario);
    expect(data.cuestionario).toBeNull();
    expect(data.resultados).toEqual([]);
    expect(data.historico).toEqual([]);
  });

  test('TC-EVA-40 resultados devuelve rubros, respuestas e historico', async () => {
    db.query
      .mockResolvedValueOnce({ rows: [institucion] })
      .mockResolvedValueOnce({ rows: [periodoAbierto] })
      .mockResolvedValueOnce({ rows: [cuestionarioAbierto] })
      .mockResolvedValueOnce({ rows: [{ rubro_id: 1, promedio: 4 }] })
      .mockResolvedValueOnce({ rows: [{ pregunta_id: 1, valor: 4 }] })
      .mockResolvedValueOnce({ rows: [{ id: 2 }] })
      .mockResolvedValueOnce({ rows: [{ periodo: '2025-2', promedio: 3.5 }] });

    const data = await evaluacionService.resultados(usuario);
    expect(data.resultados).toHaveLength(1);
    expect(data.evaluacion_externa.id).toBe(2);
    expect(data.historico).toHaveLength(1);
  });

  test('TC-EVA-41 historico devuelve periodos y resultados de la institucion', async () => {
    db.query
      .mockResolvedValueOnce({ rows: [institucion] })
      .mockResolvedValueOnce({ rows: [{ id: 3 }] })
      .mockResolvedValueOnce({ rows: [{ periodo: '2025-2' }] });

    const data = await evaluacionService.historico(usuario);
    expect(data.periodos).toHaveLength(1);
    expect(data.historico).toHaveLength(1);
  });
});
