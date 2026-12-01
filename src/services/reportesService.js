const ExcelJS = require('exceljs');
const dashboardService = require('./dashboardService');

const GUINDA = 'FF7A1C33';
const DORADO = 'FFB38E5D';

const encabezado = (fila) => {
  fila.font = { bold: true, color: { argb: 'FFFFFFFF' } };
  fila.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: GUINDA } };
  fila.alignment = { vertical: 'middle' };
};

const formatearFecha = (valor) =>
  valor ? new Date(valor).toLocaleString('es-MX', { dateStyle: 'medium', timeStyle: 'short' }) : '—';

class ReportesService {
  async exportarDashboard(usuario, filtros = {}) {
    const datos = await dashboardService.obtener(usuario, filtros);
    const libro = new ExcelJS.Workbook();
    libro.creator = 'Secretaría de Educación de Veracruz';
    libro.created = new Date();

    // ------------------------------------------------------------- Resumen
    const resumen = libro.addWorksheet('Resumen', {
      properties: { tabColor: { argb: GUINDA } }
    });
    resumen.columns = [
      { width: 38 },
      { width: 48 },
      { width: 22 }
    ];

    resumen.mergeCells('A1:C1');
    const titulo = resumen.getCell('A1');
    titulo.value = 'Sistema de Evaluación Diagnóstica para IES · SEV Veracruz';
    titulo.font = { bold: true, size: 15, color: { argb: GUINDA } };
    titulo.alignment = { vertical: 'middle' };
    resumen.getRow(1).height = 28;

    resumen.mergeCells('A2:C2');
    resumen.getCell('A2').value = `Reporte generado el ${formatearFecha(new Date())}`;
    resumen.getCell('A2').font = { italic: true, color: { argb: 'FF5B6770' } };

    const filasResumen = [
      ['Periodo de evaluación', datos.periodo.nombre, datos.periodo.estado],
      ['Promedio global (escala 1-5)', datos.resumen.promedio_global ?? 'Sin datos', ''],
      ['Instituciones evaluadas', datos.resumen.instituciones_evaluadas, `de ${datos.resumen.total_instituciones}`],
      ['Respuestas registradas', datos.resumen.total_respuestas, ''],
      ['Reactivos del instrumento', datos.resumen.total_reactivos, ''],
      ['Avance global de captura', `${datos.resumen.avance_global}%`, ''],
      ['Cuestionarios pendientes', datos.resumen.pendientes, ''],
      ['Cuestionarios en proceso', datos.resumen.en_proceso, '']
    ];

    resumen.getRow(4).values = ['Indicador', 'Valor', 'Detalle'];
    encabezado(resumen.getRow(4));
    filasResumen.forEach((fila, indice) => {
      const filaActual = resumen.getRow(5 + indice);
      filaActual.values = fila;
      filaActual.alignment = { vertical: 'middle', wrapText: true };
    });

    // -------------------------------------------------------------- Rubros
    const rubros = libro.addWorksheet('Rubros', { properties: { tabColor: { argb: DORADO } } });
    rubros.columns = [
      { header: 'N.º', key: 'numero', width: 8 },
      { header: 'Rubro', key: 'nombre', width: 54 },
      { header: 'Promedio', key: 'promedio', width: 12 },
      { header: 'Respuestas', key: 'total', width: 12 },
      { header: 'Nivel 1', key: 'n1', width: 9 },
      { header: 'Nivel 2', key: 'n2', width: 9 },
      { header: 'Nivel 3', key: 'n3', width: 9 },
      { header: 'Nivel 4', key: 'n4', width: 9 },
      { header: 'Nivel 5', key: 'n5', width: 9 }
    ];
    encabezado(rubros.getRow(1));
    datos.indicadoresModulos.forEach((rubro) => {
      rubros.addRow({
        numero: rubro.rubro_numero,
        nombre: rubro.rubro_nombre,
        promedio: rubro.promedio ?? 'Sin datos',
        total: rubro.total_respuestas,
        n1: rubro.nivel_1,
        n2: rubro.nivel_2,
        n3: rubro.nivel_3,
        n4: rubro.nivel_4,
        n5: rubro.nivel_5
      });
    });
    rubros.views = [{ state: 'frozen', ySplit: 1 }];

    // ------------------------------------------------- Niveles de madurez
    const niveles = libro.addWorksheet('Madurez');
    niveles.columns = [
      { header: 'Nivel', key: 'valor', width: 10 },
      { header: 'Descripción', key: 'etiqueta', width: 58 },
      { header: 'Respuestas', key: 'total', width: 14 }
    ];
    encabezado(niveles.getRow(1));
    datos.distribucionNiveles.forEach((nivel) => niveles.addRow(nivel));

    // -------------------------------------------------------- Instituciones
    const entidades = libro.addWorksheet('Instituciones');
    const columnasEntidades = [
      { header: 'Universidad / Subsistema', key: 'universidad', width: 38 },
      { header: 'Facultad / Institución', key: 'facultad_institucion', width: 42 },
      { header: 'CCT', key: 'clave_cct', width: 18 },
      { header: 'Municipio', key: 'municipio', width: 20 },
      { header: 'Región', key: 'region', width: 20 },
      { header: 'Tipo de control', key: 'control_detalle', width: 30 },
      { header: 'Estado', key: 'cuestionario_estado', width: 16 },
      { header: 'Respuestas', key: 'total_respuestas', width: 12 },
      { header: 'Avance %', key: 'avance', width: 11 },
      { header: 'Promedio general', key: 'promedio_general', width: 16 }
    ];
    datos.indicadoresModulos.forEach((rubro) => {
      columnasEntidades.push({
        header: `R${rubro.rubro_numero}`,
        key: `rubro_${rubro.rubro_id}`,
        width: 9
      });
    });
    entidades.columns = columnasEntidades;
    encabezado(entidades.getRow(1));
    const promedios = new Map(
      datos.comparativoEntidades.map((entidad) => [entidad.institucion_id, entidad.modulos || {}])
    );
    datos.desgloseEntidades.forEach((entidad) => {
      const fila = {
        ...entidad,
        estado: entidad.cuestionario_estado || 'PENDIENTE'
      };
      datos.indicadoresModulos.forEach((rubro) => {
        fila[`rubro_${rubro.rubro_id}`] = promedios.get(entidad.institucion_id)?.[rubro.rubro_id] ?? '';
      });
      entidades.addRow(fila);
    });
    entidades.views = [{ state: 'frozen', ySplit: 1 }];

    // ------------------------------------------------------------ Preguntas
    const preguntas = libro.addWorksheet('Reactivos');
    preguntas.columns = [
      { header: 'Rubro', key: 'rubro', width: 10 },
      { header: 'N.º', key: 'numero', width: 8 },
      { header: 'Reactivo', key: 'texto', width: 80 },
      { header: 'Promedio', key: 'promedio', width: 12 },
      { header: 'Respuestas', key: 'total', width: 12 }
    ];
    encabezado(preguntas.getRow(1));
    datos.distribucionPreguntas.forEach((pregunta) => {
      preguntas.addRow({
        rubro: pregunta.rubro_numero,
        numero: pregunta.pregunta_numero,
        texto: pregunta.texto,
        promedio: pregunta.promedio ?? 'Sin datos',
        total: pregunta.total_respuestas
      });
    });
    preguntas.views = [{ state: 'frozen', ySplit: 1 }];

    // ------------------------------------------------------------ Histórico
    const historico = libro.addWorksheet('Histórico');
    historico.columns = [
      { header: 'Periodo', key: 'periodo', width: 16 },
      { header: 'Año', key: 'anio', width: 10 },
      { header: 'Estado', key: 'estado', width: 14 },
      { header: 'Promedio', key: 'promedio', width: 12 },
      { header: 'Respuestas', key: 'total_respuestas', width: 14 }
    ];
    encabezado(historico.getRow(1));
    datos.historico.forEach((fila) => historico.addRow(fila));

    const buffer = await libro.xlsx.writeBuffer();
    return {
      buffer,
      nombre: `indicadores-sev-${datos.periodo.nombre}-${new Date().toISOString().slice(0, 10)}.xlsx`
    };
  }
}

module.exports = new ReportesService();
