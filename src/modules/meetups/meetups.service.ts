import { prisma } from '../../lib/prisma';
import { PUBLIC_USER_SELECT } from '../../lib/username';
import { badRequest, forbidden, notFound } from '../../lib/errors';
import { paginatedResponse, type Pagination } from '../../lib/pagination';
import { promoteWaitlist, publicPromoted } from '../registrations/registrations.service';
import { cancelOpenProposals } from '../proposals/proposals.service';
import type { CreateMeetupInput, UpdateMeetupInput } from './meetups.schemas';

export type MeetupFilters = {
  zone?: string;
  difficulty?: string;
  dateFrom?: string;
  dateTo?: string;
  status?: string;
  q?: string;
};

export async function listMeetups(filters: MeetupFilters, pagination: Pagination) {
  const where: Record<string, unknown> = {
    ...(filters.status ? { status: filters.status } : {}),
    ...(filters.dateFrom || filters.dateTo
      ? {
          dateTime: {
            ...(filters.dateFrom ? { gte: new Date(filters.dateFrom) } : {}),
            ...(filters.dateTo ? { lte: new Date(filters.dateTo) } : {}),
          },
        }
      : {}),
    ...(filters.zone || filters.difficulty
      ? {
          route: {
            ...(filters.zone ? { zone: filters.zone } : {}),
            ...(filters.difficulty ? { difficulty: filters.difficulty } : {}),
          },
        }
      : {}),
    // Búsqueda de texto (Fase 3): título de la ruta, punto de
    // encuentro o descripción de la quedada, insensible a
    // mayúsculas. Se combina con los filtros (AND).
    ...(filters.q
      ? {
          OR: [
            { route: { title: { contains: filters.q, mode: 'insensitive' } } },
            { meetingPoint: { contains: filters.q, mode: 'insensitive' } },
            { description: { contains: filters.q, mode: 'insensitive' } },
          ],
        }
      : {}),
  };
  const [data, total] = await Promise.all([
    prisma.meetup.findMany({
      where,
      orderBy: { dateTime: 'asc' },
      skip: pagination.skip,
      take: pagination.limit,
      include: {
        route: { select: { id: true, title: true, zone: true, difficulty: true } },
        organizer: { select: PUBLIC_USER_SELECT },
        // Conteo público: confirmadas + lista de espera; las
        // canceladas no cuentan ni se exponen (ITV bloque 2).
        _count: {
          select: {
            registrations: { where: { status: { in: ['CONFIRMADA', 'LISTA_ESPERA'] } } },
          },
        },
      },
    }),
    prisma.meetup.count({ where }),
  ]);
  return paginatedResponse(data, pagination, total);
}

export async function createMeetup(input: CreateMeetupInput, organizerId: string) {
  const route = await prisma.route.findUnique({ where: { id: input.routeId } });
  if (!route) {
    throw notFound('Ruta no encontrada');
  }
  const dateTime = new Date(input.dateTime);
  if (Number.isNaN(dateTime.getTime())) {
    throw badRequest('dateTime inválida');
  }
  if (dateTime <= new Date()) {
    throw badRequest('La quedada debe ser en el futuro');
  }
  return prisma.meetup.create({
    data: {
      routeId: input.routeId,
      organizerId,
      dateTime,
      meetingPoint: input.meetingPoint,
      totalSpots: input.totalSpots,
      description: input.description,
      descriptionCa: input.descriptionCa,
      ...(input.cancelCutoffHours !== undefined ? { cancelCutoffHours: input.cancelCutoffHours } : {}),
    },
    include: {
      route: { select: { id: true, title: true, zone: true } },
      organizer: { select: PUBLIC_USER_SELECT },
    },
  });
}

/**
 * Detalle de quedada (ITV bloque 2): la vista pública solo lleva
 * asistentes CONFIRMADA (nombre/username/avatar) y conteos. Las
 * inscripciones en lista de espera o canceladas solo las ve el
 * organizador de la quedada, un ADMIN o la propia persona (su
 * inscripción, para que el frontend sepa su estado). `viewer` es
 * el usuario autenticado si lo hay (optionalAuth en la ruta).
 */
export async function getMeetupById(
  id: string,
  viewer?: { id: string; role: string } | null,
) {
  const meetup = await prisma.meetup.findUnique({
    where: { id },
    include: {
      route: true,
      organizer: { select: PUBLIC_USER_SELECT },
      registrations: {
        orderBy: { createdAt: 'asc' },
        select: {
          id: true,
          userId: true,
          status: true,
          attendanceConfirmed: true,
          createdAt: true,
          // Nunca el email: solo campos públicos del usuario.
          user: { select: PUBLIC_USER_SELECT },
        },
      },
    },
  });
  if (!meetup) {
    return null;
  }
  const canSeeAll = !!viewer && (viewer.id === meetup.organizerId || viewer.role === 'ADMIN');
  const registrations = canSeeAll
    ? meetup.registrations
    : meetup.registrations.filter(
      (r) => r.status === 'CONFIRMADA' || (!!viewer && r.userId === viewer.id),
    );
  // Lista pública de asistentes: inscritos CONFIRMADA con su nombre
  // y si confirmaron asistencia (Fase 4).
  const attendees = meetup.registrations
    .filter((r) => r.status === 'CONFIRMADA')
    .map((r) => ({ userId: r.userId, name: r.user.name, username: r.user.username, avatarUrl: r.user.avatarUrl, attendanceConfirmed: r.attendanceConfirmed }));
  const registrationCounts = {
    confirmed: attendees.length,
    waitlist: meetup.registrations.filter((r) => r.status === 'LISTA_ESPERA').length,
  };
  return { ...meetup, registrations, attendees, registrationCounts };
}

function assertCanManage(
  meetup: { organizerId: string; status: string },
  user: { id: string; role: string },
) {
  if (meetup.organizerId !== user.id && user.role !== 'ADMIN') {
    throw forbidden('Solo el organizador de la quedada o un admin puede hacer esto');
  }
  if (meetup.status === 'CANCELADA') {
    throw badRequest('La quedada ya está cancelada');
  }
}

/**
 * Edita una quedada (solo su organizador o ADMIN).
 * Si se amplían las plazas, se promueve automáticamente a los de
 * lista de espera hasta cubrirlas. Si se reducen por debajo de las
 * confirmadas, las confirmadas se mantienen (no se echa a nadie).
 */
export async function updateMeetup(
  id: string,
  input: UpdateMeetupInput,
  user: { id: string; role: string },
) {
  return prisma.$transaction(async (tx) => {
    const meetup = await tx.meetup.findUnique({ where: { id } });
    if (!meetup) {
      throw notFound('Quedada no encontrada');
    }
    assertCanManage(meetup, user);

    const data: Record<string, unknown> = {};
    if (input.dateTime !== undefined) {
      const dateTime = new Date(input.dateTime);
      if (Number.isNaN(dateTime.getTime())) {
        throw badRequest('dateTime inválida');
      }
      if (dateTime <= new Date()) {
        throw badRequest('La quedada debe ser en el futuro');
      }
      data.dateTime = dateTime;
    }
    if (input.meetingPoint !== undefined) data.meetingPoint = input.meetingPoint;
    if (input.totalSpots !== undefined) data.totalSpots = input.totalSpots;
    if (input.description !== undefined) data.description = input.description;
    if (input.descriptionCa !== undefined) data.descriptionCa = input.descriptionCa;
    if (input.cancelCutoffHours !== undefined) data.cancelCutoffHours = input.cancelCutoffHours;

    await tx.meetup.update({ where: { id }, data });

    // Al ampliar plazas se promociona la lista de espera. Los
    // emails de los promocionados van aparte
    // (`promotedNotifications`, uso interno del controlador para
    // avisarles); la respuesta API solo lleva la vista pública sin
    // email ni nombre (ITV bloque 2).
    let promoted: Awaited<ReturnType<typeof promoteWaitlist>> = [];
    if (input.totalSpots !== undefined && input.totalSpots > meetup.totalSpots) {
      promoted = await promoteWaitlist(tx, id, input.totalSpots);
    }
    const result = await tx.meetup.findUnique({
      where: { id },
      include: {
        route: { select: { id: true, title: true, zone: true } },
        organizer: { select: PUBLIC_USER_SELECT },
        registrations: { select: { id: true, userId: true, status: true } },
      },
    });
    if (!result) {
      throw notFound('Quedada no encontrada');
    }
    return { ...result, promoted: publicPromoted(promoted), promotedNotifications: promoted };
  });
}

/**
 * Cancela una quedada (solo su organizador o ADMIN).
 * Las inscripciones CONFIRMADA y LISTA_ESPERA pasan a CANCELADA.
 */
export async function cancelMeetup(id: string, user: { id: string; role: string }) {
  return prisma.$transaction(async (tx) => {
    const meetup = await tx.meetup.findUnique({ where: { id } });
    if (!meetup) {
      throw notFound('Quedada no encontrada');
    }
    assertCanManage(meetup, user);
    await tx.registration.updateMany({
      where: { meetupId: id, status: { in: ['CONFIRMADA', 'LISTA_ESPERA'] } },
      data: { status: 'CANCELADA' },
    });
    // Las propuestas abiertas de cambio de fecha (v0.7.0) se cancelan
    // también: la quedada ya no se hará.
    await cancelOpenProposals(tx, id);
    return tx.meetup.update({
      where: { id },
      data: { status: 'CANCELADA' },
      include: {
        route: { select: { id: true, title: true, zone: true } },
        organizer: { select: PUBLIC_USER_SELECT },
      },
    });
  });
}

export async function listMyMeetups(userId: string, pagination: Pagination) {
  const where = { organizerId: userId };
  const [data, total] = await Promise.all([
    prisma.meetup.findMany({
      where,
      orderBy: { dateTime: 'asc' },
      skip: pagination.skip,
      take: pagination.limit,
      include: {
        route: { select: { id: true, title: true, zone: true } },
        _count: { select: { registrations: true } },
      },
    }),
    prisma.meetup.count({ where }),
  ]);
  return paginatedResponse(data, pagination, total);
}
