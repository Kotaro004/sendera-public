import type { NextFunction, Request, Response } from 'express';
import { notFound } from '../../lib/errors';
import * as favoritesService from './favorites.service';

function requireUser(req: Request) {
  if (!req.user) {
    throw notFound('No autenticado');
  }
  return req.user;
}

export async function addFavoriteHandler(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const user = requireUser(req);
    const favorite = await favoritesService.addFavorite(user.id, req.params.id);
    res.status(201).json(favorite);
  } catch (err) {
    next(err);
  }
}

export async function removeFavoriteHandler(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const user = requireUser(req);
    const removed = await favoritesService.removeFavorite(user.id, req.params.id);
    if (!removed) {
      throw notFound('Favorito no encontrado');
    }
    res.json({ removed: true });
  } catch (err) {
    next(err);
  }
}

export async function favoriteStatusHandler(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const user = requireUser(req);
    const favorite = await favoritesService.isFavorite(user.id, req.params.id);
    res.json({ favorite });
  } catch (err) {
    next(err);
  }
}
