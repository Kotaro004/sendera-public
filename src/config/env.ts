import 'dotenv/config';

function required(name: string, fallback?: string): string {
  const value = process.env[name] ?? fallback;
  if (!value) {
    throw new Error(`Falta la variable de entorno ${name}. Copia .env.example a .env y rellénala.`);
  }
  return value;
}

export const config = {
  port: Number(process.env.PORT ?? 3000),
  nodeEnv: process.env.NODE_ENV ?? 'development',
  databaseUrl: required('DATABASE_URL'),
  jwtSecret: required('JWT_SECRET'),
  jwtExpiresIn: process.env.JWT_EXPIRES_IN ?? '7d',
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
