import 'dotenv/config';

function required(name: string, fallback?: string): string {
  const value = process.env[name] ?? fallback;
  if (!value) {
    throw new Error(`Falta la variable de entorno ${name}. Copia .env.example a .env y rellénala.`);
  }
  return value;
}

// Vigencia máxima del JWT (ITV de seguridad): 24 h. Aunque
// JWT_EXPIRES_IN pida más (p. ej. un 7d antiguo en el panel del
// host), se recorta a 24 h; valores menores se respetan.
export const JWT_MAX_EXPIRES_IN = '24h';
const JWT_MAX_SECONDS = 24 * 60 * 60;

export function capJwtExpiresIn(raw: string | undefined): string {
  if (!raw) return JWT_MAX_EXPIRES_IN;
  const match = /^(\d+)\s*(s|m|h|d)?$/.exec(raw.trim());
  if (!match) return JWT_MAX_EXPIRES_IN;
  const amount = Number(match[1]);
  const unitSeconds = { s: 1, m: 60, h: 3600, d: 86400 }[match[2] ?? 's'] ?? 1;
  if (!amount || amount * unitSeconds > JWT_MAX_SECONDS) {
    return JWT_MAX_EXPIRES_IN;
  }
  return raw.trim();
}

// trust proxy (ITV de seguridad): solo tras el proxy de Render /
// en producción, con 1 salto, para que req.ip (rate limiting) sea
// la IP real del cliente sin aceptar X-Forwarded-For de cualquiera
// en local.
export function shouldTrustProxy(env: NodeJS.ProcessEnv): boolean {
  return env.NODE_ENV === 'production' || Boolean(env.RENDER);
}

export const config = {
  port: Number(process.env.PORT ?? 3000),
  nodeEnv: process.env.NODE_ENV ?? 'development',
  databaseUrl: required('DATABASE_URL'),
  jwtSecret: required('JWT_SECRET'),
  jwtExpiresIn: capJwtExpiresIn(process.env.JWT_EXPIRES_IN),
  // Opcional: URL de HookRelay (u otro receptor) para emitir webhooks
  // al crear/cancelar/promover inscripciones y al cancelar quedadas.
  // Si no está configurada, no se emite nada y la app funciona igual.
  hookrelayUrl: process.env.HOOKRELAY_URL || undefined,
  // Email opcional (Fase 4) para la notificación de promoción y los
  // recordatorios de quedadas. Sin estas variables no se envía nada
  // y la app funciona igual (mismo patrón que los webhooks).
  // SMTP_USER y SMTP_PASS son opcionales: algunos servidores no
  // exigen autenticación. SMTP_FROM es el remitente que verán los
  // destinatarios. No inventar credenciales: van en .env.
  smtpHost: process.env.SMTP_HOST || undefined,
  smtpPort: Number(process.env.SMTP_PORT ?? 587),
  smtpUser: process.env.SMTP_USER || undefined,
  smtpPass: process.env.SMTP_PASS || undefined,
  smtpFrom: process.env.SMTP_FROM || undefined,
  // Siembra automática de datos de demo al arrancar (solo si la BD
  // está vacía, 0 usuarios). En Render (plan free, sin Shell) es la
  // única forma de poblar la BD de producción. Por defecto false.
  seedOnBoot: process.env.SEED_ON_BOOT === 'true',
  // Ver shouldTrustProxy: app.set('trust proxy', 1) solo si esto.
  trustProxy: shouldTrustProxy(process.env),
  // Rate limiting de /auth (por IP).
  rateLimitAuthMax: Number(process.env.RATE_LIMIT_AUTH_MAX ?? 30),
  rateLimitAuthWindowMs: Number(process.env.RATE_LIMIT_AUTH_WINDOW_MS ?? 60_000),
} as const;

// En producción el secreto JWT no puede ser débil ni un valor por defecto:
// si falta o es corto, la app no arranca. En desarrollo/test no se exige.
if (config.nodeEnv === 'production') {
  const weakSecrets = ['change-me', 'secret', 'sendera-secret', 'dev-secret'];
  if (config.jwtSecret.length < 32 || weakSecrets.includes(config.jwtSecret)) {
    throw new Error(
      'JWT_SECRET no es válido en producción: debe tener al menos 32 caracteres y no ser un valor por defecto.',
    );
  }
}
