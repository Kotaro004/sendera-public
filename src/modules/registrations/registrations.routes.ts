import { Router } from 'express';
import { requireAuth } from '../../middlewares/auth';
import { cancelHandler, confirmHandler, registerHandler } from './registrations.controller';

export const registrationsRouter = Router();

// Inscribirse / cancelar la propia inscripción.
// El meetupId va en la ruta: POST /meetups/:meetupId/registrations
registrationsRouter.post('/:meetupId/registrations', requireAuth, registerHandler);
registrationsRouter.delete('/:meetupId/registrations/me', requireAuth, cancelHandler);
// Confirmar asistencia (Fase 3): solo con inscripción CONFIRMADA
// y antes de que empiece la quedada.
registrationsRouter.post('/:meetupId/registrations/me/confirm', requireAuth, confirmHandler);
