import { Router } from 'express';
import { requireAuth, requireRole } from '../../middlewares/auth';
import { validateBody } from '../../middlewares/validate';
import { createMeetupSchema, updateMeetupSchema } from './meetups.schemas';
import {
  cancelMeetupHandler,
  createMeetupHandler,
  getMeetupHandler,
  listMeetupsHandler,
  updateMeetupHandler,
} from './meetups.controller';

export const meetupsRouter = Router();

meetupsRouter.get('/', listMeetupsHandler);
meetupsRouter.get('/:id', getMeetupHandler);

meetupsRouter.post(
  '/',
  requireAuth,
  requireRole('ORGANIZER', 'ADMIN'),
  validateBody(createMeetupSchema),
  createMeetupHandler,
);

// Editar y cancelar: solo el organizador creador o un ADMIN
// (la comprobación vive en el servicio).
meetupsRouter.patch(
  '/:id',
  requireAuth,
  validateBody(updateMeetupSchema),
  updateMeetupHandler,
);
meetupsRouter.post('/:id/cancel', requireAuth, cancelMeetupHandler);
