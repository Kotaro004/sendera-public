// Sendera — tests del paquete social: @usuario, validación de
// subida y permisos de comentarios/fotos. Sin BD (Prisma mockeado).
import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('../src/lib/prisma', () => ({
  prisma: {
    user: { findUnique: vi.fn(), findMany: vi.fn(), update: vi.fn() },
    meetup: { findUnique: vi.fn() },
    registration: { findUnique: vi.fn() },
    route: { findUnique: vi.fn() },
    comment: { findUnique: vi.fn(), findMany: vi.fn(), count: vi.fn(), create: vi.fn(), delete: vi.fn() },
    commentLike: { findUnique: vi.fn(), create: vi.fn(), delete: vi.fn(), count: vi.fn() },
    meetupPhoto: { findFirst: vi.fn(), findMany: vi.fn(), count: vi.fn(), create: vi.fn(), delete: vi.fn() },
    notification: { create: vi.fn() },
  },
}));

import { prisma } from '../src/lib/prisma';
import {
  generateUniqueUsername, isValidUsername, normalizeUsername, usernameBase,
} from '../src/lib/username';
import { detectImageType } from '../src/middlewares/upload';
import { registerSchema } from '../src/modules/auth/auth.schemas';
import { updateProfileSchema } from '../src/modules/me/me.schemas';
import { createCommentSchema } from '../src/modules/comments/comments.schemas';
import { deleteComment, toggleCommentLike } from '../src/modules/comments/comments.service';
import { addMeetupPhoto, deleteMeetupPhoto } from '../src/modules/meetupPhotos/meetupPhotos.service';

const mock = (fn: unknown) => fn as ReturnType<typeof vi.fn>;

beforeEach(() => vi.clearAllMocks());

describe('@usuario — formato y generación', () => {
  it('acepta minúsculas, números y guion bajo; rechaza el resto', () => {
    expect(isValidUsername('boris_mitkov')).toBe(true);
    expect(isValidUsername('laia2')).toBe(true);
    expect(isValidUsername('Bo')).toBe(false);
    expect(isValidUsername('_boris')).toBe(false);
    expect(isValidUsername('boris_')).toBe(false);
    expect(isValidUsername('boris mitkov')).toBe(false);
    expect(isValidUsername('admin')).toBe(false);
    expect(isValidUsername('a'.repeat(21))).toBe(false);
  });

  it('normaliza la arroba y las mayúsculas', () => {
    expect(normalizeUsername('  @Boris_Mitkov ')).toBe('boris_mitkov');
  });

  it('genera la base desde el nombre, sin acentos', () => {
    expect(usernameBase('Boris Mitkov')).toBe('boris_mitkov');
    expect(usernameBase('Núria Güell')).toBe('nuria_guell');
    expect(usernameBase('Jo', 'joan.puig@example.com')).toBe('joan_puig');
  });

  it('si la base está ocupada, añade sufijo numérico', async () => {
    const taken = new Set(['marta_soler', 'marta_soler_2']);
    const got = await generateUniqueUsername('marta_soler', async (c) => taken.has(c));
    expect(got).toBe('marta_soler_3');
  });

  it('el registro acepta username opcional y lo normaliza', () => {
    const ok = registerSchema.safeParse({
      name: 'Boris Mitkov', email: 'b@example.com', password: 'Test12345!', username: '@Boris',
    });
    expect(ok.success).toBe(true);
    if (ok.success) expect(ok.data.username).toBe('boris');
    const bad = registerSchema.safeParse({
      name: 'Boris Mitkov', email: 'b@example.com', password: 'Test12345!', username: 'admin',
    });
    expect(bad.success).toBe(false);
  });

  it('editar perfil valida username y bio', () => {
    expect(updateProfileSchema.safeParse({ username: 'boris_m' }).success).toBe(true);
    expect(updateProfileSchema.safeParse({ bio: 'x'.repeat(281) }).success).toBe(false);
    expect(updateProfileSchema.safeParse({}).success).toBe(false);
  });
});

describe('subida de imágenes — firma real del archivo', () => {
  it('detecta jpeg, png y webp por magic bytes', () => {
    expect(detectImageType(Buffer.from([0xff, 0xd8, 0xff, 0xe0]))).toBe('jpeg');
    expect(detectImageType(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))).toBe('png');
    expect(detectImageType(Buffer.concat([
      Buffer.from('RIFF'), Buffer.from([0, 0, 0, 0]), Buffer.from('WEBP'),
    ]))).toBe('webp');
  });

  it('rechaza un ejecutable disfrazado de imagen', () => {
    expect(detectImageType(Buffer.from('MZ\x90\x00 esto no es una foto'))).toBeNull();
    expect(detectImageType(Buffer.from('<svg onload=alert(1)>'))).toBeNull();
    expect(detectImageType(Buffer.alloc(0))).toBeNull();
  });
});

describe('comentarios — validación y permisos', () => {
  it('recorta espacios y limita a 500 caracteres', () => {
    const ok = createCommentSchema.safeParse({ text: '  Hola  ' });
    expect(ok.success && ok.data.text).toBe('Hola');
    expect(createCommentSchema.safeParse({ text: '   ' }).success).toBe(false);
    expect(createCommentSchema.safeParse({ text: 'x'.repeat(501) }).success).toBe(false);
  });

  it('solo el autor o un admin borra el comentario', async () => {
    mock(prisma.comment.findUnique).mockResolvedValue({ id: 'c1', meetupId: 'm1', routeId: null, userId: 'u1' });
    await expect(deleteComment({ meetupId: 'm1' }, 'c1', { id: 'u2', role: 'PARTICIPANT' }))
      .rejects.toMatchObject({ status: 403 });
    mock(prisma.comment.delete).mockResolvedValue({});
    await expect(deleteComment({ meetupId: 'm1' }, 'c1', { id: 'u1', role: 'PARTICIPANT' }))
      .resolves.toEqual({ deleted: true });
    await expect(deleteComment({ meetupId: 'm1' }, 'c1', { id: 'u9', role: 'ADMIN' }))
      .resolves.toEqual({ deleted: true });
  });

  it('un comentario de ruta no se borra desde la quedada', async () => {
    mock(prisma.comment.findUnique).mockResolvedValue({ id: 'c1', meetupId: null, routeId: 'r1', userId: 'u1' });
    await expect(deleteComment({ meetupId: 'm1' }, 'c1', { id: 'u1', role: 'PARTICIPANT' }))
      .rejects.toMatchObject({ status: 404 });
  });

  it('me gusta alterna y devuelve el recuento', async () => {
    mock(prisma.comment.findUnique).mockResolvedValue({ id: 'c1', meetupId: 'm1', routeId: null, userId: 'u1' });
    mock(prisma.commentLike.findUnique).mockResolvedValue(null);
    mock(prisma.commentLike.create).mockResolvedValue({});
    mock(prisma.commentLike.count).mockResolvedValue(1);
    await expect(toggleCommentLike({ meetupId: 'm1' }, 'c1', 'u2'))
      .resolves.toEqual({ likeCount: 1, likedByMe: true });
    mock(prisma.commentLike.findUnique).mockResolvedValue({ id: 'l1' });
    mock(prisma.commentLike.delete).mockResolvedValue({});
    mock(prisma.commentLike.count).mockResolvedValue(0);
    await expect(toggleCommentLike({ meetupId: 'm1' }, 'c1', 'u2'))
      .resolves.toEqual({ likeCount: 0, likedByMe: false });
  });
});

describe('fotos de quedada — límites y permisos', () => {
  const meetup = { id: 'm1', organizerId: 'org1', route: { title: 'Collserola' } };

  it('respeta el máximo por persona', async () => {
    mock(prisma.meetup.findUnique).mockResolvedValue(meetup);
    mock(prisma.registration.findUnique).mockResolvedValue({ status: 'CONFIRMADA' });
    mock(prisma.meetupPhoto.count).mockResolvedValueOnce(12).mockResolvedValueOnce(10);
    await expect(addMeetupPhoto('m1', { id: 'u1', role: 'PARTICIPANT' }, '/uploads/x.jpg'))
      .rejects.toMatchObject({ status: 400 });
  });

  it('solo autor, organizador o admin borra la foto', async () => {
    mock(prisma.meetup.findUnique).mockResolvedValue(meetup);
    mock(prisma.meetupPhoto.findFirst).mockResolvedValue({ id: 'p1', meetupId: 'm1', userId: 'u1', imageUrl: '/uploads/no-existe.jpg' });
    await expect(deleteMeetupPhoto('m1', 'p1', { id: 'u2', role: 'PARTICIPANT' }))
      .rejects.toMatchObject({ status: 403 });
    mock(prisma.meetupPhoto.delete).mockResolvedValue({});
    await expect(deleteMeetupPhoto('m1', 'p1', { id: 'org1', role: 'ORGANIZER' }))
      .resolves.toEqual({ deleted: true });
    await expect(deleteMeetupPhoto('m1', 'p1', { id: 'u1', role: 'PARTICIPANT' }))
      .resolves.toEqual({ deleted: true });
  });
});
