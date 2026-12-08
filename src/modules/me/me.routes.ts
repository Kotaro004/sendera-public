import { Router } from 'express';
import { requireAuth } from '../../middlewares/auth';
import {
  myFavoritesHandler,
  myMeetupsHandler,
  myProfileHandler,
  myRegistrationsHandler,
} from './me.controller';

export const meRouter = Router();

meRouter.get('/', requireAuth, myProfileHandler);
meRouter.get('/meetups', requireAuth, myMeetupsHandler);
meRouter.get('/registrations', requireAuth, myRegistrationsHandler);
meRouter.get('/favorites', requireAuth, myFavoritesHandler);
