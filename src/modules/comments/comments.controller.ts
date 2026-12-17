import type { NextFunction, Request, Response } from 'express';
import { notFound } from '../../lib/errors';
import { parsePagination } from '../../lib/pagination';
import * as commentsService from './comments.service';
import type { CommentTarget } from './comments.service';

// El mismo router se monta en /meetups y en /routes: el destino se
// deduce del prefijo de la ruta que ha entrado.
function targetOf(req: Request): CommentTarget {
  return req.baseUrl.startsWith('/routes')
    ? { routeId: req.params.id }
    : { meetupId: req.params.id };
}

export async function listCommentsHandler(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const comments = await commentsService.listComments(
      targetOf(req),
      parsePagination(req.query as Record<string, unknown>),
      req.user?.id,
    );
    res.json(comments);
  } catch (err) {
    next(err);
  }
}

export async function createCommentHandler(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    if (!req.user) throw notFound('No autenticado');
    const comment = await commentsService.createComment(targetOf(req), req.user.id, req.body.text);
    res.status(201).json(comment);
  } catch (err) {
    next(err);
  }
}

export async function deleteCommentHandler(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    if (!req.user) throw notFound('No autenticado');
    const result = await commentsService.deleteComment(targetOf(req), req.params.commentId, req.user);
    res.json(result);
  } catch (err) {
    next(err);
  }
}

export async function likeCommentHandler(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    if (!req.user) throw notFound('No autenticado');
    const result = await commentsService.toggleCommentLike(targetOf(req), req.params.commentId, req.user.id);
    res.json(result);
  } catch (err) {
    next(err);
  }
}
