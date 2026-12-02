/**
 * Prueba el envío de correo con el modo configurado en backend/.env.
 *
 * Uso:
 *   npm run mail:test -- destinatario@dominio.mx
 *
 * - console:  imprime el correo y lo guarda en la tabla correos.
 * - ethereal: crea una cuenta gratuita de prueba y muestra una URL de vista previa.
 * - smtp:     envía al buzón real usando SMTP_HOST, SMTP_USER y SMTP_PASS.
 */
const mail = require('../src/services/mailService');
const env = require('../src/config/env');

const destinatario = process.argv[2];

if (!destinatario) {
  console.error('Uso: npm run mail:test -- destinatario@dominio.mx');
  process.exit(1);
}

(async () => {
  console.log(`[CORREO] Modo configurado: ${env.mail.mode}`);
  console.log(`[CORREO] Remitente: ${env.mail.from}`);
  console.log(`[CORREO] Destinatario: ${destinatario}\n`);

  const resultado = await mail.enviar({
    destinatario,
    asunto: 'Prueba de correo · Sistema de Evaluación IES SEV',
    html: `
      <p>Este es un correo de prueba del <strong>Sistema de Evaluación Institucional</strong>
      de la Secretaría de Educación de Veracruz.</p>
      <p>Si recibes este mensaje, la configuración de correo funciona correctamente.</p>
      <p>Fecha: ${new Date().toLocaleString('es-MX')}</p>
    `
  });

  if (resultado.estado === 'ERROR') {
    console.error(`\n[ERROR] El correo no pudo enviarse: ${resultado.error}`);
    console.error('        Revisa MAIL_MODE y las variables SMTP_* en backend/.env.');
    process.exitCode = 1;
    return;
  }

  if (resultado.estado === 'SIMULADO') {
    console.log('\n[OK] Correo simulado. Revisa la consola del backend y la tabla "correos".');
    console.log('     No se envía a un buzón real en modo console.');
  } else {
    console.log('\n[OK] Correo aceptado por el servidor SMTP.');
  }

  if (resultado.previewUrl) {
    console.log(`[VISTA PREVIA] ${resultado.previewUrl}`);
  }
})().catch((error) => {
  console.error('\n[ERROR]', error.message);
  process.exit(1);
});
