import type { NextFunction, Request, Response } from 'express';
import { AppError } from '../lib/errors';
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

export function requireAuth(req: Request, _res: Response, next: NextFunction): void {
  const header = req.headers.authorization;
  if (!header?.startsWith('Bearer ')) {
    next(new AppError(401, 'UNAUTHORIZED', 'Falta el token Bearer en Authorization'));
    return;
  }
  const token = header.slice('Bearer '.length).trim();
  try {
    const payload = verifyToken(token);
    req.user = { id: payload.sub, email: payload.email, role: payload.role };
    next();
  } catch {
    next(new AppError(401, 'UNAUTHORIZED', 'Token inválido o caducado'));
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
export function optionalAuth(req: Request, _res: Response, next: NextFunction): void {
  const header = req.headers.authorization;
  if (header?.startsWith('Bearer ')) {
    try {
      const payload = verifyToken(header.slice('Bearer '.length).trim());
      req.user = { id: payload.sub, email: payload.email, role: payload.role };
    } catch { /* token inválido: se trata como anónimo */ }
  }
  next();
}
