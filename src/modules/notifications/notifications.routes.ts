import { Router } from 'express';
import { requireAuth } from '../../middlewares/auth';
import {
  markNotificationReadHandler,
  myNotificationsHandler,
  myUnreadCountHandler,
} from './notifications.controller';

export const notificationsRouter = Router();

// Se monta en /me/notifications (ver src/app.ts).
// La ruta /unread-count va antes que /:id para que Express no la
// confunda con un id de notificación.
notificationsRouter.get('/', requireAuth, myNotificationsHandler);
notificationsRouter.get('/unread-count', requireAuth, myUnreadCountHandler);
notificationsRouter.patch('/:id/read', requireAuth, markNotificationReadHandler);
