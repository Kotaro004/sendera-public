import fs from 'node:fs';
import path from 'node:path';
import { prisma } from '../../lib/prisma';
import { forbidden, notFound } from '../../lib/errors';
import { paginatedResponse, type Pagination } from '../../lib/pagination';
import type { CreateRouteInput, UpdateRouteInput } from './routes.schemas';

export async function listRoutes(
  filters: { zone?: string; difficulty?: string; q?: string },
  pagination: Pagination,
) {
  const where: Record<string, unknown> = {
    ...(filters.zone ? { zone: filters.zone } : {}),
    ...(filters.difficulty ? { difficulty: filters.difficulty as never } : {}),
    // Búsqueda de texto (Fase 3): título, descripción o zona,
    // insensible a mayúsculas. Se combina con los filtros (AND).
    // Desde v0.6.0 también busca en la descripción y la guía en
    // catalán, para que una búsqueda en catalán encuentre la ruta.
    ...(filters.q
      ? {
          OR: [
            { title: { contains: filters.q, mode: 'insensitive' } },
            { description: { contains: filters.q, mode: 'insensitive' } },
            { descriptionCa: { contains: filters.q, mode: 'insensitive' } },
            { guideCa: { contains: filters.q, mode: 'insensitive' } },
            { zone: { contains: filters.q, mode: 'insensitive' } },
          ],
        }
      : {}),
  };
  const [data, total] = await Promise.all([
    prisma.route.findMany({
      where,
      orderBy: { createdAt: 'desc' },
      skip: pagination.skip,
      take: pagination.limit,
      include: {
        createdBy: { select: { id: true, name: true } },
        _count: { select: { meetups: true, favorites: true, ratings: true } },
      },
    }),
    prisma.route.count({ where }),
  ]);
  return paginatedResponse(data, pagination, total);
}

export async function createRoute(input: CreateRouteInput, createdById: string) {
  return prisma.route.create({
    data: { ...input, createdById },
    include: {
      createdBy: { select: { id: true, name: true } },
    },
  });
}

/**
 * Edición de una ruta (Fase 5). Solo el organizador creador de la
 * ruta o un ADMIN. Solo se actualizan los campos enviados (PATCH
 * parcial); el resto queda como estaba.
 */
export async function updateRoute(
  routeId: string,
  input: UpdateRouteInput,
  user: { id: string; role: string },
) {
  const route = await prisma.route.findUnique({ where: { id: routeId } });
  if (!route) {
    throw notFound('Ruta no encontrada');
  }
  if (route.createdById !== user.id && user.role !== 'ADMIN') {
    throw forbidden('Solo el creador de la ruta o un admin puede editarla');
  }
  return prisma.route.update({
    where: { id: routeId },
    data: { ...input },
    include: {
      createdBy: { select: { id: true, name: true } },
    },
  });
}

/**
 * Foto de portada de una ruta (Fase 4). Solo el organizador creador
 * de la ruta o un ADMIN. Devuelve la ruta con su coverImageUrl.
 */
export async function setRouteCover(
  routeId: string,
  coverImageUrl: string,
  user: { id: string; role: string },
) {
  const route = await prisma.route.findUnique({ where: { id: routeId } });
  if (!route) {
    throw notFound('Ruta no encontrada');
  }
  if (route.createdById !== user.id && user.role !== 'ADMIN') {
    throw forbidden('Solo el creador de la ruta o un admin puede cambiar su foto de portada');
  }
  const updated = await prisma.route.update({
    where: { id: routeId },
    data: { coverImageUrl },
    include: {
      createdBy: { select: { id: true, name: true } },
    },
  });
  // Si la ruta ya tenía portada, se borra el archivo anterior para
  // no acumular fotos huérfanas en disco. Solo se borran archivos
  // bajo /uploads/ (nunca rutas arbitrarias).
  if (route.coverImageUrl && route.coverImageUrl !== coverImageUrl && route.coverImageUrl.startsWith('/uploads/')) {
    const oldFile = path.join(process.cwd(), 'public', 'uploads', route.coverImageUrl.replace('/uploads/', ''));
    await fs.promises.unlink(oldFile).catch(() => undefined);
  }
  return updated;
}

export async function getRouteById(id: string) {
  const [route, ratingAvg] = await Promise.all([
    prisma.route.findUnique({
      where: { id },
      include: {
        createdBy: { select: { id: true, name: true } },
        meetups: {
          orderBy: { dateTime: 'asc' },
          select: { id: true, dateTime: true, meetingPoint: true, totalSpots: true, status: true, cancelCutoffHours: true },
        },
        _count: { select: { favorites: true, ratings: true } },
      },
    }),
    prisma.rating.aggregate({
      where: { routeId: id },
      _avg: { score: true },
    }),
  ]);
  if (!route) {
    return null;
  }
  return { ...route, averageRating: ratingAvg._avg.score };
}
