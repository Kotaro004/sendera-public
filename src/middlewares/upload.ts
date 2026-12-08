// Sendera — subida de la foto de portada de una ruta (Fase 4).
//
// Solo imágenes jpeg/png/webp, máximo 5 MB, guardadas en disco bajo
// public/uploads/ y servidas como estáticas en /uploads/...
// En el plan Free de Render el disco es efímero: las fotos se
// pierden al redeplegar o reiniciar el servicio (ver README).
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import multer from 'multer';
import { AppError } from '../lib/errors';

const UPLOADS_DIR = path.join(__dirname, '..', '..', 'public', 'uploads');

const ALLOWED_MIME: Record<string, string> = {
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
};

const storage = multer.diskStorage({
  destination: (_req, _file, cb) => {
    fs.mkdirSync(UPLOADS_DIR, { recursive: true });
    cb(null, UPLOADS_DIR);
  },
  filename: (_req, file, cb) => {
    const ext = ALLOWED_MIME[file.mimetype] ?? 'bin';
    cb(null, `${Date.now()}-${crypto.randomUUID()}.${ext}`);
  },
});

function fileFilter(
  _req: Express.Request,
  file: Express.Multer.File,
  cb: multer.FileFilterCallback,
): void {
  if (!ALLOWED_MIME[file.mimetype]) {
    cb(new AppError(400, 'INVALID_FILE', 'Solo se permiten imágenes jpeg, png o webp'));
    return;
  }
  cb(null, true);
}

export const uploadCover = multer({
  storage,
  fileFilter,
  // Máximo 5 MB por foto.
  limits: { fileSize: 5 * 1024 * 1024 },
});

// Misma configuración para las fotos de las vistas (v0.8.0):
// jpeg/png/webp, máximo 5 MB, en public/uploads/ y servidas en
// /uploads/... (disco efímero en el plan Free de Render).
export const uploadPhoto = multer({
  storage,
  fileFilter,
  limits: { fileSize: 5 * 1024 * 1024 },
});
