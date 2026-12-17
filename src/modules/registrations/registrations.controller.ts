import type { NextFunction, Request, Response } from 'express';
import { notFound } from '../../lib/errors';
import { sendPromotionEmail } from '../../lib/mail';
import { emitWebhook } from '../../lib/webhooks';
import * as registrationsService from './registrations.service';
import * as meetupsService from '../meetups/meetups.service';

/**
 * Notifica por email a los promocionados de lista de espera.
 * Se llama después de responder, sin bloquear. Si el SMTP no está
 * configurado, sendPromotionEmail no hace nada (Fase 4).
 */
async function notifyPromotedByEmail(
  meetupId: string,
  promoted: { userId: string; email?: string }[],
): Promise<void> {
  const withEmail = promoted.filter((p) => p.email);
  if (withEmail.length === 0) {
    return;
  }
  try {
    const meetup = await meetupsService.getMeetupById(meetupId);
    if (!meetup) {
      return;
    }
    for (const p of withEmail) {
      void sendPromotionEmail(p.email as string, meetup.route.title, meetup.dateTime);
    }
  } catch {
    // El email nunca rompe nada: si falla, solo queda sin enviar.
  }
}

export async function registerHandler(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    if (!req.user) {
      throw notFound('No autenticado');
    }
    const registration = await registrationsService.registerToMeetup(req.params.meetupId, req.user.id);
    res.status(201).json(registration);
    // Webhook opcional (HookRelay): no bloquea la respuesta.
    void emitWebhook({
      type: 'registration.created',
      meetupId: req.params.meetupId,
      userId: req.user.id,
      status: registration.status,
    });
  } catch (err) {
    next(err);
  }
}

export async function cancelHandler(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    if (!req.user) {
      throw notFound('No autenticado');
    }
    const { promotedNotifications, ...registration } =
      await registrationsService.cancelRegistration(req.params.meetupId, req.user.id);
    // La respuesta lleva `promoted` sin email ni nombre (ITV
    // bloque 2); los emails quedan solo para avisar a cada uno.
    res.json(registration);
    // Webhooks opcionales: cancelación y cada promoción de lista de espera.
    void emitWebhook({
      type: 'registration.cancelled',
      meetupId: req.params.meetupId,
      userId: req.user.id,
      status: 'CANCELADA',
    });
    for (const p of registration.promoted) {
      void emitWebhook({
        type: 'registration.promoted',
        meetupId: req.params.meetupId,
        userId: p.userId,
        status: 'CONFIRMADA',
      });
    }
    // Email opcional de promoción (Fase 4): no bloquea la respuesta.
    void notifyPromotedByEmail(req.params.meetupId, promotedNotifications);
  } catch (err) {
    next(err);
  }
}

// Confirmar asistencia a una quedada (Fase 3).
export async function confirmHandler(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    if (!req.user) {
      throw notFound('No autenticado');
    }
    const registration = await registrationsService.confirmAttendance(req.params.meetupId, req.user.id);
    res.json(registration);
  } catch (err) {
    next(err);
  }
}
