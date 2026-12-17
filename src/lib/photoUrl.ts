// Sendera — validación estricta de URL de foto (ITV de seguridad).
//
// Solo se admiten dos formas:
//  1. Archivo subido: /uploads/<nombre-seguro>.(jpg|jpeg|png|webp)
//     Un único segmento, sin "..", sin backslash, sin URL-encoding
//     (%...), sin query ni fragmento. Es el formato que genera
//     multer (ver src/middlewares/upload.ts).
//  2. URL externa https de Wikimedia Commons (upload.wikimedia.org
//     o thumb.wikimedia.org), que es lo que admite la CSP de
//     src/app.ts (img-src). Sin credenciales, sin puerto no estándar
//     y sin segmentos ".." (ni codificados).
//
// Todo lo demás (rutas absolutas, traversal, http, otros hosts,
// javascript:, data:, etc.) se rechaza. Esta validación se aplica
// en el borde (zod) y otra vez en los servicios, y el borrado de
// archivos solo resuelve nombres que pasan isSafeUploadUrl.
import path from 'node:path';

const SAFE_UPLOAD_RE =
  /^\/uploads\/[A-Za-z0-9][A-Za-z0-9_-]*\.(?:jpg|jpeg|png|webp)$/i;

const WIKIMEDIA_HOSTS = new Set([
  'upload.wikimedia.org',
  'thumb.wikimedia.org',
]);

/** ¿Es una ruta de subida segura (/uploads/<nombre-seguro>)? */
export function isSafeUploadUrl(u: unknown): boolean {
  return typeof u === 'string' && SAFE_UPLOAD_RE.test(u);
}

/** ¿Es una URL de foto admitida (subida segura o Wikimedia https)? */
export function isValidPhotoUrl(u: unknown): u is string {
  if (typeof u !== 'string' || u.length === 0 || u.length > 2048) {
    return false;
  }
  if (isSafeUploadUrl(u)) return true;
  // Backslash y caracteres de control/espacios: nunca en una URL válida.
  if (/[\\\s\u0000-\u001f\u007f]/.test(u)) return false;
  let url: URL;
  try {
    url = new URL(u);
  } catch {
    return false;
  }
  if (url.protocol !== 'https:') return false;
  if (!WIKIMEDIA_HOSTS.has(url.hostname)) return false;
  if (url.username || url.password) return false;
  if (url.port && url.port !== '443') return false;
  // Segmentos ".." o "." en crudo o codificados (%2e): la URL ya
  // normaliza los ".." literales, así que se revisa también el
  // texto original antes de aceptar.
  const rawPath = u.slice(u.indexOf('/', 'https://'.length));
  for (const segment of rawPath.split(/[/?#]/)) {
    let decoded = segment;
    try {
      decoded = decodeURIComponent(segment);
    } catch {
      return false;
    }
    if (decoded === '..' || decoded === '.') return false;
    if (decoded.includes('/') || decoded.includes('\\')) return false;
  }
  return true;
}

/**
 * Resuelve una URL /uploads/... a una ruta de disco DENTRO de
 * uploadsDir, o null si no es una subida segura. Defensa en
 * profundidad para el borrado: basename + comprobación de prefijo
 * tras resolver, de modo que ni un valor ya guardado en la BD con
 * traversal (p. ej. /uploads/../../public/app.js) puede borrar
 * fuera de public/uploads/.
 */
export function resolveUploadPath(
  imageUrl: string | null | undefined,
  uploadsDir: string,
): string | null {
  if (typeof imageUrl !== 'string' || !isSafeUploadUrl(imageUrl)) return null;
  const name = path.basename(imageUrl);
  if (name !== imageUrl.slice('/uploads/'.length)) return null;
  const dir = path.resolve(uploadsDir);
  const file = path.resolve(dir, name);
  if (!file.startsWith(dir + path.sep)) return null;
  return file;
}
