import { Router } from 'express';
import { optionalAuth, requireAuth } from '../../middlewares/auth';
import { rateLimit } from '../../middlewares/rateLimit';
import { validateBody } from '../../middlewares/validate';
import { createCommentSchema } from './comments.schemas';
import {
  createCommentHandler,
  deleteCommentHandler,
  likeCommentHandler,
  listCommentsHandler,
} from './comments.controller';

export const commentsRouter = Router();

// Comentarios en quedadas y rutas. Lectura pública (con sesión
// opcional para saber qué me gusta has dado); escribir exige cuenta
// y lleva límite anti-spam por usuario.
const commentRateLimit = rateLimit({ windowMs: 60_000, max: 10, keyByUser: true });

commentsRouter.get('/:id/comments', optionalAuth, listCommentsHandler);
commentsRouter.post(
  '/:id/comments',
  requireAuth,
  commentRateLimit,
  validateBody(createCommentSchema),
  createCommentHandler,
);
commentsRouter.delete('/:id/comments/:commentId', requireAuth, deleteCommentHandler);
commentsRouter.post('/:id/comments/:commentId/like', requireAuth, likeCommentHandler);
