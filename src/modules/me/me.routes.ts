import { Router } from 'express';
import { requireAuth } from '../../middlewares/auth';
import {
  deleteAvatarHandler,
  myFavoritesHandler,
  myMeetupsHandler,
  myProfileHandler,
  myRegistrationsHandler,
  updateProfileHandler,
  uploadAvatarHandler,
} from './me.controller';
import { validateBody } from '../../middlewares/validate';
import { uploadAvatar } from '../../middlewares/upload';
import { updateProfileSchema } from './me.schemas';

export const meRouter = Router();

meRouter.get('/', requireAuth, myProfileHandler);
meRouter.patch('/profile', requireAuth, validateBody(updateProfileSchema), updateProfileHandler);
meRouter.post('/avatar', requireAuth, uploadAvatar.single('avatar'), uploadAvatarHandler);
meRouter.delete('/avatar', requireAuth, deleteAvatarHandler);
meRouter.get('/meetups', requireAuth, myMeetupsHandler);
meRouter.get('/registrations', requireAuth, myRegistrationsHandler);
meRouter.get('/favorites', requireAuth, myFavoritesHandler);
