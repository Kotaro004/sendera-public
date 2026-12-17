import { RegistrationStatus, type Prisma } from '@prisma/client';
import { prisma } from '../../lib/prisma';
import { badRequest, conflict, notFound } from '../../lib/errors';
import { paginatedResponse, type Pagination } from '../../lib/pagination';
import { createPromotionNotification } from '../notifications/notifications.service';
import { handleVoterCancellation } from '../proposals/proposals.service';

/**
 * Promocionado de lista de espera, uso INTERNO: lleva el email solo
 * para que el controlador le envíe el aviso fuera de la transacción.
 * Nunca se devuelve tal cual en una respuesta API (ITV bloque 2:
 * quien cancela o amplía plazas no debe ver el email ni el nombre
 * de quien sube de la lista de espera). Para la API, publicPromoted.
 */
export type PromotedInternal = {
  id: string;
  userId: string;
  status: string;
  email?: string;
};

/** Vista pública de un promocionado: id, userId y estado. Nada más. */
export function publicPromoted(promoted: PromotedInternal[]) {
  return promoted.map((p) => ({ id: p.id, userId: p.userId, status: p.status }));
}

type MeetupRow = {
  id: string;
  totalSpots: number;
  status: string;
  dateTime: Date;
  cancelCutoffHours: number;
};

/**
 * Bloquea la fila de la quedada dentro de la transacción
 * (SELECT ... FOR UPDATE). Sin este bloqueo, dos inscripciones
 * concurrentes podrían contar las mismas plazas libres y confirmar
 * a más gente de la cuenta. El bloqueo serializa las inscripciones
 * y cancelaciones de la misma quedada.
 */
async function lockMeetup(
  tx: Prisma.TransactionClient,
  meetupId: string,
): Promise<MeetupRow | null> {
  const rows = await tx.$queryRaw<MeetupRow[]>`
    SELECT id, "totalSpots", status, "dateTime", "cancelCutoffHours" FROM "meetups" WHERE id = ${meetupId} FOR UPDATE
  `;
  return rows[0] ?? null;
}

async function countConfirmed(
  tx: Prisma.TransactionClient,
  meetupId: string,
): Promise<number> {
  return tx.registration.count({
    where: { meetupId, status: 'CONFIRMADA' },
  });
}

/**
 * Promueve en orden de llegada (la más antigua primero) a los de
 * lista de espera mientras haya plazas libres. Debe llamarse dentro
 * de una transacción con la quedada ya bloqueada con FOR UPDATE.
 * Devuelve las inscripciones promovidas. Cada promoción crea además
 * una notificación dentro de la app para la persona promocionada
 * (Fase 3), en la misma transacción.
 */
export async function promoteWaitlist(
  tx: Prisma.TransactionClient,
  meetupId: string,
  totalSpots: number,
) {
  const promoted = [];
  // Datos de la quedada para el texto de la notificación.
  const meetup = await tx.meetup.findUnique({
    where: { id: meetupId },
    include: { route: { select: { title: true } } },
  });
  for (;;) {
    const confirmed = await countConfirmed(tx, meetupId);
    if (confirmed >= totalSpots) {
      break;
    }
    const next = await tx.registration.findFirst({
      where: { meetupId, status: 'LISTA_ESPERA' },
      orderBy: { createdAt: 'asc' },
    });
    if (!next) {
      break;
    }
    const updated = await tx.registration.update({
      where: { id: next.id },
      data: { status: 'CONFIRMADA' },
    });
    promoted.push(updated);
    if (meetup) {
      await createPromotionNotification(
        tx,
        next.userId,
        meetupId,
        meetup.route.title,
        meetup.dateTime,
      );
    }
  }
  // Email de los promocionados (Fase 4): el email se envía fuera de
  // la transacción, desde el controlador, para no hacer red dentro
  // de la transacción. Aquí solo se resuelve el email de cada uno.
  const userIds = [...new Set(promoted.map((p) => p.userId))];
  const users = await tx.user.findMany({
    where: { id: { in: userIds } },
    select: { id: true, email: true },
  });
  const byId = new Map(users.map((u) => [u.id, u]));
  return promoted.map((p): PromotedInternal => ({
    id: p.id,
    userId: p.userId,
    status: p.status,
    email: byId.get(p.userId)?.email,
  }));
}

/**
 * Inscripción con control de plazas, en transacción y con la quedada
 * bloqueada (SELECT ... FOR UPDATE).
 *
 * Reglas:
 * - La quedada debe existir y estar ABIERTA.
 * - Un usuario no puede inscribirse dos veces (único por meetupId+userId,
 *   y además se comprueba aquí para dar un error legible).
 * - Las plazas se cuentan solo con inscripciones CONFIRMADA.
 *   Si no quedan plazas, la inscripción entra en LISTA_ESPERA.
 * - La cancelación es un cambio de estado, no un borrado.
 */
export async function registerToMeetup(meetupId: string, userId: string) {
  return prisma.$transaction(async (tx) => {
    const meetup = await lockMeetup(tx, meetupId);
    if (!meetup) {
      throw notFound('Quedada no encontrada');
    }
    if (meetup.status !== 'ABIERTA') {
      throw badRequest('La quedada no está abierta a inscripciones');
    }

    const existing = await tx.registration.findUnique({
      where: { meetupId_userId: { meetupId, userId } },
    });
    if (existing && existing.status !== 'CANCELADA') {
      throw conflict('Ya estás inscrito en esta quedada', 'ALREADY_REGISTERED');
    }

    const confirmedCount = await countConfirmed(tx, meetupId);
    const status = confirmedCount < meetup.totalSpots ? 'CONFIRMADA' : 'LISTA_ESPERA';

    if (existing) {
      // Re-inscripción tras una cancelación previa.
      return tx.registration.update({
        where: { id: existing.id },
        data: { status },
      });
    }

    return tx.registration.create({
      data: { meetupId, userId, status },
    });
  });
}

/**
 * Cancela la propia inscripción y, si se libera una plaza,
 * promueve automáticamente a la primera persona en lista de espera
 * (en la misma transacción, con la quedada bloqueada).
 * Devuelve la inscripción cancelada y la lista de promovidos.
 *
 * Plazo de cancelación (Fase 3): no se puede cancelar cuando faltan
 * menos de `cancelCutoffHours` horas para que empiece la quedada
 * (por defecto 24 h). Con 0 se puede cancelar hasta que empiece.
 */
export async function cancelRegistration(meetupId: string, userId: string) {
  const result = await prisma.$transaction(async (tx) => {
    const meetup = await lockMeetup(tx, meetupId);
    if (!meetup) {
      throw notFound('Quedada no encontrada');
    }
    const cutoffAt = new Date(meetup.dateTime.getTime() - meetup.cancelCutoffHours * 60 * 60 * 1000);
    if (new Date() >= cutoffAt) {
      throw badRequest(
        `Ya no se puede cancelar: el plazo de cancelación terminó ${meetup.cancelCutoffHours} h antes de la quedada`,
        'CANCELLATION_CLOSED',
      );
    }
    const existing = await tx.registration.findUnique({
      where: { meetupId_userId: { meetupId, userId } },
    });
    if (!existing || existing.status === 'CANCELADA') {
      throw notFound('Inscripción no encontrada');
    }
    const cancelled = await tx.registration.update({
      where: { id: existing.id },
      data: { status: 'CANCELADA' },
    });
    const promoted = await promoteWaitlist(tx, meetupId, meetup.totalSpots);
    // Si quien cancela votaba en una propuesta abierta de cambio de
    // fecha (v0.7.0), se borra su voto y se re-evalúa la resolución
    // con los votantes que quedan.
    await handleVoterCancellation(tx, meetupId, userId);
    return { cancelled, promoted };
  });
  // `promoted` es la vista pública (sin email ni nombre);
  // `promotedNotifications` es interno, solo para que el
  // controlador avise por email/webhook: no va en la respuesta.
  return {
    ...result.cancelled,
    promoted: publicPromoted(result.promoted),
    promotedNotifications: result.promoted,
  };
}

/**
 * Confirmación de asistencia (Fase 3): el participante confirma
 * que asistirá a la quedada. Solo si su inscripción está CONFIRMADA
 * y la quedada todavía no ha empezado.
 */
export async function confirmAttendance(meetupId: string, userId: string) {
  const registration = await prisma.registration.findUnique({
    where: { meetupId_userId: { meetupId, userId } },
    include: { meetup: { select: { dateTime: true, status: true } } },
  });
  if (!registration || registration.status === 'CANCELADA') {
    throw notFound('Inscripción no encontrada');
  }
  if (registration.status !== 'CONFIRMADA') {
    throw badRequest('Solo puedes confirmar asistencia si tu inscripción está confirmada');
  }
  if (registration.meetup.status === 'CANCELADA') {
    throw badRequest('La quedada está cancelada');
  }
  if (registration.meetup.dateTime <= new Date()) {
    throw badRequest('La quedada ya ha empezado');
  }
  return prisma.registration.update({
    where: { id: registration.id },
    data: { attendanceConfirmed: true },
  });
}

/**
 * Mis inscripciones, con su quedada y ruta (Fase 4: filtros por
 * fecha y estado, combinables con la paginación estándar).
 * dateFrom/dateTo filtran por la fecha de la quedada; status por el
 * estado de la inscripción (CONFIRMADA / LISTA_ESPERA / CANCELADA).
 */
export async function listMyRegistrations(
  userId: string,
  filters: { dateFrom?: string; dateTo?: string; status?: string } = {},
  pagination: Pagination = { page: 1, limit: 20, skip: 0 },
) {
  // Validar antes de llegar a Prisma: un status o una fecha inválidos
  // son 400, no un error 500 del cliente de Prisma.
  if (
    filters.status &&
    !(Object.values(RegistrationStatus) as string[]).includes(filters.status)
  ) {
    throw badRequest('El parámetro status no es válido (CONFIRMADA, LISTA_ESPERA o CANCELADA)');
  }
  if (filters.dateFrom && Number.isNaN(Date.parse(filters.dateFrom))) {
    throw badRequest('El parámetro dateFrom no es una fecha ISO válida');
  }
  if (filters.dateTo && Number.isNaN(Date.parse(filters.dateTo))) {
    throw badRequest('El parámetro dateTo no es una fecha ISO válida');
  }
  const where: Record<string, unknown> = {
    userId,
    ...(filters.status ? { status: filters.status as RegistrationStatus } : {}),
    ...(filters.dateFrom || filters.dateTo
      ? {
          meetup: {
            dateTime: {
              ...(filters.dateFrom ? { gte: new Date(filters.dateFrom) } : {}),
              ...(filters.dateTo ? { lte: new Date(filters.dateTo) } : {}),
            },
          },
        }
      : {}),
  };
  const [data, total] = await Promise.all([
    prisma.registration.findMany({
      where,
      orderBy: { createdAt: 'desc' },
      skip: pagination.skip,
      take: pagination.limit,
      include: {
        meetup: {
          include: {
            route: { select: { id: true, title: true, zone: true } },
          },
        },
      },
    }),
    prisma.registration.count({ where }),
  ]);
  return paginatedResponse(data, pagination, total);
}
