import type { NextFunction, Request, Response } from 'express';
import { AppError } from '../lib/errors';
import { prisma } from '../lib/prisma';
import { verifyToken } from '../utils/jwt';

export type AuthUser = {
  id: string;
  email: string;
  role: string;
};

declare global {
  // Amplía el tipo Request de Express con el usuario autenticado.
  namespace Express {
    interface Request {
      user?: AuthUser;
    }
  }
}

/**
 * Revalidación del JWT contra la BD (ITV de seguridad): además de
 * la firma y la caducidad (máx. 24 h), el tokenVersion del token
 * debe coincidir con el de la BD. Cambiar la contraseña, cambiar
 * el rol o neutralizar una cuenta demo incrementa tokenVersion e
 * invalida los tokens anteriores. El rol y el email que ve el
 * resto de la app son los de la BD, no los del token. Los tokens
 * sin tokenVersion (anteriores a este cambio) se rechazan.
 * Devuelve null si el token no es válido por cualquier motivo de
 * autenticación; un fallo de BD se propaga (500, no un falso 401).
 */
async function authenticate(token: string): Promise<AuthUser | null> {
  let payload;
  try {
    payload = verifyToken(token);
  } catch {
    return null;
  }
  if (!Number.isInteger(payload.tokenVersion)) return null;
  const user = await prisma.user.findUnique({
    where: { id: payload.sub },
    select: { id: true, email: true, role: true, tokenVersion: true },
  });
  if (!user || user.tokenVersion !== payload.tokenVersion) return null;
  return { id: user.id, email: user.email, role: user.role };
}

export async function requireAuth(req: Request, _res: Response, next: NextFunction): Promise<void> {
  const header = req.headers.authorization;
  if (!header?.startsWith('Bearer ')) {
    next(new AppError(401, 'UNAUTHORIZED', 'Falta el token Bearer en Authorization'));
    return;
  }
  try {
    const user = await authenticate(header.slice('Bearer '.length).trim());
    if (!user) {
      next(new AppError(401, 'UNAUTHORIZED', 'Token inválido o caducado'));
      return;
    }
    req.user = user;
    next();
  } catch (err) {
    next(err);
  }
}

export function requireRole(...roles: string[]) {
  return (req: Request, _res: Response, next: NextFunction): void => {
    if (!req.user) {
      next(new AppError(401, 'UNAUTHORIZED', 'No autenticado'));
      return;
    }
    if (!roles.includes(req.user.role)) {
      next(new AppError(403, 'FORBIDDEN', `Se requiere uno de estos roles: ${roles.join(', ')}`));
      return;
    }
    next();
  };
}

/** Autenticación opcional: rellena req.user si hay token válido. */
export async function optionalAuth(req: Request, _res: Response, next: NextFunction): Promise<void> {
  const header = req.headers.authorization;
  if (header?.startsWith('Bearer ')) {
    try {
      const user = await authenticate(header.slice('Bearer '.length).trim());
      if (user) req.user = user;
    } catch { /* fallo de BD: se trata como anónimo en lectura pública */ }
  }
  next();
}
