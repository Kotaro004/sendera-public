import { prisma } from '../../lib/prisma';
import { PUBLIC_USER_SELECT } from '../../lib/username';
import { forbidden, notFound } from '../../lib/errors';
import { paginatedResponse, type Pagination } from '../../lib/pagination';

// Comentarios en quedadas y en rutas. Texto corto (máx. 500
// caracteres, validado con Zod). Cada comentario cuelga de una
// quedada o de una ruta, nunca de las dos.

export type CommentTarget = { meetupId: string } | { routeId: string };

async function assertTargetExists(target: CommentTarget) {
  if ('meetupId' in target) {
    const meetup = await prisma.meetup.findUnique({
      where: { id: target.meetupId },
      select: { id: true, organizerId: true, route: { select: { title: true } } },
    });
    if (!meetup) throw notFound('Quedada no encontrada');
    return { ownerId: meetup.organizerId, title: meetup.route.title, meetupId: meetup.id as string | null };
  }
  const route = await prisma.route.findUnique({
    where: { id: target.routeId },
    select: { id: true, createdById: true, title: true },
  });
  if (!route) throw notFound('Ruta no encontrada');
  return { ownerId: route.createdById, title: route.title, meetupId: null as string | null };
}

function shape<T extends { likes: { userId: string }[] }>(comment: T, viewerId?: string) {
  const { likes, ...rest } = comment;
  return {
    ...rest,
    likeCount: likes.length,
    likedByMe: !!viewerId && likes.some((l) => l.userId === viewerId),
  };
}

const COMMENT_INCLUDE = {
  user: { select: PUBLIC_USER_SELECT },
  likes: { select: { userId: true } },
} as const;

export async function listComments(target: CommentTarget, pagination: Pagination, viewerId?: string) {
  await assertTargetExists(target);
  const where = 'meetupId' in target ? { meetupId: target.meetupId } : { routeId: target.routeId };
  const [data, total] = await Promise.all([
    prisma.comment.findMany({
      where,
      orderBy: { createdAt: 'asc' },
      skip: pagination.skip,
      take: pagination.limit,
      include: COMMENT_INCLUDE,
    }),
    prisma.comment.count({ where }),
  ]);
  return paginatedResponse(data.map((c) => shape(c, viewerId)), pagination, total);
}

export async function createComment(target: CommentTarget, userId: string, text: string) {
  const info = await assertTargetExists(target);
  const comment = await prisma.comment.create({
    data: { ...target, userId, text: text.trim() },
    include: COMMENT_INCLUDE,
  });
  // Aviso en la app al organizador/creador si comenta otra persona.
  if (info.ownerId !== userId) {
    const author = comment.user.username ? `@${comment.user.username}` : comment.user.name;
    await prisma.notification.create({
      data: {
        userId: info.ownerId,
        type: 'COMMENT',
        title: 'Nuevo comentario',
        titleCa: 'Nou comentari',
        message: `${author} ha comentado en «${info.title}».`,
        messageCa: `${author} ha comentat a «${info.title}».`,
        meetupId: info.meetupId,
      },
    }).catch(() => undefined);
  }
  return shape(comment, userId);
}

async function findInTarget(target: CommentTarget, commentId: string) {
  const comment = await prisma.comment.findUnique({ where: { id: commentId } });
  const matches = comment && ('meetupId' in target
    ? comment.meetupId === target.meetupId
    : comment.routeId === target.routeId);
  if (!comment || !matches) {
    throw notFound('Comentario no encontrado');
  }
  return comment;
}

export async function deleteComment(
  target: CommentTarget,
  commentId: string,
  user: { id: string; role: string },
) {
  const comment = await findInTarget(target, commentId);
  if (comment.userId !== user.id && user.role !== 'ADMIN') {
    throw forbidden('Solo el autor del comentario o un admin puede borrarlo');
  }
  await prisma.comment.delete({ where: { id: commentId } });
  return { deleted: true };
}

/** Me gusta: alterna (pone si no estaba, quita si estaba). */
export async function toggleCommentLike(target: CommentTarget, commentId: string, userId: string) {
  await findInTarget(target, commentId);
  const existing = await prisma.commentLike.findUnique({
    where: { commentId_userId: { commentId, userId } },
  });
  if (existing) {
    await prisma.commentLike.delete({ where: { id: existing.id } });
  } else {
    await prisma.commentLike.create({ data: { commentId, userId } });
  }
  const likeCount = await prisma.commentLike.count({ where: { commentId } });
  return { likeCount, likedByMe: !existing };
}
