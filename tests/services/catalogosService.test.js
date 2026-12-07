jest.mock('../../src/config/db', () => ({ query: jest.fn() }));

const db = require('../../src/config/db');
const catalogosService = require('../../src/services/catalogosService');

describe('CatalogosService - pruebas de caja blanca', () => {
  test('TC-CAT-01 obtenerCatalogos integra catalogos y calcula regiones y municipios unicos', async () => {
    db.query
      .mockResolvedValueOnce({
        rows: [
          { id: 1, nombre: 'SEV', region: 'Centro' },
          { id: 2, nombre: 'UV', region: 'Centro' },
          { id: 3, nombre: 'TECNM', region: 'Norte' },
          { id: 4, nombre: 'Sin region', region: null }
        ]
      })
      .mockResolvedValueOnce({
        rows: [
          { id: 1, municipio: 'Xalapa' },
          { id: 2, municipio: 'Xalapa' },
          { id: 3, municipio: 'Poza Rica' }
        ]
      })
      .mockResolvedValueOnce({ rows: [{ id: 1, nombre: '2026-1', estado: 'ABIERTO' }] })
      .mockResolvedValueOnce({ rows: [{ id: 9, titulo: 'Aviso vigente', version: '2.0' }] });

    const data = await catalogosService.obtenerCatalogos();

    expect(data.regiones).toEqual(['Centro', 'Norte']);
    expect(data.municipios).toEqual(['Poza Rica', 'Xalapa']);
    expect(data.aviso.titulo).toBe('Aviso vigente');
    expect(data.tiposControl).toHaveLength(2);
    expect(data.tiposControl[0].subtipos).toHaveLength(2);
    expect(data.periodos).toHaveLength(1);
  });

  test('TC-CAT-02 obtenerCatalogos devuelve aviso null cuando no hay aviso activo', async () => {
    db.query
      .mockResolvedValueOnce({ rows: [] })
      .mockResolvedValueOnce({ rows: [] })
      .mockResolvedValueOnce({ rows: [] })
      .mockResolvedValueOnce({ rows: [] });

    const data = await catalogosService.obtenerCatalogos();
    expect(data.aviso).toBeNull();
    expect(data.regiones).toEqual([]);
    expect(data.municipios).toEqual([]);
  });

  test('TC-CAT-03 obtenerAviso devuelve el aviso vigente', async () => {
    db.query.mockResolvedValueOnce({ rows: [{ id: 1, titulo: 'Privacidad' }] });
    await expect(catalogosService.obtenerAviso()).resolves.toEqual({
      aviso: { id: 1, titulo: 'Privacidad' }
    });
  });

  test('TC-CAT-04 obtenerAviso devuelve null si no existe aviso activo', async () => {
    db.query.mockResolvedValueOnce({ rows: [] });
    await expect(catalogosService.obtenerAviso()).resolves.toEqual({ aviso: null });
  });

  test('TC-CAT-05 listarPeriodos devuelve el arreglo de periodos', async () => {
    db.query.mockResolvedValueOnce({ rows: [{ id: 1 }, { id: 2 }] });
    await expect(catalogosService.listarPeriodos()).resolves.toEqual({
      periodos: [{ id: 1 }, { id: 2 }]
    });
  });
});
