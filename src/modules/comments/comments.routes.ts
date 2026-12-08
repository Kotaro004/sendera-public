import { Router } from 'express';
import { requireAuth } from '../../middlewares/auth';
import { validateBody } from '../../middlewares/validate';
import { createCommentSchema } from './comments.schemas';
import {
  createCommentHandler,
  deleteCommentHandler,
  listCommentsHandler,
} from './comments.controller';

export const commentsRouter = Router();

// Comentarios en quedadas (Fase 4). La lectura es pública; escribir
// y borrar exigen estar autenticado (borrar: autor o ADMIN).
commentsRouter.get('/:id/comments', listCommentsHandler);
commentsRouter.post(
  '/:id/comments',
  requireAuth,
  validateBody(createCommentSchema),
  createCommentHandler,
);
commentsRouter.delete('/:id/comments/:commentId', requireAuth, deleteCommentHandler);
