import { prisma } from '../../lib/prisma';
import { badRequest, notFound } from '../../lib/errors';
import { paginatedResponse, type Pagination } from '../../lib/pagination';
import type { ChangeRoleInput } from './admin.schemas';

// Panel de ADMIN (Fase 3). Todas las rutas van protegidas con
// requireAuth + requireRole('ADMIN') en admin.routes.ts.

export async function getStats() {
  const [users, routes, meetups, notifications, unreadNotifications, registrationsByStatus] =
    await Promise.all([
      prisma.user.count(),
      prisma.route.count(),
      prisma.meetup.count(),
      prisma.notification.count(),
      prisma.notification.count({ where: { read: false } }),
      prisma.registration.groupBy({
        by: ['status'],
        _count: { _all: true },
      }),
    ]);
  const byStatus: Record<string, number> = {
    CONFIRMADA: 0,
    LISTA_ESPERA: 0,
    CANCELADA: 0,
  };
  let registrationsTotal = 0;
  for (const row of registrationsByStatus) {
    byStatus[row.status] = row._count._all;
    registrationsTotal += row._count._all;
  }
  return {
    users,
    routes,
    meetups,
    registrations: { total: registrationsTotal, byStatus },
    notifications: { total: notifications, unread: unreadNotifications },
  };
}

const USER_SELECT = {
  id: true,
  name: true,
  email: true,
  role: true,
  createdAt: true,
  updatedAt: true,
} as const;

export async function listUsers(filters: { role?: string }, pagination: Pagination) {
  const where = { ...(filters.role ? { role: filters.role as never } : {}) };
  const [data, total] = await Promise.all([
    prisma.user.findMany({
      where,
      orderBy: { createdAt: 'desc' },
      skip: pagination.skip,
      take: pagination.limit,
      select: USER_SELECT,
    }),
    prisma.user.count({ where }),
  ]);
  return paginatedResponse(data, pagination, total);
}

export async function changeUserRole(
  userId: string,
  input: ChangeRoleInput,
  adminId: string,
) {
  // Un admin no puede cambiarse su propio rol: se quedaría sin
  // acceso al panel y no habría forma de recuperarlo por la API.
  if (userId === adminId) {
    throw badRequest('No puedes cambiar tu propio rol');
  }
  const user = await prisma.user.findUnique({ where: { id: userId } });
  if (!user) {
    throw notFound('Usuario no encontrado');
  }
  return prisma.user.update({
    where: { id: userId },
    // ITV de seguridad: si el rol cambia, tokenVersion sube y los
    // JWT emitidos con el rol anterior dejan de valer al instante
    // (el middleware compara tokenVersion con la BD). Si el rol es
    // el mismo, no se toca la sesión.
    data: {
      role: input.role,
      ...(user.role !== input.role ? { tokenVersion: { increment: 1 } } : {}),
    },
    select: USER_SELECT,
  });
}

export async function deleteRoute(id: string) {
  const route = await prisma.route.findUnique({ where: { id } });
  if (!route) {
    throw notFound('Ruta no encontrada');
  }
  // Borra en cascada sus quedadas, inscripciones, favoritos y
  // valoraciones (onDelete: Cascade en el esquema).
  await prisma.route.delete({ where: { id } });
  return { id, deleted: true };
}

export async function deleteMeetup(id: string) {
  const meetup = await prisma.meetup.findUnique({ where: { id } });
  if (!meetup) {
    throw notFound('Quedada no encontrada');
  }
  // Borra en cascada sus inscripciones (onDelete: Cascade).
  // Las notificaciones que la referencian quedan con meetupId a null.
  await prisma.meetup.delete({ where: { id } });
  return { id, deleted: true };
}
