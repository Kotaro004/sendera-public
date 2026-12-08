import type { NextFunction, Request, Response } from 'express';
import { notFound } from '../../lib/errors';
import { parsePagination } from '../../lib/pagination';
import * as commentsService from './comments.service';

export async function listCommentsHandler(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const comments = await commentsService.listComments(
      req.params.id,
      parsePagination(req.query as Record<string, unknown>),
    );
    res.json(comments);
  } catch (err) {
    next(err);
  }
}

export async function createCommentHandler(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    if (!req.user) {
      throw notFound('No autenticado');
    }
    const comment = await commentsService.createComment(req.params.id, req.user.id, req.body.text);
    res.status(201).json(comment);
  } catch (err) {
    next(err);
  }
}

export async function deleteCommentHandler(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    if (!req.user) {
      throw notFound('No autenticado');
    }
    const result = await commentsService.deleteComment(req.params.id, req.params.commentId, req.user);
    res.json(result);
  } catch (err) {
    next(err);
  }
}
