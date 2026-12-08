import type { NextFunction, Request, Response } from 'express';
import { prisma } from '../../lib/prisma';
import { notFound } from '../../lib/errors';
import { parsePagination } from '../../lib/pagination';
import * as favoritesService from '../favorites/favorites.service';
import * as meetupsService from '../meetups/meetups.service';
import { listMyRegistrations } from '../registrations/registrations.service';

function requireUser(req: Request) {
  if (!req.user) {
    throw notFound('No autenticado');
  }
  return req.user;
}

// Mi perfil (Fase 4): sin el hash de la contraseña.
export async function myProfileHandler(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const user = requireUser(req);
    const profile = await prisma.user.findUnique({
      where: { id: user.id },
      select: { id: true, name: true, email: true, role: true, createdAt: true },
    });
    if (!profile) {
      throw notFound('Usuario no encontrado');
    }
    res.json(profile);
  } catch (err) {
    next(err);
  }
}

// Quedadas que organizo yo.
export async function myMeetupsHandler(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const user = requireUser(req);
    const meetups = await meetupsService.listMyMeetups(
      user.id,
      parsePagination(req.query as Record<string, unknown>),
    );
    res.json(meetups);
  } catch (err) {
    next(err);
  }
}

// Mis inscripciones, con su quedada y ruta.
// Filtros (Fase 4): ?dateFrom=&dateTo=&status=, con paginación.
export async function myRegistrationsHandler(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const user = requireUser(req);
    const registrations = await listMyRegistrations(
      user.id,
      {
        dateFrom: typeof req.query.dateFrom === 'string' ? req.query.dateFrom : undefined,
        dateTo: typeof req.query.dateTo === 'string' ? req.query.dateTo : undefined,
        status: typeof req.query.status === 'string' ? req.query.status : undefined,
      },
      parsePagination(req.query as Record<string, unknown>),
    );
    res.json(registrations);
  } catch (err) {
    next(err);
  }
}

// Mis rutas favoritas.
export async function myFavoritesHandler(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const user = requireUser(req);
    const favorites = await favoritesService.listMyFavorites(user.id);
    res.json(favorites);
  } catch (err) {
    next(err);
  }
}
