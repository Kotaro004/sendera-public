import { Router } from 'express';
import { requireAuth } from '../../middlewares/auth';
import {
  addFavoriteHandler,
  favoriteStatusHandler,
  removeFavoriteHandler,
} from './favorites.controller';

export const favoritesRouter = Router();

// Se monta en /routes: POST /routes/:id/favorite, etc.
favoritesRouter.post('/:id/favorite', requireAuth, addFavoriteHandler);
favoritesRouter.delete('/:id/favorite', requireAuth, removeFavoriteHandler);
favoritesRouter.get('/:id/favorite', requireAuth, favoriteStatusHandler);
