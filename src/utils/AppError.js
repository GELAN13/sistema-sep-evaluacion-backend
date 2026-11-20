class AppError extends Error {
  constructor(statusCode, mensaje, codigo = 'ERROR') {
    super(mensaje);
    this.name = 'AppError';
    this.statusCode = statusCode;
    this.codigo = codigo;
    this.esOperacional = true;
  }
}

module.exports = { AppError };
