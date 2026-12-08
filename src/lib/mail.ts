// Sendera — envío opcional de emails (Fase 4).
//
// Patrón igual que los webhooks de HookRelay (lib/webhooks.ts):
// si el SMTP no está configurado, no se envía nada y nunca falla.
// Si está configurado, los errores de envío se tragan y solo se
// registran en desarrollo: un email nunca debe romper el flujo
// principal (inscripción, promoción o recordatorio).
//
// Se usa nodemailer. En los tests se puede inyectar un transporte
// (por ejemplo jsonTransport) en vez del real.
import nodemailer from 'nodemailer';
import type { Transporter } from 'nodemailer';
import { config } from '../config/env';

export type MailMessage = {
  to: string;
  subject: string;
  text: string;
  html?: string;
};

let transporter: Transporter | null = null;

export function isMailConfigured(): boolean {
  return Boolean(config.smtpHost && config.smtpFrom);
}

function getTransporter(): Transporter | null {
  if (!isMailConfigured()) {
    return null;
  }
  if (!transporter) {
    transporter = nodemailer.createTransport({
      host: config.smtpHost,
      port: config.smtpPort,
      // Puerto 465 = TLS implícito; el resto (587, 25) usa STARTTLS.
      secure: config.smtpPort === 465,
      auth:
        config.smtpUser && config.smtpPass
          ? { user: config.smtpUser, pass: config.smtpPass }
          : undefined,
    });
  }
  return transporter;
}

/**
 * Envía un email. Devuelve { sent: true } si se envió y
 * { sent: false } si no hay SMTP configurado o el envío falló.
 * Nunca lanza: un email no puede romper la operación que lo pide.
 */
export async function sendMail(
  message: MailMessage,
  transport?: Transporter,
): Promise<{ sent: boolean }> {
  const t = transport ?? getTransporter();
  if (!t) {
    return { sent: false };
  }
  try {
    await t.sendMail({
      from: config.smtpFrom ?? 'Sendera <no-reply@sendera.local>',
      to: message.to,
      subject: message.subject,
      text: message.text,
      html: message.html,
    });
    return { sent: true };
  } catch (err) {
    if (config.nodeEnv !== 'production') {
      console.warn('[mail] no se pudo enviar el email a', message.to, err);
    }
    return { sent: false };
  }
}

export type MailLanguage = 'es' | 'ca';

// Los emails se envían en español por defecto: el idioma del usuario
// no está guardado en el servidor (vive en el localStorage del
// navegador), así que quien llama pasa 'ca' solo cuando conoce la
// preferencia del destinatario. Las plantillas existen en los dos
// idiomas (v0.6.0).

export async function sendPromotionEmail(
  to: string,
  routeTitle: string,
  dateTime: Date,
  transport?: Transporter,
  lang: MailLanguage = 'es',
): Promise<{ sent: boolean }> {
  if (lang === 'ca') {
    return sendMail(
      {
        to,
        subject: `Tens plaça a ${routeTitle}!`,
        text:
          `Bones notícies! S'ha alliberat una plaça a la trobada de ${routeTitle} ` +
          `(${dateTime.toLocaleString('ca-ES')}) i la teva inscripció ha passat de la llista ` +
          `d'espera a confirmada.\n\nEns veiem a la ruta.\n\n— Sendera`,
      },
      transport,
    );
  }
  return sendMail(
    {
      to,
      subject: `¡Tienes plaza en ${routeTitle}!`,
      text:
        `¡Buenas noticias! Se ha liberado una plaza en la quedada de ${routeTitle} ` +
        `(${dateTime.toLocaleString('es-ES')}) y tu inscripción ha pasado de la lista ` +
        `de espera a confirmada.\n\nNos vemos en la ruta.\n\n— Sendera`,
    },
    transport,
  );
}

export async function sendReminderEmail(
  to: string,
  name: string,
  routeTitle: string,
  dateTime: Date,
  meetingPoint: string,
  transport?: Transporter,
  lang: MailLanguage = 'es',
): Promise<{ sent: boolean }> {
  if (lang === 'ca') {
    return sendMail(
      {
        to,
        subject: `Recordatori: ${routeTitle} (${dateTime.toLocaleDateString('ca-ES')})`,
        text:
          `Hola ${name},\n\nEt recordem que demà tens la trobada de ${routeTitle}.\n` +
          `Data: ${dateTime.toLocaleString('ca-ES')}\n` +
          `Punt de trobada: ${meetingPoint}\n\n` +
          `Si no pots venir, cancel·la la teva inscripció des de Sendera per alliberar la plaça.\n\n— Sendera`,
      },
      transport,
    );
  }
  return sendMail(
    {
      to,
      subject: `Recordatorio: ${routeTitle} (${dateTime.toLocaleDateString('es-ES')})`,
      text:
        `Hola ${name},\n\nTe recordamos que mañana tienes la quedada de ${routeTitle}.\n` +
        `Fecha: ${dateTime.toLocaleString('es-ES')}\n` +
        `Punto de encuentro: ${meetingPoint}\n\n` +
        `Si no puedes venir, cancela tu inscripción desde Sendera para liberar la plaza.\n\n— Sendera`,
    },
    transport,
  );
}
