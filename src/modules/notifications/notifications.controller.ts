import type { NextFunction, Request, Response } from 'express';
import { notFound } from '../../lib/errors';
import { parsePagination } from '../../lib/pagination';
import * as notificationsService from './notifications.service';

function requireUser(req: Request) {
  if (!req.user) {
    throw notFound('No autenticado');
  }
  return req.user;
}

// Mis notificaciones, las más recientes primero (paginado).
export async function myNotificationsHandler(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const user = requireUser(req);
    const notifications = await notificationsService.listNotifications(
      user.id,
      parsePagination(req.query as Record<string, unknown>),
    );
    res.json(notifications);
  } catch (err) {
    next(err);
  }
}

// Cuántas notificaciones tengo sin leer.
export async function myUnreadCountHandler(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const user = requireUser(req);
    const unread = await notificationsService.countUnreadNotifications(user.id);
    res.json({ unread });
  } catch (err) {
    next(err);
  }
}

// Marcar una notificación como leída (solo la mía).
export async function markNotificationReadHandler(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const user = requireUser(req);
    const notification = await notificationsService.markNotificationAsRead(user.id, req.params.id);
    res.json(notification);
  } catch (err) {
    next(err);
  }
}
