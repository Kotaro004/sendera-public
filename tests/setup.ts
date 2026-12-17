// Setup de Vitest: se ejecuta ANTES de importar los módulos de src,
// porque `src/config/env.ts` exige DATABASE_URL y JWT_SECRET al importarse.
// Valores solo para tests. En la app real vienen de .env.
process.env.DATABASE_URL =
  process.env.DATABASE_URL ?? 'postgresql://sendera:sendera_dev@localhost:5432/sendera?schema=public';
process.env.JWT_SECRET = process.env.JWT_SECRET ?? 'test-secret-para-vitests-solo';
process.env.JWT_EXPIRES_IN = process.env.JWT_EXPIRES_IN ?? '24h';
// Contraseña de los usuarios de seed en tests (ver src/lib/seed.ts).
// Solo para la BD de test, nunca en producción.
process.env.SEED_PASSWORD = process.env.SEED_PASSWORD ?? 'seed-test-password-123';
process.env.NODE_ENV = 'test';
// La suite completa hace ~35 llamadas a /auth (registros, logins y
// cambios de contraseña). Con el límite de producción (30/min) los
// tests se pisarían entre sí con 429; en tests se sube a 60 y el
// test de rate limiting comprueba el 429 con más intentos.
process.env.RATE_LIMIT_AUTH_MAX = process.env.RATE_LIMIT_AUTH_MAX ?? '60';
