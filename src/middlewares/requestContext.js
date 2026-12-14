const { AsyncLocalStorage } = require('async_hooks');

// Contexto por petición: permite que la auditoría registre IP y user-agent sin
// tener que pasarlos manualmente por cada controlador y servicio.
const almacen = new AsyncLocalStorage();

const ejecutarConContexto = (req, res, next) => {
  almacen.run(
    {
      ip: req.ip,
      userAgent: req.get('user-agent')
    },
    next
  );
};

const contextoActual = () => almacen.getStore() || {};

/** IP y user-agent listos para columnas de auditoría. */
const contextoAuditoria = () => {
  const { ip, userAgent } = contextoActual();
  return {
    ip: ip ? String(ip).slice(0, 45) : null,
    userAgent: userAgent ? String(userAgent).slice(0, 255) : null
  };
};

module.exports = { ejecutarConContexto, contextoActual, contextoAuditoria };
