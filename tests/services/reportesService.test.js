jest.mock('../../src/services/dashboardService', () => ({ obtener: jest.fn() }));

const ExcelJS = require('exceljs');
const dashboardService = require('../../src/services/dashboardService');
const reportesService = require('../../src/services/reportesService');

const datosBase = (extra = {}) => ({
  periodo: { id: 1, nombre: '2026-1', estado: 'ABIERTO' },
  resumen: {
    promedio_global: 4.1,
    total_respuestas: 120,
    instituciones_evaluadas: 5,
    total_instituciones: 8,
    total_reactivos: 30,
    avance_global: 50,
    pendientes: 2,
    en_proceso: 1
  },
  indicadoresModulos: [
    {
      rubro_id: 1,
      rubro_numero: 1,
      rubro_nombre: 'Gobernanza',
      promedio: 4.1,
      total_respuestas: 40,
      nivel_1: 0,
      nivel_2: 1,
      nivel_3: 2,
      nivel_4: 3,
      nivel_5: 4
    }
  ],
  distribucionNiveles: [{ valor: 1, etiqueta: 'Inexistente', total: 2 }],
  distribucionPreguntas: [
    {
      rubro_id: 1,
      rubro_numero: 1,
      rubro_nombre: 'Gobernanza',
      pregunta_id: 10,
      pregunta_numero: 1,
      texto: 'Pregunta de prueba',
      promedio: 4,
      total_respuestas: 4,
      niveles: { 1: 0, 2: 0, 3: 1, 4: 1, 5: 2 }
    }
  ],
  desgloseEntidades: [
    {
      institucion_id: 5,
      institucion_nombre: 'ITX',
      universidad: 'TECNM',
      facultad_institucion: 'ITX',
      clave_cct: '30DIT0001X',
      municipio: 'Xalapa',
      region: 'Centro',
      control_detalle: 'Publica Estatal',
      cuestionario_estado: 'CERRADO',
      total_respuestas: 40,
      avance: 100,
      promedio_general: 4
    }
  ],
  comparativoEntidades: [{ institucion_id: 5, modulos: { 1: 4 } }],
  historico: [{ periodo: '2025-2', anio: 2025, estado: 'CERRADO', promedio: 3.9, total_respuestas: 100 }],
  ...extra
});

describe('ReportesService - pruebas de caja blanca', () => {
  test('TC-REP-01 exportarDashboard genera un libro xlsx con todas las hojas', async () => {
    dashboardService.obtener.mockResolvedValueOnce(datosBase());

    const resultado = await reportesService.exportarDashboard({ id: 1, rol: 'ROL_PRINCIPAL' }, {});

    expect(Buffer.isBuffer(resultado.buffer)).toBe(true);
    expect(resultado.nombre).toMatch(/^indicadores-sev-2026-1-\d{4}-\d{2}-\d{2}\.xlsx$/);

    const libro = new ExcelJS.Workbook();
    await libro.xlsx.load(resultado.buffer);
    expect(libro.worksheets.length).toBe(6);
  });

  test('TC-REP-02 exportarDashboard escribe el encabezado institucional', async () => {
    dashboardService.obtener.mockResolvedValueOnce(datosBase());

    const resultado = await reportesService.exportarDashboard({ id: 1, rol: 'ROL_PRINCIPAL' }, {});
    const libro = new ExcelJS.Workbook();
    await libro.xlsx.load(resultado.buffer);

    const resumen = libro.getWorksheet('Resumen');
    expect(resumen.getCell('A1').value).toContain('Sistema de Evaluaci');
    expect(resumen.getCell('A4').value).toBe('Indicador');
  });

  test('TC-REP-03 exportarDashboard soporta periodos sin respuestas', async () => {
    dashboardService.obtener.mockResolvedValueOnce(
      datosBase({
        resumen: {
          promedio_global: null,
          total_respuestas: 0,
          instituciones_evaluadas: 0,
          total_instituciones: 0,
          total_reactivos: 0,
          avance_global: 0,
          pendientes: 0,
          en_proceso: 0
        },
        indicadoresModulos: [],
        distribucionNiveles: [],
        distribucionPreguntas: [],
        desgloseEntidades: [],
        comparativoEntidades: [],
        historico: []
      })
    );

    const resultado = await reportesService.exportarDashboard({ id: 1, rol: 'ROL_PRINCIPAL' }, {});
    expect(Buffer.isBuffer(resultado.buffer)).toBe(true);
  });
});
