import { Router } from 'express';
import { requireAuth, requireRole } from '../../middlewares/auth';
import { validateBody } from '../../middlewares/validate';
import { changeRoleSchema } from './admin.schemas';
import {
  changeRoleHandler,
  deleteMeetupHandler,
  deleteRouteHandler,
  listUsersHandler,
  statsHandler,
} from './admin.controller';

export const adminRouter = Router();

// Panel de ADMIN (Fase 3): todo bajo /admin exige rol ADMIN.
adminRouter.use(requireAuth, requireRole('ADMIN'));

adminRouter.get('/stats', statsHandler);
adminRouter.get('/users', listUsersHandler);
adminRouter.patch('/users/:id/role', validateBody(changeRoleSchema), changeRoleHandler);
adminRouter.delete('/routes/:id', deleteRouteHandler);
adminRouter.delete('/meetups/:id', deleteMeetupHandler);
