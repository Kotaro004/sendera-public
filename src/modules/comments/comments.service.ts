import { prisma } from '../../lib/prisma';
import { forbidden, notFound } from '../../lib/errors';
import { paginatedResponse, type Pagination } from '../../lib/pagination';

// Comentarios en quedadas (Fase 4). Texto corto (máx. 500 caracteres,
// validado con Zod en comments.schemas.ts).

export async function listComments(meetupId: string, pagination: Pagination) {
  const meetup = await prisma.meetup.findUnique({ where: { id: meetupId } });
  if (!meetup) {
    throw notFound('Quedada no encontrada');
  }
  const where = { meetupId };
  const [data, total] = await Promise.all([
    prisma.comment.findMany({
      where,
      orderBy: { createdAt: 'asc' },
      skip: pagination.skip,
      take: pagination.limit,
      include: { user: { select: { id: true, name: true } } },
    }),
    prisma.comment.count({ where }),
  ]);
  return paginatedResponse(data, pagination, total);
}

export async function createComment(meetupId: string, userId: string, text: string) {
  const meetup = await prisma.meetup.findUnique({ where: { id: meetupId } });
  if (!meetup) {
    throw notFound('Quedada no encontrada');
  }
  return prisma.comment.create({
    data: { meetupId, userId, text },
    include: { user: { select: { id: true, name: true } } },
  });
}

export async function deleteComment(
  meetupId: string,
  commentId: string,
  user: { id: string; role: string },
) {
  const comment = await prisma.comment.findUnique({ where: { id: commentId } });
  if (!comment || comment.meetupId !== meetupId) {
    throw notFound('Comentario no encontrado');
  }
  if (comment.userId !== user.id && user.role !== 'ADMIN') {
    throw forbidden('Solo el autor del comentario o un admin puede borrarlo');
  }
  await prisma.comment.delete({ where: { id: commentId } });
  return { deleted: true };
}
