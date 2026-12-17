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
import { stripImageMetadata } from '../lib/imageMetadata';
import { resolveUploadPath } from '../lib/photoUrl';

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

// Avatar de perfil y fotos de quedada: mismo disco local. El avatar
// se limita a 2 MB; las fotos de quedada, a 5 MB como las de ruta.
export const uploadAvatar = multer({
  storage,
  fileFilter,
  limits: { fileSize: 2 * 1024 * 1024 },
});
export const uploadMeetupPhoto = uploadPhoto;

/**
 * El mimetype lo declara el cliente y se puede falsificar: tras la
 * subida se comprueba la firma real del archivo (magic bytes) y, si
 * no es jpeg/png/webp de verdad, se borra y se rechaza.
 */
export function detectImageType(head: Buffer): 'jpeg' | 'png' | 'webp' | null {
  if (head.length >= 3 && head[0] === 0xff && head[1] === 0xd8 && head[2] === 0xff) return 'jpeg';
  if (head.length >= 8 && head.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return 'png';
  if (head.length >= 12 && head.subarray(0, 4).toString('ascii') === 'RIFF'
    && head.subarray(8, 12).toString('ascii') === 'WEBP') return 'webp';
  return null;
}

/**
 * Tras la firma, se limpia el archivo en sitio (ITV bloque 2): se
 * reescribe sin metadatos EXIF/GPS/XMP/texto (lib/imageMetadata.ts)
 * antes de que ninguna respuesta lo referencie. También se exige
 * que el tipo real coincida con el mimetype declarado (la extensión
 * guardada sale de él): un PNG disfrazado de JPEG se rechaza. Si la
 * estructura no se puede limpiar con seguridad, se borra y 400.
 * Lo usan todas las subidas: quedada, avatar, portada y ruta.
 */
export async function verifyUploadedImage(file: Express.Multer.File): Promise<void> {
  try {
    const raw = await fs.promises.readFile(file.path);
    const type = detectImageType(raw);
    const declared = file.mimetype === 'image/jpeg' ? 'jpeg'
      : file.mimetype === 'image/png' ? 'png'
        : file.mimetype === 'image/webp' ? 'webp' : null;
    if (!type || type !== declared) {
      throw new AppError(400, 'INVALID_FILE', 'El archivo no es una imagen jpeg, png o webp válida');
    }
    const clean = stripImageMetadata(raw, type);
    if (!clean.equals(raw)) {
      await fs.promises.writeFile(file.path, clean);
    }
  } catch (err) {
    await fs.promises.unlink(file.path).catch(() => undefined);
    throw err;
  }
}

/**
 * Borra un archivo subido (/uploads/<nombre-seguro>) sin salir de
 * public/uploads/. Un valor con traversal, encoding o cualquier
 * forma no segura (p. ej. guardado en la BD antes de la validación
 * estricta) no borra nada: resolveUploadPath devuelve null.
 */
export async function deleteUploadedFile(imageUrl: string | null | undefined): Promise<void> {
  const file = resolveUploadPath(imageUrl, UPLOADS_DIR);
  if (!file) return;
  await fs.promises.unlink(file).catch(() => undefined);
}
