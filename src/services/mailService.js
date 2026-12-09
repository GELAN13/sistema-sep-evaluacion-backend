const nodemailer = require('nodemailer');
const db = require('../config/db');
const env = require('../config/env');

let transporte = null;
let inicializando = null;

/** Crea el transporte de correo según MAIL_MODE. */
const crearTransporte = async () => {
  const opcionesComunes = {
    connectionTimeout: 15000,
    greetingTimeout: 15000,
    socketTimeout: 30000
  };

  if (env.mail.mode === 'smtp') {
    return nodemailer.createTransport({
      ...opcionesComunes,
      host: env.mail.host,
      port: env.mail.port,
      secure: env.mail.secure,
      auth: env.mail.user ? { user: env.mail.user, pass: env.mail.pass } : undefined
    });
  }

  if (env.mail.mode === 'ethereal') {
    const cuenta = await nodemailer.createTestAccount();
    console.log(`[CORREO] Cuenta Ethereal creada: ${cuenta.user}`);
    return nodemailer.createTransport({
      ...opcionesComunes,
      host: cuenta.smtp.host,
      port: cuenta.smtp.port,
      secure: cuenta.smtp.secure,
      auth: { user: cuenta.user, pass: cuenta.pass }
    });
  }

  return null;
};

/** Reutiliza el transporte de correo ya creado. */
const obtenerTransporte = async () => {
  if (transporte) return transporte;
  if (!inicializando) {
    inicializando = crearTransporte().then((creado) => {
      transporte = creado;
      return creado;
    });
  }
  return inicializando;
};

/** Guarda el correo en la tabla de seguimiento. */
const guardarRegistro = async ({ destinatario, asunto, cuerpo, estado, error = null }) => {
  try {
    await db.query(
      `INSERT INTO correos (destinatario, asunto, cuerpo, modo, estado, error)
       VALUES (?,?,?,?,?,?)`,
      [destinatario, asunto.slice(0, 200), cuerpo, env.mail.mode, estado, error]
    );
  } catch (err) {
    console.error('[CORREO] No se pudo guardar el registro:', err.message);
  }
};

/** Envía un correo y registra su estado. */
const enviar = async ({ destinatario, asunto, html, texto }) => {
  const cuerpoTexto = texto || html.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
  let estado = 'SIMULADO';
  let error = null;
  let previewUrl = null;

  try {
    if (env.mail.mode === 'console') {
      console.log('\n[CORREO SIMULADO]');
      console.log(`  Para: ${destinatario}`);
      console.log(`  Asunto: ${asunto}`);
      console.log(`  ---\n${cuerpoTexto}\n  ---\n`);
    } else {
      const cliente = await obtenerTransporte();
      const info = await cliente.sendMail({
        from: env.mail.from,
        to: destinatario,
        subject: asunto,
        html: html || `<p>${cuerpoTexto}</p>`,
        text: cuerpoTexto
      });
      estado = 'ENVIADO';
      if (env.mail.mode === 'ethereal') {
        previewUrl = nodemailer.getTestMessageUrl(info) || null;
        console.log(`[CORREO] Previsualización: ${previewUrl}`);
      }
    }
  } catch (err) {
    estado = 'ERROR';
    error = err.message;
    console.error(`[CORREO] Error al enviar a ${destinatario}: ${err.message}`);
  }

  await guardarRegistro({ destinatario, asunto, cuerpo: cuerpoTexto, estado, error });
  return { estado, error, previewUrl };
};

const plantilla = (titulo, contenido, pie = '') => `
  <div style="font-family:Segoe UI,Arial,sans-serif;background:#f4f5f7;padding:28px">
    <div style="max-width:620px;margin:0 auto;background:#fff;border-radius:12px;overflow:hidden;border:1px solid #e1e4e8">
      <div style="background:#7a1c33;color:#fff;padding:22px 28px">
        <p style="margin:0;font-size:12px;letter-spacing:.12em;text-transform:uppercase;opacity:.85">
          Secretaría de Educación de Veracruz
        </p>
        <h1 style="margin:6px 0 0;font-size:21px">${titulo}</h1>
      </div>
      <div style="padding:24px 28px;color:#1f2933;font-size:14px;line-height:1.6">
        ${contenido}
      </div>
      <div style="padding:16px 28px;background:#faf5ec;color:#5b6770;font-size:12px">
        ${pie || 'Sistema de Evaluación Diagnóstica para Instituciones de Educación Superior · SEV Veracruz'}
      </div>
    </div>
  </div>
`;

/** Escapa texto dinámico antes de insertarlo en una plantilla HTML. */
const escaparHtml = (valor) =>
  String(valor ?? '').replace(/[&<>"']/g, (caracter) => {
    const entidades = {
      '&': '&amp;',
      '<': '&lt;',
      '>': '&gt;',
      '"': '&quot;',
      "'": '&#39;'
    };
    return entidades[caracter];
  });

/** Genera el bloque HTML con las credenciales de acceso. */
const credenciales = (email, password) => `
  <table style="border-collapse:collapse;margin:14px 0;width:100%">
    <tr><td style="padding:8px 12px;background:#fbf3f5;border:1px solid #ecd6dc"><strong>Correo</strong></td>
        <td style="padding:8px 12px;border:1px solid #ecd6dc">${escaparHtml(email)}</td></tr>
    <tr><td style="padding:8px 12px;background:#fbf3f5;border:1px solid #ecd6dc"><strong>Contraseña temporal</strong></td>
        <td style="padding:8px 12px;border:1px solid #ecd6dc;font-family:Consolas,monospace;font-size:16px">${escaparHtml(password)}</td></tr>
  </table>
`;

/** Notifica al solicitante que su solicitud fue recibida. */
const correoSolicitudRecibida = async ({ solicitud, institucion, subsistema }) => {
  const asunto = `Solicitud de acceso recibida · ${solicitud.folio}`;
  const html = plantilla(
    'Solicitud recibida',
    `<p>Hola <strong>${escaparHtml(solicitud.titulo)} ${escaparHtml(solicitud.nombre_completo)}</strong>:</p>
     <p>Recibimos tu solicitud de acceso como responsable de
     <strong>${escaparHtml(institucion)}</strong> (${escaparHtml(subsistema)}).</p>
     <p>El administrador de accesos de la SEV revisará el documento de validación que adjuntaste.
     Cuando sea aprobada recibirás un correo con tus credenciales de acceso.</p>
     <p><strong>Folio:</strong> ${escaparHtml(solicitud.folio)}</p>`
  );
  return enviar({ destinatario: solicitud.email, asunto, html });
};

/** Envía las credenciales cuando se aprueba el acceso. */
const correoAccesoAprobado = async ({ usuario, password, institucion, subsistema }) => {
  const asunto = 'Acceso aprobado al Sistema de Evaluación IES';
  const html = plantilla(
    'Acceso aprobado',
    `<p>Hola <strong>${escaparHtml(usuario.titulo)} ${escaparHtml(usuario.nombre_completo)}</strong>:</p>
     <p>Tu registro como responsable de <strong>${escaparHtml(institucion)}</strong> (${escaparHtml(subsistema)})
     fue verificado y aprobado.</p>
     ${credenciales(usuario.email, password)}
     <p>Ingresa en <a href="${env.appUrl}/login">${env.appUrl}/login</a>.
     Por seguridad, el sistema te pedirá cambiar la contraseña temporal al iniciar sesión.</p>`
  );
  return enviar({ destinatario: usuario.email, asunto, html });
};

/** Notifica el rechazo de una solicitud. */
const correoSolicitudRechazada = async ({ solicitud, institucion, motivo }) => {
  const asunto = `Solicitud de acceso ${solicitud.folio} · requiere corrección`;
  const html = plantilla(
    'Solicitud no aprobada',
    `<p>Hola <strong>${escaparHtml(solicitud.titulo)} ${escaparHtml(solicitud.nombre_completo)}</strong>:</p>
     <p>La solicitud para <strong>${escaparHtml(institucion)}</strong> no fue aprobada en esta revisión.</p>
     <p><strong>Motivo:</strong> ${escaparHtml(motivo)}</p>
     <p>Puedes corregir la información y registrar una nueva solicitud.</p>`
  );
  return enviar({ destinatario: solicitud.email, asunto, html });
};

/** Envía la contraseña temporal de restablecimiento. */
const correoRestablecimiento = async ({ usuario, password }) => {
  const asunto = 'Restablecimiento de contraseña · Sistema de Evaluación IES';
  const html = plantilla(
    'Nueva contraseña temporal',
    `<p>Hola <strong>${escaparHtml(usuario.titulo || '')} ${escaparHtml(usuario.nombre_completo)}</strong>:</p>
     <p>El administrador de la SEV restableció tu acceso. Utiliza las siguientes credenciales:</p>
     ${credenciales(usuario.email, password)}
     <p>Al ingresar se te pedirá establecer una nueva contraseña.</p>`
  );
  return enviar({ destinatario: usuario.email, asunto, html });
};

/** Notifica la autorización de una reapertura. */
const correoReaperturaAutorizada = async ({ usuario, institucion, periodo }) => {
  const asunto = `Reapertura autorizada · ${periodo}`;
  const html = plantilla(
    'Tu cuestionario fue reabierto',
    `<p>Hola <strong>${escaparHtml(usuario?.titulo || '')} ${escaparHtml(usuario?.nombre_completo || 'responsable')}</strong>:</p>
     <p>La SEV autorizó la reapertura del cuestionario de <strong>${escaparHtml(institucion)}</strong>
     correspondiente al periodo <strong>${escaparHtml(periodo)}</strong>.</p>
     <p>Ingresa al portal, corrige las respuestas necesarias y vuelve a cerrar la evaluación.
     Al confirmar el cierre, el cuestionario quedará nuevamente inmutable.</p>`
  );
  return enviar({ destinatario: usuario.email, asunto, html });
};

/** Avisa a los administradores de una nueva solicitud. */
const correoNuevaSolicitudAdmin = async ({ admins, solicitud, institucion, subsistema }) => {
  const asunto = `Nueva solicitud de acceso · ${solicitud.folio}`;
  const html = plantilla(
    'Nueva solicitud de acceso',
    `<p>Se recibió una solicitud de acceso pendiente de revisión:</p>
     <ul>
       <li><strong>Folio:</strong> ${escaparHtml(solicitud.folio)}</li>
       <li><strong>Responsable:</strong> ${escaparHtml(solicitud.titulo)} ${escaparHtml(solicitud.nombre_completo)}</li>
       <li><strong>Institución:</strong> ${escaparHtml(institucion)} (${escaparHtml(subsistema)})</li>
       <li><strong>Correo:</strong> ${escaparHtml(solicitud.email)}</li>
     </ul>
     <p>Revisa el documento de validación en el módulo de solicitudes.</p>`
  );
  return Promise.all(
    admins.map((admin) => enviar({ destinatario: admin.email, asunto, html }))
  );
};

/** Confirma al usuario que su solicitud de recuperación fue recibida. */
const correoSolicitudRecuperacionRecibida = async ({ usuario, solicitud }) => {
  const asunto = `Solicitud de recuperación recibida · ${solicitud.folio}`;
  const html = plantilla(
    'Solicitud de recuperación recibida',
    `<p>Hola <strong>${escaparHtml(usuario.titulo || '')} ${escaparHtml(usuario.nombre_completo)}</strong>:</p>
     <p>Recibimos su solicitud para recuperar el acceso a su cuenta.</p>
     <p><strong>Folio de seguimiento:</strong> ${escaparHtml(solicitud.folio)}</p>
     <p><strong>Motivo registrado:</strong> ${escaparHtml(solicitud.motivo)}</p>
     <p>El administrador de accesos de la SEV revisará la solicitud. Si es aprobada,
     recibirá un correo con una contraseña temporal. Al ingresar, el sistema le pedirá
     establecer una nueva contraseña.</p>
     <p>Puede consultar el estado en
     <a href="${env.appUrl}/consulta-recuperacion">${env.appUrl}/consulta-recuperacion</a>.</p>`
  );
  return enviar({ destinatario: usuario.email, asunto, html });
};

/** Envía la contraseña temporal cuando se aprueba una recuperación. */
const correoRecuperacionAprobada = async ({ usuario, password, folio }) => {
  const asunto = `Recuperación aprobada · ${folio}`;
  const html = plantilla(
    'Recuperación de contraseña aprobada',
    `<p>Hola <strong>${escaparHtml(usuario.titulo || '')} ${escaparHtml(usuario.nombre_completo)}</strong>:</p>
     <p>Su solicitud de recuperación <strong>${escaparHtml(folio)}</strong> fue aprobada.
     Utilice las siguientes credenciales temporales:</p>
     ${credenciales(usuario.email, password)}
     <p><strong>Importante:</strong> al ingresar, el sistema le solicitará cambiar esta
     contraseña temporal. Hasta que realice el cambio no podrá utilizar el resto del sistema.</p>
     <p>Ingrese en <a href="${env.appUrl}/login">${env.appUrl}/login</a>.</p>`
  );
  return enviar({ destinatario: usuario.email, asunto, html });
};

/** Notifica el rechazo de una solicitud de recuperación. */
const correoRecuperacionRechazada = async ({ usuario, folio, motivo }) => {
  const asunto = `Solicitud de recuperación ${folio} · no aprobada`;
  const html = plantilla(
    'Solicitud de recuperación no aprobada',
    `<p>Hola <strong>${escaparHtml(usuario.titulo || '')} ${escaparHtml(usuario.nombre_completo)}</strong>:</p>
     <p>Su solicitud de recuperación <strong>${escaparHtml(folio)}</strong> no fue aprobada.</p>
     <p><strong>Motivo:</strong> ${escaparHtml(motivo)}</p>
     <p>Si considera que se trata de un error, comuníquese con el administrador de accesos
     de la Secretaría de Educación de Veracruz.</p>`
  );
  return enviar({ destinatario: usuario.email, asunto, html });
};

/** Avisa a los administradores de una nueva solicitud de recuperación. */
const correoNuevaRecuperacionAdmin = async ({ admins, usuario, solicitud }) => {
  const asunto = `Nueva recuperación de contraseña · ${solicitud.folio}`;
  const html = plantilla(
    'Nueva solicitud de recuperación',
    `<p>Se recibió una solicitud de recuperación de contraseña pendiente de revisión:</p>
     <ul>
       <li><strong>Folio:</strong> ${escaparHtml(solicitud.folio)}</li>
       <li><strong>Usuario:</strong> ${escaparHtml(usuario.titulo || '')} ${escaparHtml(usuario.nombre_completo)}</li>
       <li><strong>Correo:</strong> ${escaparHtml(solicitud.email)}</li>
       <li><strong>Número de empleado / matrícula:</strong> ${escaparHtml(usuario.numero_empleado || 'No registrado')}</li>
       <li><strong>Motivo:</strong> ${escaparHtml(solicitud.motivo)}</li>
     </ul>
     <p>Verifique la identidad del solicitante por los canales institucionales antes de aprobar.</p>
     <p>Revise la solicitud en el módulo de recuperaciones del panel administrativo.</p>`
  );
  return Promise.all(
    admins.map((admin) => enviar({ destinatario: admin.email, asunto, html }))
  );
};

module.exports = {
  enviar,
  correoSolicitudRecibida,
  correoAccesoAprobado,
  correoSolicitudRechazada,
  correoRestablecimiento,
  correoReaperturaAutorizada,
  correoNuevaSolicitudAdmin,
  correoSolicitudRecuperacionRecibida,
  correoRecuperacionAprobada,
  correoRecuperacionRechazada,
  correoNuevaRecuperacionAdmin
};
