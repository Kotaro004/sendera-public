import type { NextFunction, Request, Response } from 'express';
import { notFound } from '../../lib/errors';
import { sendPromotionEmail } from '../../lib/mail';
import { meetupSearchQuerySchema, parseQuery, toPagination } from '../../lib/pagination';
import { emitWebhook } from '../../lib/webhooks';
import * as meetupsService from './meetups.service';

export async function listMeetupsHandler(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const { page, limit, ...filters } =
      parseQuery(meetupSearchQuerySchema, req.query as Record<string, unknown>);
    const meetups = await meetupsService.listMeetups(filters, toPagination({ page, limit }));
    res.json(meetups);
  } catch (err) {
    next(err);
  }
}

export async function createMeetupHandler(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    if (!req.user) {
      throw notFound('No autenticado');
    }
    const meetup = await meetupsService.createMeetup(req.body, req.user.id);
    res.status(201).json(meetup);
  } catch (err) {
    next(err);
  }
}

export async function getMeetupHandler(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const meetup = await meetupsService.getMeetupById(req.params.id, req.user ?? null);
    if (!meetup) {
      throw notFound('Quedada no encontrada');
    }
    res.json(meetup);
  } catch (err) {
    next(err);
  }
}

export async function updateMeetupHandler(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    if (!req.user) {
      throw notFound('No autenticado');
    }
    const { promotedNotifications: promoted, ...meetup } =
      await meetupsService.updateMeetup(req.params.id, req.body, req.user);
    // La respuesta lleva `promoted` sin email ni nombre (ITV
    // bloque 2); los emails quedan solo para avisar a cada uno.
    res.json(meetup);
    // Si al ampliar plazas se promocionó a alguien, se le notifica
    // por webhook y por email (Fase 4), igual que al cancelar.
    // No bloquea la respuesta.
    for (const p of promoted) {
      void emitWebhook({
        type: 'registration.promoted',
        meetupId: req.params.id,
        userId: p.userId,
        status: 'CONFIRMADA',
      });
      if (p.email) {
        const routeTitle = (meetup.route as { title?: string } | undefined)?.title ?? 'la quedada';
        void sendPromotionEmail(p.email, routeTitle, meetup.dateTime);
      }
    }
  } catch (err) {
    next(err);
  }
}

export async function cancelMeetupHandler(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    if (!req.user) {
      throw notFound('No autenticado');
    }
    const meetup = await meetupsService.cancelMeetup(req.params.id, req.user);
    res.json(meetup);
    void emitWebhook({
      type: 'meetup.cancelled',
      meetupId: meetup.id,
      organizerId: meetup.organizerId,
    });
  } catch (err) {
    next(err);
  }
}
