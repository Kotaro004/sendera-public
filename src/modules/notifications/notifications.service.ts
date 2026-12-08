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

/**
 * Notificación al resolverse una propuesta de cambio de fecha (v0.7.0).
 * type PROPOSAL_ACCEPTED o PROPOSAL_REJECTED. Se crea una por cada
 * inscrito (CONFIRMADA o LISTA_ESPERA) en la misma transacción que
 * resuelve la propuesta.
 */
export async function createProposalNotification(
  tx: Prisma.TransactionClient,
  userId: string,
  meetupId: string,
  routeTitle: string,
  oldDateTime: Date,
  newDateTime: Date,
  accepted: boolean,
) {
  const oldStr = oldDateTime.toLocaleString('es-ES');
  const newStr = newDateTime.toLocaleString('es-ES');
  const oldStrCa = oldDateTime.toLocaleString('ca-ES');
  const newStrCa = newDateTime.toLocaleString('ca-ES');
  return tx.notification.create({
    data: {
      userId,
      type: accepted ? 'PROPOSAL_ACCEPTED' : 'PROPOSAL_REJECTED',
      title: accepted
        ? `La quedada de ${routeTitle} cambia de fecha`
        : `No cambia la fecha de ${routeTitle}`,
      message: accepted
        ? `La mayoría votó a favor: la quedada de ${routeTitle} pasa del ${oldStr} al ${newStr}.`
        : `La propuesta de cambiar la quedada de ${routeTitle} del ${oldStr} al ${newStr} no tuvo mayoría a favor y la fecha no cambia.`,
      titleCa: accepted
        ? `La trobada de ${routeTitle} canvia de data`
        : `No canvia la data de ${routeTitle}`,
      messageCa: accepted
        ? `La majoria hi va votar a favor: la trobada de ${routeTitle} passa del ${oldStrCa} al ${newStrCa}.`
        : `La proposta de canviar la trobada de ${routeTitle} del ${oldStrCa} al ${newStrCa} no va tenir majoria a favor i la data no canvia.`,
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
