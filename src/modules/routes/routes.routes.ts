import { Router } from 'express';
import { requireAuth, requireRole } from '../../middlewares/auth';
import { uploadCover } from '../../middlewares/upload';
import { validateBody } from '../../middlewares/validate';
import { createRouteSchema, updateRouteSchema } from './routes.schemas';
import {
  createRouteHandler,
  getRouteHandler,
  listRoutesHandler,
  updateRouteHandler,
  uploadCoverHandler,
} from './routes.controller';

export const routesRouter = Router();

// Lectura pública: cualquiera puede ver las rutas.
routesRouter.get('/', listRoutesHandler);
routesRouter.get('/:id', getRouteHandler);

// Creación solo para organizadores y admins.
routesRouter.post(
  '/',
  requireAuth,
  requireRole('ORGANIZER', 'ADMIN'),
  validateBody(createRouteSchema),
  createRouteHandler,
);

// Edición parcial (Fase 5): solo organizadores y admins; el
// servicio comprueba además que sea el creador de la ruta o ADMIN.
routesRouter.patch(
  '/:id',
  requireAuth,
  requireRole('ORGANIZER', 'ADMIN'),
  validateBody(updateRouteSchema),
  updateRouteHandler,
);

// Foto de portada (Fase 4): multipart con el campo `cover`.
// Solo el creador de la ruta o un ADMIN (la comprobación vive en
// el servicio). El archivo se sirve en /uploads/<nombre>.
routesRouter.post('/:id/cover', requireAuth, uploadCover.single('cover'), uploadCoverHandler);
