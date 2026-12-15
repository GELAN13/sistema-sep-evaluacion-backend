jest.mock('../../src/config/db', () => ({ query: jest.fn() }));

const db = require('../../src/config/db');
const dashboardService = require('../../src/services/dashboardService');
const dashboardQueries = require('../../src/queries/dashboardQueries');
const { AppError } = require('../../src/utils/AppError');

const capturarError = async (promesa) => {
  try {
    await promesa;
  } catch (error) {
    return error;
  }
  return null;
};

const admin = { id: 1, rol: 'ROL_PRINCIPAL' };
const usuarioSubsistema = { id: 2, rol: 'SUBSISTEMA', subsistema_id: 4, institucion_id: null };
const usuarioInstitucion = { id: 3, rol: 'INSTITUCION', subsistema_id: 2, institucion_id: 5 };

const filasObtener = () => [
  { rows: [{ id: 3, nombre: '2026-1', estado: 'ABIERTO' }] },
  { rows: [{ total_instituciones: 10, respondidas: 6, en_proceso: 3, pendientes: 1, promedio_global: 4.2, total_respuestas: 200 }] },
  { rows: [{ rubro_id: 1, numero: 1, nombre: 'Gobernanza', descripcion: 'd', promedio: 4.1, total_respuestas: 40, nivel_1: 0, nivel_2: 1, nivel_3: 2, nivel_4: 3, nivel_5: 4 }] },
  { rows: [{ valor: 1, descripcion: 'Inexistente', total: 2 }] },
  { rows: [{ rubro_id: 1, rubro_numero: 1, rubro_nombre: 'Gobernanza', pregunta_id: 10, pregunta_numero: 1, texto: 'P1', promedio: 4, total_respuestas: 4, nivel_1: 0, nivel_2: 0, nivel_3: 1, nivel_4: 1, nivel_5: 2 }] },
  { rows: [{ institucion_id: 5, institucion_nombre: 'ITX', subsistema_nombre: 'TECNM', total_respuestas: 4, promedio_general: 4, avance: 100 }] },
  { rows: [{ institucion_id: 5, institucion_nombre: 'ITX', subsistema_nombre: 'TECNM', rubro_id: 1, promedio: 4 }] },
  {
    rows: [
      { pregunta_id: 47, numero: 47, texto: 'Participación previa', tipo_respuesta: 'opcion', valor_texto: 'Sí', total: 3 }
    ]
  },
  {
    rows: [
      { region: 'Centro', pregunta_id: 47, numero: 47, texto: 'Participación previa', tipo_respuesta: 'opcion', valor_texto: 'Sí', total: 2 }
    ]
  },
  {
    rows: [
      { institucion_id: 5, institucion_nombre: 'ITX', region: 'Centro', pregunta_id: 47, numero: 47, texto: 'Participación previa', tipo_respuesta: 'opcion', valor_texto: 'Sí' }
    ]
  },
  { rows: [{ periodo_id: 1, periodo: '2025-2', promedio: 3.9, total_respuestas: 100 }] },
  { rows: [{ id: 1, nombre: '2026-1' }] }
];

describe('DashboardService y dashboardQueries - pruebas de caja blanca', () => {
  test('TC-DAS-01 resolverPeriodo por id devuelve el periodo', async () => {
    db.query.mockResolvedValueOnce({ rows: [{ id: 3 }] });
    await expect(dashboardService.resolverPeriodo(3)).resolves.toEqual({ id: 3 });
  });

  test('TC-DAS-02 resolverPeriodo usa el periodo abierto', async () => {
    db.query.mockResolvedValueOnce({ rows: [{ id: 4, estado: 'ABIERTO' }] });
    await expect(dashboardService.resolverPeriodo()).resolves.toEqual({ id: 4, estado: 'ABIERTO' });
  });

  test('TC-DAS-03 resolverPeriodo usa el ultimo periodo configurado', async () => {
    db.query
      .mockResolvedValueOnce({ rows: [] })
      .mockResolvedValueOnce({ rows: [{ id: 8 }] });
    await expect(dashboardService.resolverPeriodo()).resolves.toEqual({ id: 8 });
  });

  test('TC-DAS-04 resolverPeriodo sin periodos lanza SIN_PERIODOS', async () => {
    db.query
      .mockResolvedValueOnce({ rows: [] })
      .mockResolvedValueOnce({ rows: [] });
    const error = await capturarError(dashboardService.resolverPeriodo());
    expect(error.codigo).toBe('SIN_PERIODOS');
  });

  test('TC-DAS-05 resolverAlcance de administrador conserva todos los filtros', () => {
    const alcance = dashboardService.resolverAlcance(admin, {
      tipo_control: 'PUBLICA',
      control_detalle: 'Publica Estatal',
      region: 'Centro',
      municipio: 'Xalapa',
      subsistema_id: '2',
      institucion_id: '5'
    });
    expect(alcance).toEqual({
      tipo_control: 'PUBLICA',
      control_detalle: 'Publica Estatal',
      region: 'Centro',
      municipio: 'Xalapa',
      subsistema_id: 2,
      institucion_id: 5
    });
  });

  test('TC-DAS-06 resolverAlcance de subsistema sin vinculo lanza SIN_SUBSISTEMA', () => {
    let error;
    try {
      dashboardService.resolverAlcance({ rol: 'SUBSISTEMA', subsistema_id: null });
    } catch (capturado) {
      error = capturado;
    }
    expect(error.statusCode).toBe(403);
    expect(error.codigo).toBe('SIN_SUBSISTEMA');
  });

  test('TC-DAS-07 resolverAlcance de subsistema ignora filtros externos', () => {
    const alcance = dashboardService.resolverAlcance(usuarioSubsistema, {
      tipo_control: 'PRIVADA',
      region: 'Norte',
      subsistema_id: 99
    });
    expect(alcance.subsistema_id).toBe(4);
    expect(alcance.tipo_control).toBeNull();
    expect(alcance.region).toBeNull();
  });

  test('TC-DAS-08 resolverAlcance de institucion sin vinculo lanza SIN_INSTITUCION', () => {
    let error;
    try {
      dashboardService.resolverAlcance({ rol: 'INSTITUCION', institucion_id: null });
    } catch (capturado) {
      error = capturado;
    }
    expect(error.statusCode).toBe(403);
    expect(error.codigo).toBe('SIN_INSTITUCION');
  });

  test('TC-DAS-09 resolverAlcance de institucion fija su institucion y subsistema', () => {
    const alcance = dashboardService.resolverAlcance(usuarioInstitucion, { institucion_id: 99 });
    expect(alcance.institucion_id).toBe(5);
    expect(alcance.subsistema_id).toBe(2);
    expect(alcance.municipio).toBeNull();
  });

  test('TC-DAS-10 resolverAlcance rechaza filtros enviados como arreglo', () => {
    let error;
    try {
      dashboardService.resolverAlcance(admin, { region: ['Centro', 'Norte'] });
    } catch (capturado) {
      error = capturado;
    }
    expect(error.codigo).toBe('FILTRO_INVALIDO');
  });

  test('TC-DAS-11 esInstitucion identifica el rol institucion', () => {
    expect(dashboardService.esInstitucion(usuarioInstitucion)).toBe(true);
    expect(dashboardService.esInstitucion(admin)).toBe(false);
  });

  test('TC-DAS-12 obtener integra indicadores y calcula avance global', async () => {
    filasObtener().forEach((fila) => db.query.mockResolvedValueOnce(fila));

    const data = await dashboardService.obtener(admin, {});

    expect(data.resumen.total_instituciones).toBe(10);
    expect(data.resumen.instituciones_evaluadas).toBe(6);
    expect(data.resumen.avance_global).toBe(100);
    expect(data.indicadoresModulos[0].modulo).toBe('Gobernanza');
    expect(data.distribucionNiveles[0].etiqueta).toBe('Inexistente');
    expect(data.distribucionPreguntas[0].niveles[5]).toBe(2);
    expect(data.desgloseEntidades[0].universidad).toBe('TECNM');
    expect(data.comparativoEntidades[0].modulos[1]).toBe(4);
    expect(data.historico).toHaveLength(1);
    expect(data.periodos).toHaveLength(1);
    expect(data.evaluacionExterna.global[0].respuestas[0].valor).toBe('Sí');
    expect(data.evaluacionExterna.porRegion[0].region).toBe('Centro');
    expect(data.evaluacionExterna.porInstitucion[0].institucion_nombre).toBe('ITX');
  });

  test('TC-DAS-13 obtener sin datos devuelve indicadores vacios y avance cero', async () => {
    db.query
      .mockResolvedValueOnce({ rows: [{ id: 3, nombre: '2026-1', estado: 'ABIERTO' }] })
      .mockResolvedValueOnce({ rows: [] })
      .mockResolvedValueOnce({ rows: [] })
      .mockResolvedValueOnce({ rows: [] })
      .mockResolvedValueOnce({ rows: [] })
      .mockResolvedValueOnce({ rows: [] })
      .mockResolvedValueOnce({ rows: [] })
      .mockResolvedValueOnce({ rows: [] })
      .mockResolvedValueOnce({ rows: [] })
      .mockResolvedValueOnce({ rows: [] })
      .mockResolvedValueOnce({ rows: [] })
      .mockResolvedValueOnce({ rows: [] });

    const data = await dashboardService.obtener(admin, {});

    expect(data.resumen.promedio_global).toBeNull();
    expect(data.resumen.avance_global).toBe(0);
    expect(data.indicadoresModulos).toEqual([]);
    expect(data.comparativoEntidades).toEqual([]);
  });

  test('TC-DAS-14 construirBase sin filtros usa solo el periodo', () => {
    const { sql, parametros } = dashboardQueries.construirBase(3, {});
    expect(parametros).toEqual([3]);
    expect(sql).toContain('LEFT JOIN cuestionarios c');
    expect(sql).not.toContain('AND s.tipo_control =');
  });

  test('TC-DAS-15 construirBase agrega filtros en el orden esperado', () => {
    const { sql, parametros } = dashboardQueries.construirBase(3, {
      tipo_control: 'PUBLICA',
      region: 'Centro',
      subsistema_id: 2,
      institucion_id: 5
    });
    expect(parametros).toEqual([3, 'PUBLICA', 'Centro', 2, 5]);
    expect(sql).toContain('s.tipo_control = ?');
    expect(sql).toContain('i.id = ?');
  });

  test('TC-DAS-16 construirHistorico duplica los parametros por subconsulta', () => {
    const { sql, parametros } = dashboardQueries.construirHistorico({
      region: 'Centro',
      institucion_id: 5
    });
    expect(parametros).toEqual(['Centro', 5, 'Centro', 5]);
    expect(sql).toContain('ORDER BY per.anio ASC');
  });
});
