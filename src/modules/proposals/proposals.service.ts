import type { Prisma } from '@prisma/client';
import { prisma } from '../../lib/prisma';
import { PUBLIC_USER_SELECT } from '../../lib/username';
import { badRequest, conflict, forbidden, notFound } from '../../lib/errors';
import { createProposalNotification } from '../notifications/notifications.service';
import type { CreateProposalInput } from './proposals.schemas';

type MeetupRow = {
  id: string;
  status: string;
  dateTime: Date;
  organizerId: string;
};

/**
 * Bloquea la fila de la quedada dentro de la transacción
 * (SELECT ... FOR UPDATE), igual que en las inscripciones: así la
 * creación de propuestas, los votos y la resolución no se pisan
 * entre sí ni con las inscripciones y cancelaciones.
 */
async function lockMeetup(
  tx: Prisma.TransactionClient,
  meetupId: string,
): Promise<MeetupRow | null> {
  const rows = await tx.$queryRaw<MeetupRow[]>`
    SELECT id, status, "dateTime", "organizerId" FROM "meetups" WHERE id = ${meetupId} FOR UPDATE
  `;
  return rows[0] ?? null;
}

const proposalInclude = {
  proposedBy: { select: PUBLIC_USER_SELECT },
  votes: {
    orderBy: { createdAt: 'asc' },
    select: {
      id: true,
      userId: true,
      vote: true,
      user: { select: PUBLIC_USER_SELECT },
    },
  },
} as const;

type ProposalWithVotes = Prisma.MeetupProposalGetPayload<{ include: typeof proposalInclude }>;

/** Vista de una propuesta para la API: con recuento de votos. */
function toProposalView(p: ProposalWithVotes) {
  const votes = p.votes.filter((v) => p.eligibleUserIds.includes(v.userId));
  return {
    id: p.id,
    meetupId: p.meetupId,
    proposedBy: p.proposedBy,
    proposedDateTime: p.proposedDateTime,
    note: p.note,
    status: p.status,
    eligibleUserIds: p.eligibleUserIds,
    createdAt: p.createdAt,
    resolvedAt: p.resolvedAt,
    votes: votes.map((v) => ({ id: v.id, userId: v.userId, vote: v.vote, user: v.user })),
    yesCount: votes.filter((v) => v.vote).length,
    noCount: votes.filter((v) => !v.vote).length,
    votedCount: votes.length,
    eligibleCount: p.eligibleUserIds.length,
  };
}

/**
 * Resolución automática de una propuesta abierta (v0.7.0): cuando
 * todos los votantes elegibles han votado, la mayoría decide.
 * - SÍ > NO: se ACEPTA y la fecha de la quedada cambia a la
 *   propuesta, en la misma transacción.
 * - SÍ <= NO (o no queda ningún votante): se RECHAZA.
 * En ambos casos se notifica en la app a todos los inscritos
 * (CONFIRMADA y LISTA_ESPERA). Devuelve null si no se resuelve.
 * Debe llamarse dentro de una transacción con la quedada bloqueada.
 */
async function maybeResolveProposal(
  tx: Prisma.TransactionClient,
  proposalId: string,
) {
  const proposal = await tx.meetupProposal.findUnique({
    where: { id: proposalId },
    include: proposalInclude,
  });
  if (!proposal || proposal.status !== 'ABIERTA') {
    return null;
  }
  const votes = proposal.votes.filter((v) => proposal.eligibleUserIds.includes(v.userId));
  if (votes.length < proposal.eligibleUserIds.length) {
    return null; // Aún faltan votos.
  }
  const yes = votes.filter((v) => v.vote).length;
  const no = votes.length - yes;
  const accepted = proposal.eligibleUserIds.length > 0 && yes > no;

  const meetup = await tx.meetup.findUnique({
    where: { id: proposal.meetupId },
    include: { route: { select: { title: true } } },
  });
  if (!meetup) {
    return null;
  }
  const updated = await tx.meetupProposal.update({
    where: { id: proposal.id },
    data: { status: accepted ? 'ACEPTADA' : 'RECHAZADA', resolvedAt: new Date() },
    include: proposalInclude,
  });
  if (accepted) {
    await tx.meetup.update({
      where: { id: proposal.meetupId },
      data: { dateTime: proposal.proposedDateTime },
    });
  }
  // Notificación a todos los inscritos en ese momento.
  const inscribed = await tx.registration.findMany({
    where: { meetupId: proposal.meetupId, status: { in: ['CONFIRMADA', 'LISTA_ESPERA'] } },
    select: { userId: true },
  });
  for (const r of inscribed) {
    await createProposalNotification(
      tx,
      r.userId,
      proposal.meetupId,
      meetup.route.title,
      meetup.dateTime,
      proposal.proposedDateTime,
      accepted,
    );
  }
  return { accepted, proposal: toProposalView(updated) };
}

/**
 * Crea una propuesta de cambio de día/hora.
 *
 * Reglas (v0.7.0):
 * - Solo un usuario con inscripción CONFIRMADA puede proponer.
 * - La fecha propuesta debe ser futura; no se propone en quedadas
 *   canceladas o ya pasadas.
 * - Solo puede haber UNA propuesta ABIERTA por quedada.
 * - Los votantes son los CONFIRMADA en este momento (conjunto fijo).
 * - El voto del proponente cuenta automáticamente como SÍ.
 * - Si el proponente es el único votante, la propuesta se resuelve
 *   en el acto (mayoría de los que votan: 1 a 0).
 */
export async function createProposal(
  meetupId: string,
  userId: string,
  input: CreateProposalInput,
) {
  return prisma.$transaction(async (tx) => {
    const meetup = await lockMeetup(tx, meetupId);
    if (!meetup) {
      throw notFound('Quedada no encontrada');
    }
    if (meetup.status === 'CANCELADA' || meetup.dateTime <= new Date()) {
      throw badRequest('No se puede proponer un cambio en una quedada cancelada o ya realizada');
    }
    const registration = await tx.registration.findUnique({
      where: { meetupId_userId: { meetupId, userId } },
    });
    if (!registration || registration.status !== 'CONFIRMADA') {
      throw forbidden('Solo quien tiene plaza confirmada puede proponer un cambio de fecha');
    }
    const proposedDateTime = new Date(input.proposedDateTime);
    if (Number.isNaN(proposedDateTime.getTime())) {
      throw badRequest('proposedDateTime inválida');
    }
    if (proposedDateTime <= new Date()) {
      throw badRequest('La fecha propuesta debe ser futura');
    }
    const open = await tx.meetupProposal.findFirst({
      where: { meetupId, status: 'ABIERTA' },
    });
    if (open) {
      throw conflict('Ya hay una propuesta abierta para esta quedada', 'PROPOSAL_ALREADY_OPEN');
    }
    const confirmed = await tx.registration.findMany({
      where: { meetupId, status: 'CONFIRMADA' },
      select: { userId: true },
    });
    const created = await tx.meetupProposal.create({
      data: {
        meetupId,
        proposedById: userId,
        proposedDateTime,
        note: input.note?.trim() ? input.note.trim() : undefined,
        eligibleUserIds: confirmed.map((r) => r.userId),
        votes: { create: { userId, vote: true } },
      },
      include: proposalInclude,
    });
    const resolved = await maybeResolveProposal(tx, created.id);
    if (resolved) {
      return resolved.proposal;
    }
    return toProposalView(created);
  });
}

/** Lista las propuestas de una quedada (las ven los inscritos, el organizador y ADMIN). */
export async function listProposals(
  meetupId: string,
  user: { id: string; role: string },
) {
  const meetup = await prisma.meetup.findUnique({ where: { id: meetupId } });
  if (!meetup) {
    throw notFound('Quedada no encontrada');
  }
  const canSee =
    meetup.organizerId === user.id ||
    user.role === 'ADMIN' ||
    (await prisma.registration.findFirst({
      where: { meetupId, userId: user.id, status: { not: 'CANCELADA' } },
    })) !== null;
  if (!canSee) {
    throw forbidden('No tienes permiso para ver las propuestas de esta quedada');
  }
  const proposals = await prisma.meetupProposal.findMany({
    where: { meetupId },
    orderBy: { createdAt: 'desc' },
    include: proposalInclude,
  });
  return proposals.map(toProposalView);
}

/**
 * Vota en una propuesta abierta (SÍ = true, NO = false). El voto se
 * puede cambiar mientras la propuesta siga abierta. Tras votar se
 * re-evalúa la resolución por mayoría.
 */
export async function voteProposal(
  meetupId: string,
  proposalId: string,
  userId: string,
  vote: boolean,
) {
  return prisma.$transaction(async (tx) => {
    const meetup = await lockMeetup(tx, meetupId);
    if (!meetup) {
      throw notFound('Quedada no encontrada');
    }
    const proposal = await tx.meetupProposal.findUnique({
      where: { id: proposalId },
      include: proposalInclude,
    });
    if (!proposal || proposal.meetupId !== meetupId) {
      throw notFound('Propuesta no encontrada');
    }
    if (proposal.status !== 'ABIERTA') {
      throw badRequest('La propuesta ya está cerrada');
    }
    if (!proposal.eligibleUserIds.includes(userId)) {
      throw forbidden('Solo pueden votar quienes tenían plaza confirmada al crear la propuesta');
    }
    await tx.proposalVote.upsert({
      where: { proposalId_userId: { proposalId, userId } },
      update: { vote },
      create: { proposalId, userId, vote },
    });
    const resolved = await maybeResolveProposal(tx, proposalId);
    if (resolved) {
      return resolved.proposal;
    }
    const fresh = await tx.meetupProposal.findUnique({
      where: { id: proposalId },
      include: proposalInclude,
    });
    if (!fresh) {
      throw notFound('Propuesta no encontrada');
    }
    return toProposalView(fresh);
  });
}

/**
 * Cancela una propuesta abierta. Solo quien la propuso, el
 * organizador de la quedada o un ADMIN.
 */
export async function cancelProposal(
  meetupId: string,
  proposalId: string,
  user: { id: string; role: string },
) {
  return prisma.$transaction(async (tx) => {
    const meetup = await lockMeetup(tx, meetupId);
    if (!meetup) {
      throw notFound('Quedada no encontrada');
    }
    const proposal = await tx.meetupProposal.findUnique({
      where: { id: proposalId },
      include: proposalInclude,
    });
    if (!proposal || proposal.meetupId !== meetupId) {
      throw notFound('Propuesta no encontrada');
    }
    if (proposal.status !== 'ABIERTA') {
      throw badRequest('La propuesta ya está cerrada');
    }
    if (
      proposal.proposedById !== user.id &&
      meetup.organizerId !== user.id &&
      user.role !== 'ADMIN'
    ) {
      throw forbidden('Solo quien propuso, el organizador o un admin puede cancelar la propuesta');
    }
    const updated = await tx.meetupProposal.update({
      where: { id: proposal.id },
      data: { status: 'CANCELADA', resolvedAt: new Date() },
      include: proposalInclude,
    });
    return toProposalView(updated);
  });
}

/**
 * Cuando un votante cancela su inscripción mientras hay una propuesta
 * abierta, se borra su voto y se le saca del conjunto de votantes,
 * y se re-evalúa la resolución con los que quedan. Se llama desde
 * cancelRegistration, dentro de su transacción (quedada bloqueada).
 */
export async function handleVoterCancellation(
  tx: Prisma.TransactionClient,
  meetupId: string,
  userId: string,
) {
  const open = await tx.meetupProposal.findMany({
    where: { meetupId, status: 'ABIERTA' },
    select: { id: true, eligibleUserIds: true },
  });
  for (const proposal of open) {
    if (!proposal.eligibleUserIds.includes(userId)) {
      continue;
    }
    await tx.proposalVote.deleteMany({
      where: { proposalId: proposal.id, userId },
    });
    await tx.meetupProposal.update({
      where: { id: proposal.id },
      data: { eligibleUserIds: proposal.eligibleUserIds.filter((id) => id !== userId) },
    });
    await maybeResolveProposal(tx, proposal.id);
  }
}

/**
 * Al cancelar una quedada, sus propuestas abiertas se cancelan
 * también (ya no tienen sentido). Se llama desde cancelMeetup,
 * dentro de su transacción.
 */
export async function cancelOpenProposals(
  tx: Prisma.TransactionClient,
  meetupId: string,
) {
  await tx.meetupProposal.updateMany({
    where: { meetupId, status: 'ABIERTA' },
    data: { status: 'CANCELADA', resolvedAt: new Date() },
  });
}
