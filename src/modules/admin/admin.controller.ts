import type { NextFunction, Request, Response } from 'express';
import { notFound } from '../../lib/errors';
import { adminUsersQuerySchema, parseQuery, toPagination } from '../../lib/pagination';
import * as adminService from './admin.service';

function requireUser(req: Request) {
  if (!req.user) {
    throw notFound('No autenticado');
  }
  return req.user;
}

export async function statsHandler(_req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    res.json(await adminService.getStats());
  } catch (err) {
    next(err);
  }
}

export async function listUsersHandler(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const { page, limit, role } =
      parseQuery(adminUsersQuerySchema, req.query as Record<string, unknown>);
    const users = await adminService.listUsers({ role }, toPagination({ page, limit }));
    res.json(users);
  } catch (err) {
    next(err);
  }
}

export async function changeRoleHandler(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const user = requireUser(req);
    const updated = await adminService.changeUserRole(req.params.id, req.body, user.id);
    res.json(updated);
  } catch (err) {
    next(err);
  }
}

export async function deleteRouteHandler(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    res.json(await adminService.deleteRoute(req.params.id));
  } catch (err) {
    next(err);
  }
}

export async function deleteMeetupHandler(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    res.json(await adminService.deleteMeetup(req.params.id));
  } catch (err) {
    next(err);
  }
}
