import { prisma } from '../../lib/prisma';
import { PUBLIC_USER_SELECT } from '../../lib/username';
import { notFound } from '../../lib/errors';

export async function addFavorite(userId: string, routeId: string) {
  const route = await prisma.route.findUnique({ where: { id: routeId } });
  if (!route) {
    throw notFound('Ruta no encontrada');
  }
  const existing = await prisma.favorite.findUnique({
    where: { userId_routeId: { userId, routeId } },
  });
  if (existing) {
    return existing;
  }
  try {
    return await prisma.favorite.create({ data: { userId, routeId } });
  } catch {
    // Carrera entre dos peticiones simultáneas: el índice único gana.
    const created = await prisma.favorite.findUnique({
      where: { userId_routeId: { userId, routeId } },
    });
    if (!created) throw new Error('No se pudo añadir el favorito');
    return created;
  }
}

export async function removeFavorite(userId: string, routeId: string): Promise<boolean> {
  const deleted = await prisma.favorite.deleteMany({
    where: { userId, routeId },
  });
  return deleted.count > 0;
}

export async function isFavorite(userId: string, routeId: string): Promise<boolean> {
  const found = await prisma.favorite.findUnique({
    where: { userId_routeId: { userId, routeId } },
    select: { id: true },
  });
  return found !== null;
}

export async function listMyFavorites(userId: string) {
  return prisma.favorite.findMany({
    where: { userId },
    orderBy: { createdAt: 'desc' },
    include: {
      route: {
        include: {
          createdBy: { select: PUBLIC_USER_SELECT },
          _count: { select: { favorites: true, ratings: true } },
        },
      },
    },
  });
}
