import { prisma } from '../../lib/prisma';
import { PUBLIC_USER_SELECT } from '../../lib/username';
import { badRequest, forbidden, notFound } from '../../lib/errors';
import { deleteUploadedFile } from '../../middlewares/upload';
import { isSafeUploadUrl } from '../../lib/photoUrl';

// Galería de fotos de una quedada, subida por los usuarios.
// Disco local (/uploads/...): en Render free es efímero y las fotos
// se pierden al redesplegar; asumido (Sendera es portfolio).

export const MAX_PHOTOS_PER_MEETUP = 60;
export const MAX_PHOTOS_PER_USER = 10;

async function assertMeetup(meetupId: string) {
  const meetup = await prisma.meetup.findUnique({
    where: { id: meetupId },
    select: { id: true, organizerId: true, route: { select: { title: true } } },
  });
  if (!meetup) throw notFound('Quedada no encontrada');
  return meetup;
}

export async function listMeetupPhotos(meetupId: string) {
  await assertMeetup(meetupId);
  return prisma.meetupPhoto.findMany({
    where: { meetupId },
    orderBy: { createdAt: 'desc' },
    include: { user: { select: PUBLIC_USER_SELECT } },
  });
}

export async function addMeetupPhoto(
  meetupId: string,
  user: { id: string; role: string },
  imageUrl: string,
  caption?: string,
) {
  const userId = user.id;
  // Solo archivos subidos con nombre seguro (lo genera multer);
  // nada de URL externas ni traversal en la galería de quedada.
  if (!isSafeUploadUrl(imageUrl)) {
    throw badRequest('La foto debe ser una subida (/uploads/<nombre>)');
  }
  const meetup = await assertMeetup(meetupId);
  // ITV bloque 2: solo sube fotos quien tiene plaza CONFIRMADA en
  // la quedada, su organizador o un ADMIN. Lista de espera,
  // canceladas y cuentas sin inscripción: 403.
  if (meetup.organizerId !== userId && user.role !== 'ADMIN') {
    const registration = await prisma.registration.findUnique({
      where: { meetupId_userId: { meetupId, userId } },
      select: { status: true },
    });
    if (registration?.status !== 'CONFIRMADA') {
      throw forbidden('Solo quien tiene plaza confirmada en la quedada puede subir fotos');
    }
  }
  const [total, mine] = await Promise.all([
    prisma.meetupPhoto.count({ where: { meetupId } }),
    prisma.meetupPhoto.count({ where: { meetupId, userId } }),
  ]);
  if (total >= MAX_PHOTOS_PER_MEETUP) {
    throw badRequest(`Máximo ${MAX_PHOTOS_PER_MEETUP} fotos por quedada`);
  }
  if (mine >= MAX_PHOTOS_PER_USER) {
    throw badRequest(`Máximo ${MAX_PHOTOS_PER_USER} fotos por persona en una quedada`);
  }
  const photo = await prisma.meetupPhoto.create({
    data: { meetupId, userId, imageUrl, caption: caption?.trim() || null },
    include: { user: { select: PUBLIC_USER_SELECT } },
  });
  if (meetup.organizerId !== userId) {
    const author = photo.user.username ? `@${photo.user.username}` : photo.user.name;
    await prisma.notification.create({
      data: {
        userId: meetup.organizerId,
        type: 'PHOTO',
        title: 'Nueva foto en tu quedada',
        titleCa: 'Nova foto a la teva trobada',
        message: `${author} ha subido una foto a «${meetup.route.title}».`,
        messageCa: `${author} ha pujat una foto a «${meetup.route.title}».`,
        meetupId,
      },
    }).catch(() => undefined);
  }
  return photo;
}

export async function deleteMeetupPhoto(
  meetupId: string,
  photoId: string,
  user: { id: string; role: string },
) {
  const meetup = await assertMeetup(meetupId);
  const photo = await prisma.meetupPhoto.findFirst({ where: { id: photoId, meetupId } });
  if (!photo) throw notFound('Foto no encontrada');
  if (photo.userId !== user.id && meetup.organizerId !== user.id && user.role !== 'ADMIN') {
    throw forbidden('Solo quien subió la foto, el organizador o un admin puede borrarla');
  }
  await prisma.meetupPhoto.delete({ where: { id: photoId } });
  await deleteUploadedFile(photo.imageUrl);
  return { deleted: true };
}
