import type { NextFunction, Request, Response } from 'express';
import { ZodSchema } from 'zod';
import { AppError } from '../lib/errors';

// Valida req.body con Zod y deja el resultado tipado en req.body.
// Si falla, devuelve 400 con el primer mensaje legible.
export function validateBody<T>(schema: ZodSchema<T>) {
  return (req: Request, _res: Response, next: NextFunction): void => {
    const result = schema.safeParse(req.body);
    if (!result.success) {
      const first = result.error.issues[0];
      const message = first ? `${first.path.join('.')}: ${first.message}` : 'Datos inválidos';
      next(new AppError(400, 'VALIDATION_ERROR', message));
      return;
    }
    req.body = result.data;
    next();
  };
}
