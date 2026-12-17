// Sendera — perfil público por @usuario. Nunca expone el email.
import { prisma } from '../../lib/prisma';
import { notFound } from '../../lib/errors';
import { normalizeUsername } from '../../lib/username';

export async function getPublicProfile(rawUsername: string) {
  const username = normalizeUsername(rawUsername);
  const user = await prisma.user.findUnique({
    where: { username },
    select: {
      id: true, name: true, username: true, avatarUrl: true, bio: true,
      role: true, createdAt: true,
    },
  });
  if (!user) {
    throw notFound('Usuario no encontrado');
  }
  const now = new Date();
  const [organizedCount, attendedCount, upcomingCount, photosCount, commentsCount, recentMeetups, recentPhotos] =
    await Promise.all([
      prisma.meetup.count({ where: { organizerId: user.id, status: { not: 'CANCELADA' } } }),
      prisma.registration.count({
        where: { userId: user.id, status: 'CONFIRMADA', meetup: { dateTime: { lt: now } } },
      }),
      prisma.registration.count({
        where: { userId: user.id, status: 'CONFIRMADA', meetup: { dateTime: { gte: now } } },
      }),
      prisma.meetupPhoto.count({ where: { userId: user.id } }),
      prisma.comment.count({ where: { userId: user.id } }),
      prisma.meetup.findMany({
        where: { organizerId: user.id, status: { not: 'CANCELADA' } },
        orderBy: { dateTime: 'desc' },
        take: 5,
        select: {
          id: true, dateTime: true, meetingPoint: true, status: true,
          route: { select: { id: true, title: true, zone: true } },
        },
      }),
      prisma.meetupPhoto.findMany({
        where: { userId: user.id },
        orderBy: { createdAt: 'desc' },
        take: 12,
        select: { id: true, imageUrl: true, caption: true, meetupId: true, createdAt: true },
      }),
    ]);
  return {
    ...user,
    stats: { organizedCount, attendedCount, upcomingCount, photosCount, commentsCount },
    recentMeetups,
    recentPhotos,
  };
}
