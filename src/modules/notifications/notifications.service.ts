import type { Prisma } from '@prisma/client';
import { prisma } from '../../lib/prisma';
import { notFound } from '../../lib/errors';
import { paginatedResponse, type Pagination } from '../../lib/pagination';

// Notificaciones dentro de la app (Fase 3). Por ahora solo se crea
// una al promocionar de lista de espera a CONFIRMADA (type PROMOTED).

export async function createPromotionNotification(
  tx: Prisma.TransactionClient,
  userId: string,
  meetupId: string,
  routeTitle: string,
  dateTime: Date,
) {
  return tx.notification.create({
    data: {
      userId,
      type: 'PROMOTED',
      title: `¡Tienes plaza en ${routeTitle}!`,
      message:
        `Se ha liberado una plaza en la quedada de ${routeTitle} ` +
        `(${dateTime.toLocaleString('es-ES')}) y tu inscripción ha pasado ` +
        `de la lista de espera a confirmada.`,
      // Versión en catalán (v0.6.0): la API devuelve ambos idiomas
      // y el frontend muestra el catalán cuando el idioma es ca.
      titleCa: `Tens plaça a ${routeTitle}!`,
      messageCa:
        `S'ha alliberat una plaça a la trobada de ${routeTitle} ` +
        `(${dateTime.toLocaleString('ca-ES')}) i la teva inscripció ha passat ` +
        `de la llista d'espera a confirmada.`,
      meetupId,
    },
  });
}

export async function listNotifications(userId: string, pagination: Pagination) {
  const where = { userId };
  const [data, total] = await Promise.all([
    prisma.notification.findMany({
      where,
      orderBy: { createdAt: 'desc' },
      skip: pagination.skip,
      take: pagination.limit,
      include: {
        meetup: {
          select: {
            id: true,
            dateTime: true,
            status: true,
            route: { select: { id: true, title: true } },
          },
        },
      },
    }),
    prisma.notification.count({ where }),
  ]);
  return paginatedResponse(data, pagination, total);
}

export async function countUnreadNotifications(userId: string): Promise<number> {
  return prisma.notification.count({ where: { userId, read: false } });
}

export async function markNotificationAsRead(userId: string, id: string) {
  const updated = await prisma.notification.updateMany({
    where: { id, userId },
    data: { read: true },
  });
  if (updated.count === 0) {
    throw notFound('Notificación no encontrada');
  }
  return prisma.notification.findUnique({ where: { id } });
}
