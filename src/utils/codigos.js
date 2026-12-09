const crypto = require('crypto');

const SIN_CONFUSION = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789';

/** Genera una contraseña temporal legible y segura. */
const generarPasswordTemporal = (longitud = 10) => {
  let resultado = '';
  for (let i = 0; i < longitud; i += 1) {
    resultado += SIN_CONFUSION[crypto.randomInt(0, SIN_CONFUSION.length)];
  }
  return resultado;
};

/** Genera el folio de una solicitud de acceso. */
const generarFolio = (consecutivo) => {
  const anio = new Date().getFullYear();
  return `SOL-${anio}-${String(consecutivo).padStart(4, '0')}`;
};

/** Genera el folio de una solicitud de recuperación de contraseña. */
const generarFolioRecuperacion = (consecutivo) => {
  const anio = new Date().getFullYear();
  return `REC-${anio}-${String(consecutivo).padStart(4, '0')}`;
};

/** Nombre seguro para archivos subidos. */
const nombreSeguroArchivo = (nombreOriginal) =>
  String(nombreOriginal || 'documento')
    .replace(/[^\w.\- ]+/g, '_')
    .replace(/\s+/g, '_')
    .slice(-120);

module.exports = {
  generarPasswordTemporal,
  generarFolio,
  generarFolioRecuperacion,
  nombreSeguroArchivo
};
