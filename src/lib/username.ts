// Sendera — nombres de usuario públicos (@usuario).
//
// Formato: 3-20 caracteres, minúsculas, dígitos y guion bajo, sin
// empezar ni terminar en guion bajo. Se guarda sin la arroba.
// Las cuentas anteriores a esta función no tienen username: se les
// genera uno a partir del nombre (o del email) al arrancar y en el
// login, de forma idempotente y sin romper el acceso.
import { prisma } from './prisma';

export const USERNAME_REGEX = /^[a-z0-9](?:[a-z0-9_]{1,18}[a-z0-9])?$/;

const RESERVED = new Set([
  'admin', 'sendera', 'api', 'auth', 'me', 'users', 'user', 'routes',
  'meetups', 'login', 'register', 'cuenta', 'rutas', 'quedadas',
  'entrar', 'perfil', 'u', 'soporte', 'support', 'root', 'system',
]);

export function isValidUsername(value: string): boolean {
  return value.length >= 3 && value.length <= 20
    && USERNAME_REGEX.test(value) && !RESERVED.has(value);
}

export function normalizeUsername(value: string): string {
  return value.trim().replace(/^@+/, '').toLowerCase();
}

/** Base legible para un username a partir del nombre o el email. */
export function usernameBase(name: string, email?: string): string {
  const fromName = name
    .normalize('NFD').replace(/[\u0300-\u036f]/g, '')
    .toLowerCase().replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '').slice(0, 20).replace(/_+$/g, '');
  if (fromName.length >= 3 && !RESERVED.has(fromName)) return fromName;
  const fromEmail = (email ?? '').split('@')[0]
    .normalize('NFD').replace(/[\u0300-\u036f]/g, '')
    .toLowerCase().replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '').slice(0, 20).replace(/_+$/g, '');
  if (fromEmail.length >= 3 && !RESERVED.has(fromEmail)) return fromEmail;
  return 'senderista';
}

/**
 * Primer username libre a partir de una base: base, base_2, base_3…
 * `isTaken` permite probarlo sin BD.
 */
export async function generateUniqueUsername(
  base: string,
  isTaken: (candidate: string) => Promise<boolean>,
): Promise<string> {
  const clean = usernameBase(base);
  if (!(await isTaken(clean))) return clean;
  for (let n = 2; n < 10000; n += 1) {
    const suffix = `_${n}`;
    const candidate = `${clean.slice(0, 20 - suffix.length).replace(/_+$/g, '')}${suffix}`;
    if (isValidUsername(candidate) && !(await isTaken(candidate))) return candidate;
  }
  throw new Error('No se pudo generar un nombre de usuario libre');
}

async function usernameTaken(candidate: string, exceptUserId?: string): Promise<boolean> {
  const found = await prisma.user.findUnique({ where: { username: candidate }, select: { id: true } });
  return !!found && found.id !== exceptUserId;
}

export async function generateUsernameFor(name: string, email: string): Promise<string> {
  return generateUniqueUsername(usernameBase(name, email), (c) => usernameTaken(c));
}

/**
 * Rellena el username de las cuentas que aún no tienen. Idempotente;
 * se ejecuta al arrancar. Un fallo con una cuenta no bloquea al resto.
 */
export async function ensureUsernames(): Promise<number> {
  const pending = await prisma.user.findMany({
    where: { username: null },
    select: { id: true, name: true, email: true },
    orderBy: { createdAt: 'asc' },
  });
  let filled = 0;
  for (const user of pending) {
    try {
      const username = await generateUsernameFor(user.name, user.email);
      await prisma.user.update({ where: { id: user.id }, data: { username } });
      filled += 1;
    } catch (err) {
      console.error(`No se pudo generar username para ${user.id}:`, err);
    }
  }
  return filled;
}

/** Campos públicos de un usuario: nunca el email ni el hash. */
export const PUBLIC_USER_SELECT = {
  id: true, name: true, username: true, avatarUrl: true, role: true,
} as const;
