import type { NextFunction, Request, Response } from 'express';
import { notFound } from '../../lib/errors';
import { parsePagination } from '../../lib/pagination';
import * as ratingsService from './ratings.service';

export async function rateRouteHandler(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    if (!req.user) {
      throw notFound('No autenticado');
    }
    const rating = await ratingsService.rateRoute(req.user.id, req.params.id, req.body);
    res.status(201).json(rating);
  } catch (err) {
    next(err);
  }
}

export async function listRatingsHandler(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const ratings = await ratingsService.listRatings(
      req.params.id,
      parsePagination(req.query as Record<string, unknown>),
    );
    res.json(ratings);
  } catch (err) {
    next(err);
  }
}
