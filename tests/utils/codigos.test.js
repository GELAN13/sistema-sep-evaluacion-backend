const {
  generarPasswordTemporal,
  generarFolio,
  nombreSeguroArchivo
} = require('../../src/utils/codigos');

describe('codigos.js - pruebas de caja blanca', () => {
  test('TC-COD-01 generarPasswordTemporal respeta la longitud solicitada', () => {
    expect(generarPasswordTemporal(12)).toHaveLength(12);
    expect(generarPasswordTemporal(10)).toHaveLength(10);
  });

  test('TC-COD-02 generarPasswordTemporal usa solo caracteres sin confusion', () => {
    const permitidos = /^[ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789]+$/;
    expect(generarPasswordTemporal(50)).toMatch(permitidos);
  });

  test('TC-COD-03 generarPasswordTemporal no repite la misma salida', () => {
    expect(generarPasswordTemporal(20)).not.toBe(generarPasswordTemporal(20));
  });

  test('TC-COD-04 generarFolio arma SOL-anio-consecutivo de cuatro digitos', () => {
    const anio = new Date().getFullYear();
    expect(generarFolio(7)).toBe(`SOL-${anio}-0007`);
    expect(generarFolio(1234)).toBe(`SOL-${anio}-1234`);
  });

  test('TC-COD-05 nombreSeguroArchivo reemplaza caracteres no permitidos', () => {
    expect(nombreSeguroArchivo('mi archivo (final).pdf')).toBe('mi_archivo__final_.pdf');
    expect(nombreSeguroArchivo('reporte/../secreto.pdf')).toBe('reporte_.._secreto.pdf');
  });

  test('TC-COD-06 nombreSeguroArchivo usa valor por defecto y recorta a 120', () => {
    expect(nombreSeguroArchivo(null)).toBe('documento');
    expect(nombreSeguroArchivo('x'.repeat(200))).toHaveLength(120);
  });
});
