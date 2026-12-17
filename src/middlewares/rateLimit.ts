// Rate limiting básico en memoria, por IP.
//
// Suficiente para proteger /auth (login y registro) de fuerza bruta
// en un despliegue de una sola instancia. En un despliegue con varias
// instancias haría falta un almacén compartido (Redis, por ejemplo).
// Las entradas caducadas se podan cuando el mapa crece.
import type { NextFunction, Request, Response } from 'express';
import { AppError } from '../lib/errors';

type Hit = { count: number; resetAt: number };

export function rateLimit({ windowMs, max, keyByUser = false }: { windowMs: number; max: number; keyByUser?: boolean }) {
  const hits = new Map<string, Hit>();

  return (req: Request, _res: Response, next: NextFunction): void => {
    const key = keyByUser && req.user ? `user:${req.user.id}` : req.ip ?? req.socket.remoteAddress ?? 'unknown';
    const now = Date.now();
    const entry = hits.get(key);

    if (!entry || now > entry.resetAt) {
      hits.set(key, { count: 1, resetAt: now + windowMs });
      if (hits.size > 1000) {
        for (const [k, v] of hits) {
          if (now > v.resetAt) hits.delete(k);
        }
      }
      next();
      return;
    }

    entry.count += 1;
    if (entry.count > max) {
      next(
        new AppError(
          429,
          'RATE_LIMITED',
          'Demasiadas peticiones, inténtalo de nuevo más tarde',
        ),
      );
      return;
    }
    next();
  };
}
