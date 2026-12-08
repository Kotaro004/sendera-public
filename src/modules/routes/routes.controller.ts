import fs from 'node:fs';
import type { NextFunction, Request, Response } from 'express';
import { badRequest, notFound } from '../../lib/errors';
import { parsePagination } from '../../lib/pagination';
import * as routesService from './routes.service';

export async function listRoutesHandler(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const routes = await routesService.listRoutes(
      {
        zone: typeof req.query.zone === 'string' ? req.query.zone : undefined,
        difficulty: typeof req.query.difficulty === 'string' ? req.query.difficulty : undefined,
        q: typeof req.query.q === 'string' && req.query.q.trim() !== '' ? req.query.q.trim() : undefined,
      },
      parsePagination(req.query as Record<string, unknown>),
    );
    res.json(routes);
  } catch (err) {
    next(err);
  }
}

export async function createRouteHandler(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    if (!req.user) {
      throw notFound('No autenticado');
    }
    const route = await routesService.createRoute(req.body, req.user.id);
    res.status(201).json(route);
  } catch (err) {
    next(err);
  }
}

export async function getRouteHandler(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const route = await routesService.getRouteById(req.params.id);
    if (!route) {
      throw notFound('Ruta no encontrada');
    }
    res.json(route);
  } catch (err) {
    next(err);
  }
}

// Edición parcial de una ruta (Fase 5). Solo el creador o ADMIN
// (la comprobación vive en el servicio).
export async function updateRouteHandler(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    if (!req.user) {
      throw notFound('No autenticado');
    }
    const route = await routesService.updateRoute(req.params.id, req.body, req.user);
    res.json(route);
  } catch (err) {
    next(err);
  }
}

// Subida de la foto de portada (Fase 4). El archivo viene en el
// campo `cover` (multipart/form-data). Solo el creador o ADMIN.
export async function uploadCoverHandler(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    if (!req.user) {
      throw notFound('No autenticado');
    }
    if (!req.file) {
      throw badRequest('Falta la imagen en el campo cover');
    }
    const route = await routesService.setRouteCover(
      req.params.id,
      `/uploads/${req.file.filename}`,
      req.user,
    );
    res.json(route);
  } catch (err) {
    // Multer ya ha guardado el archivo cuando el controlador lo
    // rechaza (403 no es el creador, 404 ruta inexistente): si no se
    // borra aquí, quedan archivos huérfanos en public/uploads/.
    if (req.file) {
      await fs.promises.unlink(req.file.path).catch(() => undefined);
    }
    next(err);
  }
}
