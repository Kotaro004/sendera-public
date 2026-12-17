import type { NextFunction, Request, Response } from 'express';
import { prisma } from '../../lib/prisma';
import { conflict, notFound } from '../../lib/errors';
import { deleteUploadedFile, verifyUploadedImage } from '../../middlewares/upload';
import type { UpdateProfileInput } from './me.schemas';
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
      select: { id: true, name: true, username: true, avatarUrl: true, bio: true, email: true, role: true, createdAt: true },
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

const PROFILE_SELECT = {
  id: true, name: true, username: true, avatarUrl: true, bio: true,
  email: true, role: true, createdAt: true,
} as const;

// Editar mi perfil público: nombre, @usuario y bio.
export async function updateProfileHandler(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const user = requireUser(req);
    const input = req.body as UpdateProfileInput;
    if (input.username) {
      const taken = await prisma.user.findUnique({ where: { username: input.username }, select: { id: true } });
      if (taken && taken.id !== user.id) {
        throw conflict('Ese nombre de usuario ya está en uso', 'USERNAME_TAKEN');
      }
    }
    const profile = await prisma.user.update({
      where: { id: user.id },
      data: {
        ...(input.name !== undefined ? { name: input.name } : {}),
        ...(input.username !== undefined ? { username: input.username } : {}),
        ...(input.bio !== undefined ? { bio: input.bio || null } : {}),
      },
      select: PROFILE_SELECT,
    });
    res.json(profile);
  } catch (err) {
    next(err);
  }
}

// Subir mi avatar (campo `avatar`, jpeg/png/webp, máx. 2 MB).
export async function uploadAvatarHandler(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const user = requireUser(req);
    if (!req.file) {
      res.status(400).json({ error: { code: 'BAD_REQUEST', message: 'Falta la imagen en el campo avatar' } });
      return;
    }
    await verifyUploadedImage(req.file);
    const before = await prisma.user.findUnique({ where: { id: user.id }, select: { avatarUrl: true } });
    const profile = await prisma.user.update({
      where: { id: user.id },
      data: { avatarUrl: `/uploads/${req.file.filename}` },
      select: PROFILE_SELECT,
    });
    if (before?.avatarUrl && before.avatarUrl !== profile.avatarUrl) {
      await deleteUploadedFile(before.avatarUrl);
    }
    res.json(profile);
  } catch (err) {
    if (req.file) await deleteUploadedFile(`/uploads/${req.file.filename}`);
    next(err);
  }
}

export async function deleteAvatarHandler(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const user = requireUser(req);
    const before = await prisma.user.findUnique({ where: { id: user.id }, select: { avatarUrl: true } });
    const profile = await prisma.user.update({
      where: { id: user.id },
      data: { avatarUrl: null },
      select: PROFILE_SELECT,
    });
    await deleteUploadedFile(before?.avatarUrl);
    res.json(profile);
  } catch (err) {
    next(err);
  }
}
