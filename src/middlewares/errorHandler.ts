import type { NextFunction, Request, Response } from 'express';
import multer from 'multer';
import { AppError } from '../lib/errors';

export function errorHandler(err: unknown, _req: Request, res: Response, _next: NextFunction): void {
  if (err instanceof AppError) {
    res.status(err.status).json({ error: { code: err.code, message: err.message } });
    return;
  }
  // JSON malformado (body-parser): es culpa del cliente, 400 y no
  // 500 (ITV bloque 2). body-parser marca el SyntaxError con
  // type 'entity.parse.failed' y status 400; el cuerpo demasiado
  // grande llega como 'entity.too.large' (413).
  const bodyError = err as { type?: unknown; status?: unknown } | null;
  if (bodyError?.type === 'entity.parse.failed'
    || (err instanceof SyntaxError && bodyError?.status === 400)) {
    res.status(400).json({
      error: { code: 'INVALID_JSON', message: 'El cuerpo de la petición no es JSON válido' },
    });
    return;
  }
  if (bodyError?.type === 'entity.too.large') {
    res.status(413).json({
      error: { code: 'PAYLOAD_TOO_LARGE', message: 'El cuerpo de la petición es demasiado grande' },
    });
    return;
  }
  // URL con %-encoding malformado al decodificar parámetros: 400.
  if (err instanceof URIError) {
    res.status(400).json({
      error: { code: 'INVALID_URL', message: 'La URL no es válida' },
    });
    return;
  }
  // Errores de subida de archivos (multer): 400, no 500.
  if (err instanceof multer.MulterError) {
    const code = err.code === 'LIMIT_FILE_SIZE' ? 'FILE_TOO_LARGE' : 'UPLOAD_ERROR';
    const message =
      err.code === 'LIMIT_FILE_SIZE'
        ? 'La imagen no puede superar los 5 MB'
        : 'Error al subir el archivo';
    res.status(400).json({ error: { code, message } });
    return;
  }
  // No filtrar detalles internos en producción.
  // En desarrollo se registra el error en consola para depurar.
  console.error(err);
  res.status(500).json({ error: { code: 'INTERNAL_ERROR', message: 'Error interno del servidor' } });
}

export function notFoundHandler(_req: Request, res: Response): void {
  res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Ruta no encontrada' } });
}
