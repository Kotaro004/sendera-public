import { Router, type NextFunction, type Request, type Response } from 'express';
import { requireAuth } from '../../middlewares/auth';
import { rateLimit } from '../../middlewares/rateLimit';
import { deleteUploadedFile, uploadMeetupPhoto, verifyUploadedImage } from '../../middlewares/upload';
import { badRequest, notFound } from '../../lib/errors';
import * as photosService from './meetupPhotos.service';

export const meetupPhotosRouter = Router();

const photoRateLimit = rateLimit({ windowMs: 60_000, max: 10, keyByUser: true });

// Galería de la quedada: lectura pública, subida con cuenta.
meetupPhotosRouter.get('/:id/photos', async (req: Request, res: Response, next: NextFunction) => {
  try {
    res.json(await photosService.listMeetupPhotos(req.params.id));
  } catch (err) { next(err); }
});

meetupPhotosRouter.post(
  '/:id/photos',
  requireAuth,
  photoRateLimit,
  uploadMeetupPhoto.single('photo'),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      if (!req.user) throw notFound('No autenticado');
      if (!req.file) throw badRequest('Falta la imagen en el campo photo');
      await verifyUploadedImage(req.file);
      const caption = typeof req.body.caption === 'string' ? req.body.caption.slice(0, 200) : undefined;
      const photo = await photosService.addMeetupPhoto(
        req.params.id, req.user.id, `/uploads/${req.file.filename}`, caption,
      );
      res.status(201).json(photo);
    } catch (err) {
      if (req.file) await deleteUploadedFile(`/uploads/${req.file.filename}`);
      next(err);
    }
  },
);

meetupPhotosRouter.delete('/:id/photos/:photoId', requireAuth, async (req: Request, res: Response, next: NextFunction) => {
  try {
    if (!req.user) throw notFound('No autenticado');
    res.json(await photosService.deleteMeetupPhoto(req.params.id, req.params.photoId, req.user));
  } catch (err) { next(err); }
});
