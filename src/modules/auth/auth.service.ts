import { prisma } from '../../lib/prisma';
import { conflict, notFound, unauthorized } from '../../lib/errors';
import { hashPassword, verifyPassword } from '../../utils/password';
import { signToken } from '../../utils/jwt';
import { generateUsernameFor } from '../../lib/username';
import type { ChangePasswordInput, LoginInput, RegisterInput } from './auth.schemas';

function publicUser(user: {
  id: string; name: string; email: string; role: string;
  username?: string | null; avatarUrl?: string | null; bio?: string | null;
}) {
  return {
    id: user.id, name: user.name, email: user.email, role: user.role,
    username: user.username ?? null, avatarUrl: user.avatarUrl ?? null, bio: user.bio ?? null,
  };
}

export async function register(input: RegisterInput) {
  const existing = await prisma.user.findUnique({ where: { email: input.email } });
  if (existing) {
    throw conflict('Ya existe un usuario con ese email', 'EMAIL_TAKEN');
  }
  if (input.username) {
    const taken = await prisma.user.findUnique({ where: { username: input.username } });
    if (taken) {
      throw conflict('Ese nombre de usuario ya está en uso', 'USERNAME_TAKEN');
    }
  }
  const user = await prisma.user.create({
    data: {
      name: input.name,
      username: input.username ?? await generateUsernameFor(input.name, input.email),
      email: input.email,
      passwordHash: await hashPassword(input.password),
      role: input.role ?? 'PARTICIPANT',
    },
  });
  const token = signToken({ sub: user.id, email: user.email, role: user.role });
  return { user: publicUser(user), token };
}

export async function login(input: LoginInput) {
  const user = await prisma.user.findUnique({ where: { email: input.email } });
  if (!user) {
    throw unauthorized('Email o contraseña incorrectos');
  }
  const ok = await verifyPassword(input.password, user.passwordHash);
  if (!ok) {
    throw unauthorized('Email o contraseña incorrectos');
  }
  // Cuentas anteriores al @usuario: se genera en el primer login.
  const withUsername = user.username ? user : await prisma.user.update({
    where: { id: user.id },
    data: { username: await generateUsernameFor(user.name, user.email) },
  }).catch(() => user);
  const token = signToken({ sub: user.id, email: user.email, role: user.role });
  return { user: publicUser(withUsername), token };
}

/**
 * Cambio de contraseña (Fase 4): exige la contraseña actual.
 * No devuelve token nuevo: el token actual sigue siendo válido
 * hasta que caduque.
 */
export async function changePassword(userId: string, input: ChangePasswordInput) {
  const user = await prisma.user.findUnique({ where: { id: userId } });
  if (!user) {
    throw notFound('Usuario no encontrado');
  }
  const ok = await verifyPassword(input.currentPassword, user.passwordHash);
  if (!ok) {
    throw unauthorized('La contraseña actual no es correcta');
  }
  const updated = await prisma.user.update({
    where: { id: userId },
    data: { passwordHash: await hashPassword(input.newPassword) },
  });
  return { user: publicUser(updated) };
}
