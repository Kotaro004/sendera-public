// Tests unitarios de la librería de email (Fase 4).
// No tocan la base de datos: usan un transporte mock de nodemailer
// (jsonTransport) o ningún transporte. En el entorno de test no hay
// SMTP configurado, así que el envío sin transporte debe ser no-op.
import nodemailer from 'nodemailer';
import { describe, expect, it } from 'vitest';
import { sendMail, sendPromotionEmail, sendReminderEmail } from '../src/lib/mail';

describe('lib/mail (Fase 4)', () => {
  it('sendMail sin SMTP y sin transporte no envía nada ni falla', async () => {
    const result = await sendMail({ to: 'a@test.local', subject: 'Hola', text: 'Cuerpo' });
    expect(result.sent).toBe(false);
  });

  it('sendMail con un transporte mock envía el correo', async () => {
    const transport = nodemailer.createTransport({ jsonTransport: true });
    const result = await sendMail(
      { to: 'a@test.local', subject: 'Hola', text: 'Cuerpo' },
      transport,
    );
    expect(result.sent).toBe(true);
  });

  it('sendMail con un transporte que falla devuelve sent:false sin lanzar', async () => {
    const failing = {
      sendMail: async () => {
        throw new Error('SMTP caído');
      },
    } as never;
    const result = await sendMail({ to: 'a@test.local', subject: 'Hola', text: 'Cuerpo' }, failing);
    expect(result.sent).toBe(false);
  });

  it('sendPromotionEmail construye el mensaje de promoción', async () => {
    const transport = nodemailer.createTransport({ jsonTransport: true });
    const result = await sendPromotionEmail(
      'aina@test.local',
      'Collserola: Tibidabo - Vallvidrera',
      new Date('2026-12-20T09:00:00.000Z'),
      transport,
    );
    expect(result.sent).toBe(true);
  });

  it('sendReminderEmail construye el recordatorio de quedada', async () => {
    const transport = nodemailer.createTransport({ jsonTransport: true });
    const result = await sendReminderEmail(
      'bruno@test.local',
      'Bruno',
      'Montserrat: Sant Jeroni',
      new Date('2026-12-20T09:00:00.000Z'),
      'Funicular de Sant Joan',
      transport,
    );
    expect(result.sent).toBe(true);
  });
});
