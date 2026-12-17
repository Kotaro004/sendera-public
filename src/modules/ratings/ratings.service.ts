import { prisma } from '../../lib/prisma';
import { PUBLIC_USER_SELECT } from '../../lib/username';
import { notFound } from '../../lib/errors';
import { paginatedResponse, type Pagination } from '../../lib/pagination';
import type { RateRouteInput } from './ratings.schemas';

export async function rateRoute(userId: string, routeId: string, input: RateRouteInput) {
  const route = await prisma.route.findUnique({ where: { id: routeId } });
  if (!route) {
    throw notFound('Ruta no encontrada');
  }
  // Una valoración por usuario y ruta: si ya existe, se actualiza.
  return prisma.rating.upsert({
    where: { userId_routeId: { userId, routeId } },
    update: { score: input.score, comment: input.comment ?? null },
    create: { userId, routeId, score: input.score, comment: input.comment ?? null },
  });
}

export async function listRatings(routeId: string, pagination: Pagination) {
  const route = await prisma.route.findUnique({ where: { id: routeId } });
  if (!route) {
    throw notFound('Ruta no encontrada');
  }
  const [data, total, avg] = await Promise.all([
    prisma.rating.findMany({
      where: { routeId },
      orderBy: { createdAt: 'desc' },
      skip: pagination.skip,
      take: pagination.limit,
      include: { user: { select: PUBLIC_USER_SELECT } },
    }),
    prisma.rating.count({ where: { routeId } }),
    prisma.rating.aggregate({ where: { routeId }, _avg: { score: true } }),
  ]);
  return {
    ...paginatedResponse(data, pagination, total),
    average: avg._avg.score,
  };
}
