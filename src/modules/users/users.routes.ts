import { Router, type NextFunction, type Request, type Response } from 'express';
import { getPublicProfile } from './users.service';

export const usersRouter = Router();

// Perfil público: GET /users/:username (sin email ni datos privados).
usersRouter.get('/:username', async (req: Request, res: Response, next: NextFunction) => {
  try {
    res.json(await getPublicProfile(req.params.username));
  } catch (err) {
    next(err);
  }
});
