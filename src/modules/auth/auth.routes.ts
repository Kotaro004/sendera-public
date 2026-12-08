import { Router } from 'express';
import { requireAuth } from '../../middlewares/auth';
import { validateBody } from '../../middlewares/validate';
import { changePasswordSchema, loginSchema, registerSchema } from './auth.schemas';
import { changePasswordHandler, loginHandler, registerHandler } from './auth.controller';

export const authRouter = Router();

authRouter.post('/register', validateBody(registerSchema), registerHandler);
authRouter.post('/login', validateBody(loginSchema), loginHandler);
authRouter.post(
  '/change-password',
  requireAuth,
  validateBody(changePasswordSchema),
  changePasswordHandler,
);
