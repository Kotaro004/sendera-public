import fs from 'node:fs';
import path from 'path';
import cors from 'cors';
import express from 'express';
import helmet from 'helmet';
import { load as loadYaml } from 'js-yaml';
import { config } from './config/env';
import { errorHandler, notFoundHandler } from './middlewares/errorHandler';
import { rateLimit } from './middlewares/rateLimit';
import { adminRouter } from './modules/admin/admin.routes';
import { authRouter } from './modules/auth/auth.routes';
import { commentsRouter } from './modules/comments/comments.routes';
import { routesRouter } from './modules/routes/routes.routes';
import { favoritesRouter } from './modules/favorites/favorites.routes';
import { ratingsRouter } from './modules/ratings/ratings.routes';
import { meetupsRouter } from './modules/meetups/meetups.routes';
import { proposalsRouter } from './modules/proposals/proposals.routes';
import { registrationsRouter } from './modules/registrations/registrations.routes';
import { notificationsRouter } from './modules/notifications/notifications.routes';
import { meRouter } from './modules/me/me.routes';
import { usersRouter } from './modules/users/users.routes';
import { meetupPhotosRouter } from './modules/meetupPhotos/meetupPhotos.routes';

/**
 * CORS cerrado (ITV de seguridad): solo mismo origen. Se permite
 * si no hay cabecera Origin (curl, apps nativas, mismo origen sin
 * CORS), si el Origin coincide con el Host de la petición, o —solo
 * fuera de producción— si el Origin es localhost/127.0.0.1 (dev).
 * Cualquier otro origen no recibe cabeceras CORS y el navegador
 * bloquea la lectura.
 */
export function isAllowedOrigin(
  origin: string | undefined,
  host: string | undefined,
  nodeEnv: string,
): boolean {
  if (!origin) return true;
  let url: URL;
  try {
    url = new URL(origin);
  } catch {
    return false;
  }
  if (url.protocol !== 'http:' && url.protocol !== 'https:') return false;
  if (host && url.host === host) return true;
  if (nodeEnv !== 'production') {
    return ['localhost', '127.0.0.1', '[::1]'].includes(url.hostname);
  }
  return false;
}

export function createApp() {
  const app = express();

  // Tras el proxy de Render (producción) req.ip debe ser la IP real
  // del cliente para el rate limiting: 1 salto de confianza. En
  // local no se confía en X-Forwarded-For (spoofing).
  if (config.trustProxy) {
    app.set('trust proxy', 1);
  }

  // CSP: la de helmet por defecto, ampliada solo para que el mapa
  // (Leaflet, Fase 5) pueda cargar las teselas de Esri.
  // Sin esto las imágenes de server.arcgisonline.com se bloquean y
  // el mapa sale en blanco. Los scripts siguen siendo solo 'self':
  // Leaflet va empaquetado en el bundle local, sin CDN.
  // (Antes se usaba tile.openstreetmap.org directo; OSM bloquea por
  // IP algunas salidas de centros de datos y el mapa salía roto para
  // esos visitantes. Luego se usó CARTO, pero ahora exige clave de
  // API y sus teselas llegan como un placeholder de «API KEY
  // REQUIRED». Esri World Street Map no pide clave.)
  // Desde v0.8.0: la galería de fotos de las vistas carga imágenes
  // de Wikimedia Commons (upload.wikimedia.org y su CDN de
  // miniaturas thumb.wikimedia.org), y la previsión del día
  // (Open-Meteo) se consulta directamente desde el frontend, por
  // eso api.open-meteo.com va en connect-src.
  app.use(helmet({
    contentSecurityPolicy: {
      directives: {
        ...helmet.contentSecurityPolicy.getDefaultDirectives(),
        'img-src': [
          "'self'",
          'data:',
          'https://server.arcgisonline.com',
          'https://upload.wikimedia.org',
          'https://thumb.wikimedia.org',
        ],
        'connect-src': ["'self'", 'https://api.open-meteo.com'],
      },
    },
  }));
  app.use((req, res, next) => {
    cors({
      origin: isAllowedOrigin(req.headers.origin, req.headers.host, config.nodeEnv),
    })(req, res, next);
  });
  app.use(express.json({ limit: '1mb' }));

  // Salud: para comprobar que el servidor responde sin BD.
  app.get('/health', (_req, res) => {
    res.json({ status: 'ok', service: 'sendera', version: '0.9.1' });
  });

  // Documentación OpenAPI (Fase 4) para el frontend: el archivo
  // fuente es docs/openapi.yaml; aquí se sirve como JSON.
  app.get('/openapi.json', (_req, res, next) => {
    try {
      const raw = fs.readFileSync(
        path.join(__dirname, '..', 'docs', 'openapi.yaml'),
        'utf8',
      );
      res.json(loadYaml(raw));
    } catch (err) {
      next(err);
    }
  });
  app.get('/docs', (_req, res) => {
    res.type('text/html').send(
      `<!DOCTYPE html><html lang="es"><head><meta charset="utf-8"><title>Sendera API — Documentación</title></head>` +
        `<body><h1>Sendera API</h1>` +
        `<p>Documentación OpenAPI de la API para el frontend:</p>` +
        `<ul><li><a href="/openapi.json">/openapi.json</a> (especificación en JSON)</li>` +
        `<li><a href="/health">/health</a> (salud del servidor)</li></ul>` +
        `<p>El archivo fuente es <code>docs/openapi.yaml</code> en el repositorio.</p>` +
        `</body></html>`,
    );
  });

  // Demo mínima (public/index.html + public/app.js).
  // Sirve la UI en / y deja la API en /auth, /routes, /meetups, /me.
  app.use(express.static(path.join(__dirname, '..', 'public')));
  // Fotos de portada de rutas (Fase 4): /uploads/<nombre>.
  app.use('/uploads', express.static(path.join(__dirname, '..', 'public', 'uploads')));

  // Rate limiting por IP solo en /auth (login y registro),
  // para frenar la fuerza bruta sin molestar al resto de la API.
  const authRateLimit = rateLimit({
    windowMs: config.rateLimitAuthWindowMs,
    max: config.rateLimitAuthMax,
  });
  app.use('/auth', authRateLimit, authRouter);
  app.use('/routes', routesRouter);
  app.use('/routes', favoritesRouter);
  app.use('/routes', ratingsRouter);
  // Quedadas y sus inscripciones comparten el prefijo /meetups.
  app.use('/meetups', meetupsRouter);
  app.use('/meetups', registrationsRouter);
  // Propuestas de cambio de día/hora (v0.7.0).
  app.use('/meetups', proposalsRouter);
  // Comentarios en quedadas (Fase 4) y en rutas, mismo router.
  app.use('/meetups', commentsRouter);
  app.use('/routes', commentsRouter);
  // Galería de fotos de la quedada subida por los usuarios.
  app.use('/meetups', meetupPhotosRouter);
  // Perfil público por @usuario.
  app.use('/users', usersRouter);
  app.use('/me', meRouter);
  // Notificaciones dentro de la app (Fase 3).
  app.use('/me/notifications', notificationsRouter);
  // Panel de ADMIN (Fase 3): solo rol ADMIN (ver admin.routes.ts).
  app.use('/admin', adminRouter);

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}
