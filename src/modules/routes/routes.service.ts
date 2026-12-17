import { prisma } from '../../lib/prisma';
import { isValidPhotoUrl } from '../../lib/photoUrl';
import { deleteUploadedFile } from '../../middlewares/upload';
import { PUBLIC_USER_SELECT } from '../../lib/username';
import { badRequest, forbidden, notFound } from '../../lib/errors';
import { paginatedResponse, type Pagination } from '../../lib/pagination';
import type { CreatePhotoInput, CreateRouteInput, UpdateRouteInput } from './routes.schemas';

/** Máximo de fotos de vistas por ruta (v0.8.0). */
export const MAX_PHOTOS_PER_ROUTE = 5;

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
        createdBy: { select: PUBLIC_USER_SELECT },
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
      createdBy: { select: PUBLIC_USER_SELECT },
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
      createdBy: { select: PUBLIC_USER_SELECT },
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
  if (!isValidPhotoUrl(coverImageUrl)) {
    throw badRequest('La foto debe ser una URL https de Wikimedia Commons o una subida (/uploads/<nombre>)');
  }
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
      createdBy: { select: PUBLIC_USER_SELECT },
    },
  });
  // Si la ruta ya tenía portada, se borra el archivo anterior para
  // no acumular fotos huérfanas en disco. Solo se borran archivos
  // bajo /uploads/ (nunca rutas arbitrarias).
  if (route.coverImageUrl && route.coverImageUrl !== coverImageUrl) {
    await deleteUploadedFile(route.coverImageUrl);
  }
  return updated;
}

export async function getRouteById(id: string) {
  const [route, ratingAvg] = await Promise.all([
    prisma.route.findUnique({
      where: { id },
      include: {
        createdBy: { select: PUBLIC_USER_SELECT },
        meetups: {
          orderBy: { dateTime: 'asc' },
          select: { id: true, dateTime: true, meetingPoint: true, totalSpots: true, status: true, cancelCutoffHours: true },
        },
        // Galería de fotos de las vistas (v0.8.0), en orden de subida.
        photos: { orderBy: { createdAt: 'asc' } },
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

/**
 * Fotos de las vistas de una ruta (v0.8.0). Añadir y borrar solo el
 * organizador creador de la ruta o un ADMIN. Máximo 5 fotos por ruta.
 * imageUrl puede ser una URL https de Wikimedia Commons o un
 * archivo subido (/uploads/<nombre-seguro>); el controlador valida
 * el esquema y aquí se revalida (defensa en profundidad).
 */
export async function addRoutePhoto(
  routeId: string,
  input: CreatePhotoInput,
  user: { id: string; role: string },
) {
  if (!isValidPhotoUrl(input.imageUrl)) {
    throw badRequest('La foto debe ser una URL https de Wikimedia Commons o una subida (/uploads/<nombre>)');
  }
  const route = await prisma.route.findUnique({ where: { id: routeId } });
  if (!route) {
    throw notFound('Ruta no encontrada');
  }
  if (route.createdById !== user.id && user.role !== 'ADMIN') {
    throw forbidden('Solo el creador de la ruta o un admin puede añadir fotos');
  }
  const count = await prisma.routePhoto.count({ where: { routeId } });
  if (count >= MAX_PHOTOS_PER_ROUTE) {
    throw badRequest(`Máximo ${MAX_PHOTOS_PER_ROUTE} fotos por ruta`);
  }
  return prisma.routePhoto.create({ data: { routeId, ...input } });
}

export async function deleteRoutePhoto(
  routeId: string,
  photoId: string,
  user: { id: string; role: string },
) {
  const route = await prisma.route.findUnique({ where: { id: routeId } });
  if (!route) {
    throw notFound('Ruta no encontrada');
  }
  if (route.createdById !== user.id && user.role !== 'ADMIN') {
    throw forbidden('Solo el creador de la ruta o un admin puede borrar fotos');
  }
  const photo = await prisma.routePhoto.findFirst({
    where: { id: photoId, routeId },
  });
  if (!photo) {
    throw notFound('Foto no encontrada');
  }
  await prisma.routePhoto.delete({ where: { id: photoId } });
  // Si era un archivo subido, se borra también de disco para no
  // acumular fotos huérfanas. deleteUploadedFile solo borra dentro
  // de public/uploads/ y rechaza valores con traversal ya guardados.
  await deleteUploadedFile(photo.imageUrl);
}
