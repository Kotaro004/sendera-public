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

  it('sendPromotionEmail en catalán usa la plantilla en catalán (v0.6.0)', async () => {
    const captured: Array<{ subject: string; text: string }> = [];
    const capturing = {
      sendMail: async (msg: { subject: string; text: string }) => {
        captured.push(msg);
        return { messageId: 'test' };
      },
    } as never;
    const result = await sendPromotionEmail(
      'aina@test.local',
      'Collserola: Tibidabo - Vallvidrera',
      new Date('2026-12-20T09:00:00.000Z'),
      capturing,
      'ca',
    );
    expect(result.sent).toBe(true);
    expect(captured).toHaveLength(1);
    expect(captured[0].subject).toBe('Tens plaça a Collserola: Tibidabo - Vallvidrera!');
    expect(captured[0].text).toContain("llista d'espera");
    expect(captured[0].text).not.toContain('lista de espera');
  });

  it('sendReminderEmail en catalán usa la plantilla en catalán (v0.6.0)', async () => {
    const captured: Array<{ subject: string; text: string }> = [];
    const capturing = {
      sendMail: async (msg: { subject: string; text: string }) => {
        captured.push(msg);
        return { messageId: 'test' };
      },
    } as never;
    const result = await sendReminderEmail(
      'bruno@test.local',
      'Bruno',
      'Montserrat: Sant Jeroni',
      new Date('2026-12-20T09:00:00.000Z'),
      'Funicular de Sant Joan',
      capturing,
      'ca',
    );
    expect(result.sent).toBe(true);
    expect(captured).toHaveLength(1);
    expect(captured[0].subject).toContain('Recordatori:');
    expect(captured[0].text).toContain('demà tens la trobada');
    expect(captured[0].text).toContain('Punt de trobada: Funicular de Sant Joan');
  });

  it('sendPromotionEmail sin idioma sigue en español por defecto', async () => {
    const captured: Array<{ subject: string; text: string }> = [];
    const capturing = {
      sendMail: async (msg: { subject: string; text: string }) => {
        captured.push(msg);
        return { messageId: 'test' };
      },
    } as never;
    await sendPromotionEmail(
      'aina@test.local',
      'Collserola: Tibidabo - Vallvidrera',
      new Date('2026-12-20T09:00:00.000Z'),
      capturing,
    );
    expect(captured[0].subject).toBe('¡Tienes plaza en Collserola: Tibidabo - Vallvidrera!');
  });
});
