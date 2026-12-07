jest.mock('../../src/config/minio', () => ({
  cliente: {
    putObject: jest.fn(),
    removeObject: jest.fn(),
    statObject: jest.fn(),
    getObject: jest.fn()
  },
  asegurarBucket: jest.fn().mockResolvedValue(true)
}));
jest.mock('fs', () => ({
  existsSync: jest.fn(),
  statSync: jest.fn(),
  createReadStream: jest.fn()
}));

const fs = require('fs');
const minio = require('../../src/config/minio');
const documentosService = require('../../src/services/documentosService');
const { AppError } = require('../../src/utils/AppError');

const capturarError = async (promesa) => {
  try {
    await promesa;
  } catch (error) {
    return error;
  }
  return null;
};

describe('DocumentosService (MinIO) - pruebas de caja blanca', () => {
  test('TC-DOC-01 construirClave ordena por anio y limpia el folio', () => {
    const anio = new Date().getFullYear();
    const clave = documentosService.construirClave({
      folio: 'SOL-2026-0008',
      nombreOriginal: 'validacion.pdf'
    });
    expect(clave).toMatch(new RegExp(`^solicitudes/${anio}/SOL-2026-0008-[a-f0-9]{12}\\.pdf$`));
  });

  test('TC-DOC-02 construirClave usa .pdf cuando el archivo no tiene extension', () => {
    expect(documentosService.construirClave({ folio: 'SOL-1', nombreOriginal: 'archivo' })).toMatch(/\.pdf$/);
  });

  test('TC-DOC-03 construirClave usa .pdf cuando la extension es demasiado larga', () => {
    const clave = documentosService.construirClave({
      folio: 'SOL-1',
      nombreOriginal: 'archivo.extensiondemasiadolarga'
    });
    expect(clave).toMatch(/\.pdf$/);
  });

  test('TC-DOC-04 subir guarda el documento en el bucket y devuelve la clave', async () => {
    minio.cliente.putObject.mockResolvedValueOnce({});
    const resultado = await documentosService.subir({
      buffer: Buffer.from('contenido'),
      mime: 'application/pdf',
      nombreOriginal: 'validacion.pdf',
      folio: 'SOL-2026-0008'
    });

    expect(resultado.clave).toContain('solicitudes/');
    expect(resultado.tamano).toBe(9);
    expect(minio.cliente.putObject).toHaveBeenCalledWith(
      'bucket-pruebas',
      expect.stringContaining('SOL-2026-0008'),
      expect.any(Buffer),
      9,
      { 'Content-Type': 'application/pdf' }
    );
  });

  test('TC-DOC-05 subir con buffer vacio lanza DOCUMENTO_VACIO', async () => {
    const error = await capturarError(
      documentosService.subir({ buffer: Buffer.alloc(0), mime: 'application/pdf', nombreOriginal: 'a.pdf' })
    );
    expect(error.statusCode).toBe(400);
    expect(error.codigo).toBe('DOCUMENTO_VACIO');
  });

  test('TC-DOC-06 subir con MinIO caido lanza ALMACENAMIENTO_NO_DISPONIBLE', async () => {
    minio.cliente.putObject.mockRejectedValueOnce(new Error('conexion rechazada'));
    const error = await capturarError(
      documentosService.subir({ buffer: Buffer.from('x'), mime: 'application/pdf', nombreOriginal: 'a.pdf' })
    );
    expect(error.statusCode).toBe(503);
    expect(error.codigo).toBe('ALMACENAMIENTO_NO_DISPONIBLE');
  });

  test('TC-DOC-07 eliminar ignora claves fuera de la carpeta solicitudes', async () => {
    await documentosService.eliminar('otra-carpeta/archivo.pdf');
    await documentosService.eliminar(null);
    expect(minio.cliente.removeObject).not.toHaveBeenCalled();
  });

  test('TC-DOC-08 eliminar borra objetos de solicitudes', async () => {
    minio.cliente.removeObject.mockResolvedValueOnce({});
    await documentosService.eliminar('solicitudes/2026/a.pdf');
    expect(minio.cliente.removeObject).toHaveBeenCalledWith('bucket-pruebas', 'solicitudes/2026/a.pdf');
  });

  test('TC-DOC-09 eliminar no interrumpe si MinIO falla', async () => {
    minio.cliente.removeObject.mockRejectedValueOnce(new Error('fallo'));
    await expect(documentosService.eliminar('solicitudes/2026/a.pdf')).resolves.toBeUndefined();
  });

  test('TC-DOC-10 abrir devuelve el flujo desde MinIO', async () => {
    minio.cliente.statObject.mockResolvedValueOnce({ size: 100, metaData: { 'content-type': 'application/pdf' } });
    minio.cliente.getObject.mockResolvedValueOnce('stream-minio');

    const resultado = await documentosService.abrir({
      clave: 'solicitudes/2026/a.pdf',
      nombre: 'a.pdf',
      mime: null
    });

    expect(resultado).toEqual({
      flujo: 'stream-minio',
      tamano: 100,
      nombre: 'a.pdf',
      mime: 'application/pdf'
    });
  });

  test('TC-DOC-11 abrir usa el respaldo local si MinIO falla', async () => {
    minio.cliente.statObject.mockRejectedValueOnce(new Error('sin conexion'));
    fs.existsSync.mockReturnValueOnce(true);
    fs.statSync.mockReturnValueOnce({ size: 55 });
    fs.createReadStream.mockReturnValueOnce('stream-local');

    const resultado = await documentosService.abrir({ clave: 'solicitudes/2026/a.pdf' });

    expect(resultado.flujo).toBe('stream-local');
    expect(resultado.tamano).toBe(55);
    expect(resultado.mime).toBe('application/octet-stream');
  });

  test('TC-DOC-12 abrir documento inexistente lanza DOCUMENTO_NO_ENCONTRADO', async () => {
    const errorNoEncontrado = new Error('no existe');
    errorNoEncontrado.code = 'NoSuchKey';
    minio.cliente.statObject.mockRejectedValueOnce(errorNoEncontrado);
    fs.existsSync.mockReturnValueOnce(false);

    const error = await capturarError(documentosService.abrir({ clave: 'solicitudes/2026/a.pdf' }));
    expect(error.statusCode).toBe(404);
    expect(error.codigo).toBe('DOCUMENTO_NO_ENCONTRADO');
  });

  test('TC-DOC-13 abrir con MinIO no disponible lanza ALMACENAMIENTO_NO_DISPONIBLE', async () => {
    const errorConexion = new Error('conexion rechazada');
    errorConexion.code = 'ECONNREFUSED';
    minio.cliente.statObject.mockRejectedValueOnce(errorConexion);
    fs.existsSync.mockReturnValueOnce(false);

    const error = await capturarError(documentosService.abrir({ clave: 'solicitudes/2026/a.pdf' }));
    expect(error.statusCode).toBe(503);
    expect(error.codigo).toBe('ALMACENAMIENTO_NO_DISPONIBLE');
  });

  test('TC-DOC-14 abrir usa application/octet-stream si no hay mime ni metadatos', async () => {
    minio.cliente.statObject.mockResolvedValueOnce({ size: 10, metaData: {} });
    minio.cliente.getObject.mockResolvedValueOnce('stream');
    const resultado = await documentosService.abrir({ clave: 'solicitudes/2026/a.pdf' });
    expect(resultado.mime).toBe('application/octet-stream');
  });
});
