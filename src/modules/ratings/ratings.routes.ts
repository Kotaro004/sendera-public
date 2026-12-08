import { Router } from 'express';
import { requireAuth } from '../../middlewares/auth';
import { validateBody } from '../../middlewares/validate';
import { rateRouteSchema } from './ratings.schemas';
import { listRatingsHandler, rateRouteHandler } from './ratings.controller';

export const ratingsRouter = Router();

// Se monta en /routes: POST /routes/:id/ratings, GET /routes/:id/ratings.
ratingsRouter.post('/:id/ratings', requireAuth, validateBody(rateRouteSchema), rateRouteHandler);
ratingsRouter.get('/:id/ratings', listRatingsHandler);
