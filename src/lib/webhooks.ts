// Sendera — emisión opcional de webhooks (HookRelay).
//
// Si HOOKRELAY_URL no está configurada, no hace nada y nunca falla.
// Los webhooks nunca deben romper el flujo principal: cualquier error
// de red se traga aquí y se registra en consola en desarrollo.
// Un consumidor típico (HookRelay) puede reenviar el evento a otros
// servicios: creación/cancelación/promoción de inscripción y
// cancelación de quedada.
import { config } from '../config/env';

export type WebhookEvent =
  | { type: 'registration.created'; meetupId: string; userId: string; status: string }
  | { type: 'registration.cancelled'; meetupId: string; userId: string; status: string }
  | { type: 'registration.promoted'; meetupId: string; userId: string; status: string }
  | { type: 'meetup.cancelled'; meetupId: string; organizerId: string };

export async function emitWebhook(event: WebhookEvent): Promise<void> {
  const url = config.hookrelayUrl;
  if (!url) {
    return;
  }
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 3000);
    try {
      await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...event, service: 'sendera', at: new Date().toISOString() }),
        signal: controller.signal,
      });
    } finally {
      clearTimeout(timer);
    }
  } catch (err) {
    if (config.nodeEnv !== 'production') {
      console.warn('[webhook] no se pudo emitir el evento', event.type, err);
    }
  }
}
