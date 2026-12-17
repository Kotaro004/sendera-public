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

// Mensaje genérico de registro (ITV bloque 2): no revela si el
// email ya tiene cuenta (enumeración de correos). El @usuario sí
// se puede nombrar: es público en los perfiles.
const REGISTER_FAILED = 'No se pudo crear la cuenta con esos datos. Si ya tienes cuenta, inicia sesión.';

export async function register(input: RegisterInput) {
  // Hash siempre, también si el email ya existe: si no, el tiempo
  // de respuesta delataría qué correos están registrados.
  const passwordHash = await hashPassword(input.password);
  if (input.username) {
    const taken = await prisma.user.findUnique({ where: { username: input.username } });
    if (taken) {
      throw conflict('Ese nombre de usuario ya está en uso', 'USERNAME_TAKEN');
    }
  }
  const existing = await prisma.user.findUnique({ where: { email: input.email } });
  if (existing) {
    throw conflict(REGISTER_FAILED, 'REGISTRATION_FAILED');
  }
  let user;
  try {
    user = await prisma.user.create({
      data: {
        name: input.name,
        username: input.username ?? await generateUsernameFor(input.name, input.email),
        email: input.email,
        passwordHash,
        role: input.role ?? 'PARTICIPANT',
      },
    });
  } catch (err) {
    // Carrera entre la comprobación y el alta (único email/username):
    // mismo mensaje genérico, no un 500 ni un «email en uso».
    if ((err as { code?: unknown })?.code === 'P2002') {
      throw conflict(REGISTER_FAILED, 'REGISTRATION_FAILED');
    }
    throw err;
  }
  const token = signToken({ sub: user.id, email: user.email, role: user.role, tokenVersion: user.tokenVersion });
  return { user: publicUser(user), token };
}

export async function login(input: LoginInput) {
  const user = await prisma.user.findUnique({ where: { email: input.email } });
  if (!user) {
    // Mismo coste bcrypt que verificar una contraseña real: el
    // tiempo de respuesta no debe delatar si el email existe.
    await hashPassword(input.password);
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
  const token = signToken({ sub: user.id, email: user.email, role: user.role, tokenVersion: user.tokenVersion });
  return { user: publicUser(withUsername), token };
}

/**
 * Cambio de contraseña (Fase 4): exige la contraseña actual.
 * ITV de seguridad: incrementa tokenVersion, así que TODOS los
 * tokens anteriores (incluido el usado en esta petición) dejan de
 * valer, y devuelve un token nuevo para seguir con la sesión.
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
    data: {
      passwordHash: await hashPassword(input.newPassword),
      tokenVersion: { increment: 1 },
    },
  });
  const token = signToken({
    sub: updated.id, email: updated.email, role: updated.role,
    tokenVersion: updated.tokenVersion,
  });
  return { user: publicUser(updated), token };
}
