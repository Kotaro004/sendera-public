// Sendera — tests de integración con PostgreSQL real.
//
// Usan una base de datos de test separada (sendera_test), nunca la de
// desarrollo. Si la BD de test no existe o no responde, todos los tests
// se saltan (no fallan) para no romper `npm test` en otras máquinas.
//
// La app se importa de forma dinámica DESPUÉS de poner
// process.env.DATABASE_URL a la BD de test, porque el cliente Prisma
// singleton se crea al importar src/lib/prisma.ts.
//
// Para ejecutar solo estos tests:
//   npm run test:integration
// Para crear la BD de test (una vez):
//   sudo -u postgres psql -c "CREATE DATABASE sendera_test OWNER sendera;"
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import bcrypt from 'bcryptjs';
import { PrismaClient } from '@prisma/client';
import { beforeAll, afterAll, beforeEach, describe, expect, it } from 'vitest';
import request from 'supertest';
import { signToken } from '../src/utils/jwt';

const TEST_DATABASE_URL =
  process.env.TEST_DATABASE_URL ??
  'postgresql://sendera:sendera_dev@localhost:5432/sendera_test?schema=public';
const TEST_PORT = Number(process.env.TEST_PORT ?? 3101);
const PROJECT_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

// ¿Está disponible la BD de test? Se comprueba una vez, antes de
// definir los tests, para poder saltarlos si no existe.
const probe = new PrismaClient({ datasourceUrl: TEST_DATABASE_URL });
let DB_AVAILABLE = false;
try {
  await probe.$queryRaw`SELECT 1`;
  DB_AVAILABLE = true;
} catch {
  DB_AVAILABLE = false;
} finally {
  await probe.$disconnect();
}

describe.skipIf(!DB_AVAILABLE)('integración con PostgreSQL real', () => {
  let app: ReturnType<typeof import('../src/app')['createApp']>;
  let api: ReturnType<typeof request>;
  let seedDatabase: typeof import('../src/lib/seed')['seedDatabase'];
  let neutralizeDemoAccounts: typeof import('../src/lib/demoAccounts')['neutralizeDemoAccounts'];
  let server: ReturnType<ReturnType<typeof import('express')>['listen']>;
  const testPrisma = new PrismaClient({ datasourceUrl: TEST_DATABASE_URL });

  const baseUrl = `http://127.0.0.1:${TEST_PORT}`;

  beforeAll(async () => {
    process.env.DATABASE_URL = TEST_DATABASE_URL;
    process.env.JWT_SECRET = process.env.JWT_SECRET ?? 'sendera-test-jwt-secret-para-tests';
    process.env.NODE_ENV = 'test';

    // En esta VM los binarios de Prisma no se descargan desde Node:
    // se apunta a los ya descargados en node_modules/@prisma/engines.
    const enginesDir = path.join(PROJECT_ROOT, 'node_modules', '@prisma', 'engines');
    const schemaEngine = path.join(enginesDir, 'schema-engine-debian-openssl-3.0.x');
    const queryEngine = path.join(enginesDir, 'libquery_engine-debian-openssl-3.0.x.so.node');
    const env = { ...process.env, DATABASE_URL: TEST_DATABASE_URL };
    if (fs.existsSync(schemaEngine)) env.PRISMA_SCHEMA_ENGINE_BINARY = schemaEngine;
    if (fs.existsSync(queryEngine)) env.PRISMA_QUERY_ENGINE_LIBRARY = queryEngine;

    execFileSync('npx', ['prisma', 'migrate', 'deploy'], {
      cwd: PROJECT_ROOT,
      env,
      stdio: 'pipe',
    });

    const { createApp } = await import('../src/app');
    app = createApp();
    api = request(app);
    // El seed usa el cliente Prisma singleton de src/lib/prisma, que
    // se crea al importar con DATABASE_URL ya apuntando a la BD de test.
    const seedModule = await import('../src/lib/seed');
    seedDatabase = seedModule.seedDatabase;
    neutralizeDemoAccounts = (await import('../src/lib/demoAccounts')).neutralizeDemoAccounts;
    await new Promise<void>((resolve) => {
      server = app.listen(TEST_PORT, '127.0.0.1', () => resolve());
    });
    // Espera a que el servidor responda.
    for (let i = 0; i < 20; i++) {
      try {
        const res = await fetch(`${baseUrl}/health`);
        if (res.ok) break;
      } catch {
        // Todavía arrancando.
      }
      await new Promise((r) => setTimeout(r, 200));
    }
  }, 60_000);

  afterAll(async () => {
    await new Promise<void>((resolve) => {
      if (server) server.close(() => resolve());
      else resolve();
    });
    await testPrisma.$disconnect();
  });

  beforeEach(async () => {
    await testPrisma.$executeRaw`TRUNCATE "notifications", "comments", "proposal_votes", "meetup_proposals", "registrations", "favorites", "ratings", "meetups", "routes", "users" RESTART IDENTITY CASCADE`;
  });

  async function register(name: string, email: string, role = 'PARTICIPANT') {
    const res = await api
      .post('/auth/register')
      .send({ name, email, password: 'Test12345!', role });
    expect(res.status).toBe(201);
    return res.body as { user: { id: string; role: string }; token: string };
  }

  // Crea un usuario directamente en la BD de test y devuelve su token
  // firmado, sin pasar por /auth. Se usa en los tests de la Fase 4
  // para no agotar el rate limiting de /auth (60/min por IP en tests,
  // ver tests/setup.ts): la suite completa ya hace ~35 llamadas a
  // /auth y el test de rate limiting debe seguir siendo el último
  // en ver un 429. La contraseña es la misma que en `register`
  // ('Test12345!').
  async function createUser(
    name: string,
    email: string,
    role: 'PARTICIPANT' | 'ORGANIZER' | 'ADMIN' = 'PARTICIPANT',
  ) {
    const passwordHash = await bcrypt.hash('Test12345!', 10);
    const user = await testPrisma.user.create({
      data: { name, email, passwordHash, role },
    });
    const token = signToken({ sub: user.id, email: user.email, role: user.role, tokenVersion: user.tokenVersion });
    return { user: { id: user.id, role: user.role }, token };
  }

  async function createRoute(token: string, overrides: Record<string, unknown> = {}) {
    const res = await api
      .post('/routes')
      .set('Authorization', `Bearer ${token}`)
      .send({
        title: 'Collserola: Tibidabo - Vallvidrera',
        description: 'Ruta circular por Collserola con vistas a Barcelona.',
        zone: 'Collserola',
        distanceKm: 12.5,
        elevationM: 350,
        durationMin: 240,
        difficulty: 'MEDIA',
        terrainType: 'Sendero',
        ...overrides,
      });
    expect(res.status).toBe(201);
    return res.body;
  }

  async function createMeetup(token: string, routeId: string, totalSpots = 1) {
    const date = new Date(Date.now() + 14 * 24 * 60 * 60 * 1000).toISOString();
    const res = await api
      .post('/meetups')
      .set('Authorization', `Bearer ${token}`)
      .send({
        routeId,
        dateTime: date,
        meetingPoint: 'Parada FGC Tibidabo',
        totalSpots,
        description: 'Quedada de prueba',
      });
    expect(res.status).toBe(201);
    return res.body;
  }

  it('promociona de lista de espera al cancelar una inscripción', async () => {
    const org = await register('Marta', 'marta@test.local', 'ORGANIZER');
    const a = await register('Aina', 'aina@test.local');
    const b = await register('Bruno', 'bruno@test.local');
    const c = await register('Carla', 'carla@test.local');

    const route = await createRoute(org.token);
    const meetup = await createMeetup(org.token, route.id, 1);

    const regA = await api.post(`/meetups/${meetup.id}/registrations`).set('Authorization', `Bearer ${a.token}`);
    expect(regA.body.status).toBe('CONFIRMADA');
    const regB = await api.post(`/meetups/${meetup.id}/registrations`).set('Authorization', `Bearer ${b.token}`);
    expect(regB.body.status).toBe('LISTA_ESPERA');
    const regC = await api.post(`/meetups/${meetup.id}/registrations`).set('Authorization', `Bearer ${c.token}`);
    expect(regC.body.status).toBe('LISTA_ESPERA');

    // A cancela: B debe promocionar a CONFIRMADA, C sigue en espera.
    const cancel = await api
      .delete(`/meetups/${meetup.id}/registrations/me`)
      .set('Authorization', `Bearer ${a.token}`);
    expect(cancel.status).toBe(200);
    expect(cancel.body.status).toBe('CANCELADA');
    expect(cancel.body.promoted.map((p: { userId: string }) => p.userId)).toContain(b.user.id);

    // El detalle completo (canceladas y espera) lo ve el organizador.
    const detail = await api.get(`/meetups/${meetup.id}`).set('Authorization', `Bearer ${org.token}`);
    const byUser = new Map(detail.body.registrations.map((r: { userId: string; status: string }) => [r.userId, r.status]));
    expect(byUser.get(a.user.id)).toBe('CANCELADA');
    expect(byUser.get(b.user.id)).toBe('CONFIRMADA');
    expect(byUser.get(c.user.id)).toBe('LISTA_ESPERA');
  });

  it('no sobre-reserva con inscripciones concurrentes', async () => {
    const org = await register('Marta', 'marta@test.local', 'ORGANIZER');
    const a = await register('Aina', 'aina@test.local');
    const b = await register('Bruno', 'bruno@test.local');
    const c = await register('Carla', 'carla@test.local');

    const route = await createRoute(org.token);
    const meetup = await createMeetup(org.token, route.id, 1);

    // Dos usuarios distintos a la vez, una sola plaza.
    const [r1, r2] = await Promise.all([
      api.post(`/meetups/${meetup.id}/registrations`).set('Authorization', `Bearer ${a.token}`),
      api.post(`/meetups/${meetup.id}/registrations`).set('Authorization', `Bearer ${b.token}`),
    ]);
    const statuses = [r1.body.status, r2.body.status].sort();
    expect(r1.status).toBe(201);
    expect(r2.status).toBe(201);
    expect(statuses).toEqual(['CONFIRMADA', 'LISTA_ESPERA']);

    // La misma usuaria (Carla, aún no inscrita) dos veces a la vez:
    // una 201 y una 409, nunca dos inscripciones.
    const [r3, r4] = await Promise.all([
      api.post(`/meetups/${meetup.id}/registrations`).set('Authorization', `Bearer ${c.token}`),
      api.post(`/meetups/${meetup.id}/registrations`).set('Authorization', `Bearer ${c.token}`),
    ]);
    expect([r3.status, r4.status].sort()).toEqual([201, 409]);
  });

  it('favoritos y valoraciones', async () => {
    const org = await register('Marta', 'marta@test.local', 'ORGANIZER');
    const user = await register('Jordi', 'jordi@test.local');
    const route = await createRoute(org.token);

    const fav = await api.post(`/routes/${route.id}/favorite`).set('Authorization', `Bearer ${user.token}`);
    expect(fav.status).toBe(201);
    // Idempotente: volver a marcar no duplica.
    const fav2 = await api.post(`/routes/${route.id}/favorite`).set('Authorization', `Bearer ${user.token}`);
    expect(fav2.status).toBe(201);

    const mine = await api.get('/me/favorites').set('Authorization', `Bearer ${user.token}`);
    expect(mine.body.map((f: { route: { id: string } }) => f.route.id)).toContain(route.id);

    const rate1 = await api
      .post(`/routes/${route.id}/ratings`)
      .set('Authorization', `Bearer ${user.token}`)
      .send({ score: 5, comment: 'Muy buena ruta' });
    expect(rate1.status).toBe(201);
    expect(rate1.body.score).toBe(5);

    // Una valoración por usuario: se actualiza, no se duplica.
    const rate2 = await api
      .post(`/routes/${route.id}/ratings`)
      .set('Authorization', `Bearer ${user.token}`)
      .send({ score: 3 });
    expect(rate2.status).toBe(201);
    expect(rate2.body.score).toBe(3);

    const ratings = await api.get(`/routes/${route.id}/ratings`);
    expect(ratings.body.total).toBe(1);
    expect(Number(ratings.body.average)).toBe(3);

    const bad = await api
      .post(`/routes/${route.id}/ratings`)
      .set('Authorization', `Bearer ${user.token}`)
      .send({ score: 0 });
    expect(bad.status).toBe(400);

    const gone = await api.delete(`/routes/${route.id}/favorite`).set('Authorization', `Bearer ${user.token}`);
    expect(gone.status).toBe(200);
    const mineAfter = await api.get('/me/favorites').set('Authorization', `Bearer ${user.token}`);
    expect(mineAfter.body).toHaveLength(0);
  });

  it('editar y cancelar quedada solo el organizador', async () => {
    const org = await register('Marta', 'marta@test.local', 'ORGANIZER');
    const user = await register('Jordi', 'jordi@test.local');
    const route = await createRoute(org.token);
    const meetup = await createMeetup(org.token, route.id, 1);

    // Un participante no puede editarla.
    const forbidden = await api
      .patch(`/meetups/${meetup.id}`)
      .set('Authorization', `Bearer ${user.token}`)
      .send({ meetingPoint: 'Otro sitio' });
    expect(forbidden.status).toBe(403);

    // La organizadora se inscribe y otro usuario queda en espera.
    await api.post(`/meetups/${meetup.id}/registrations`).set('Authorization', `Bearer ${org.token}`);
    const wait = await api.post(`/meetups/${meetup.id}/registrations`).set('Authorization', `Bearer ${user.token}`);
    expect(wait.body.status).toBe('LISTA_ESPERA');

    // Ampliar plazas promociona al de lista de espera.
    const edited = await api
      .patch(`/meetups/${meetup.id}`)
      .set('Authorization', `Bearer ${org.token}`)
      .send({ totalSpots: 2, meetingPoint: 'Parada FGC Vallvidrera' });
    expect(edited.status).toBe(200);
    expect(edited.body.meetingPoint).toBe('Parada FGC Vallvidrera');
    expect(edited.body.totalSpots).toBe(2);

    const detail = await api.get(`/meetups/${meetup.id}`);
    const byUser = new Map(detail.body.registrations.map((r: { userId: string; status: string }) => [r.userId, r.status]));
    expect(byUser.get(user.user.id)).toBe('CONFIRMADA');

    // Cancelar la quedada cancela también sus inscripciones.
    const cancelled = await api.post(`/meetups/${meetup.id}/cancel`).set('Authorization', `Bearer ${org.token}`);
    expect(cancelled.status).toBe(200);
    expect(cancelled.body.status).toBe('CANCELADA');
    const after = await api.get(`/meetups/${meetup.id}`).set('Authorization', `Bearer ${org.token}`);
    expect(after.body.registrations.length).toBeGreaterThan(0);
    expect(after.body.registrations.every((r: { status: string }) => r.status === 'CANCELADA')).toBe(true);

    // Ya cancelada, no se puede editar.
    const again = await api
      .patch(`/meetups/${meetup.id}`)
      .set('Authorization', `Bearer ${org.token}`)
      .send({ meetingPoint: 'Otro sitio' });
    expect(again.status).toBe(400);
  });

  it('paginación y filtros en rutas y quedadas', async () => {
    const org = await register('Marta', 'marta@test.local', 'ORGANIZER');
    await createRoute(org.token, { title: 'Ruta A Collserola', zone: 'Collserola', difficulty: 'FACIL' });
    await createRoute(org.token, { title: 'Ruta B Montseny', description: 'Ruta por los hayedos del Montseny.', zone: 'Montseny', difficulty: 'MEDIA' });
    await createRoute(org.token, { title: 'Ruta C Montserrat', zone: 'Montserrat', difficulty: 'DIFICIL' });

    const page1 = await api.get('/routes?limit=2&page=1');
    expect(page1.body.data).toHaveLength(2);
    expect(page1.body.total).toBe(3);
    expect(page1.body.totalPages).toBe(2);
    const page2 = await api.get('/routes?limit=2&page=2');
    expect(page2.body.data).toHaveLength(1);

    const filtered = await api.get('/routes?zone=Collserola');
    expect(filtered.body.total).toBe(1);
    expect(filtered.body.data[0].zone).toBe('Collserola');

    const byDifficulty = await api.get('/routes?difficulty=DIFICIL');
    expect(byDifficulty.body.total).toBe(1);

    const routes = await api.get('/routes');
    const meetup = await createMeetup(org.token, routes.body.data[0].id, 5);
    const future = await api.get(`/meetups?dateFrom=${new Date(Date.now() + 86400000).toISOString()}`);
    expect(future.body.data.map((m: { id: string }) => m.id)).toContain(meetup.id);
    const past = await api.get(`/meetups?dateTo=${new Date(Date.now() - 86400000).toISOString()}`);
    expect(past.body.total).toBe(0);
  });

  it('endpoints /me', async () => {
    const org = await register('Marta', 'marta@test.local', 'ORGANIZER');
    const user = await register('Jordi', 'jordi@test.local');
    const route = await createRoute(org.token);
    const meetup = await createMeetup(org.token, route.id, 5);
    await api.post(`/meetups/${meetup.id}/registrations`).set('Authorization', `Bearer ${user.token}`);

    const myMeetups = await api.get('/me/meetups').set('Authorization', `Bearer ${org.token}`);
    expect(myMeetups.body.data.map((m: { id: string }) => m.id)).toContain(meetup.id);
    const myMeetupsEmpty = await api.get('/me/meetups').set('Authorization', `Bearer ${user.token}`);
    expect(myMeetupsEmpty.body.total).toBe(0);

    const myRegs = await api.get('/me/registrations').set('Authorization', `Bearer ${user.token}`);
    expect(myRegs.status).toBe(200);
    expect(myRegs.body.total).toBe(1);
    expect(myRegs.body.data).toHaveLength(1);
    expect(myRegs.body.data[0].status).toBe('CONFIRMADA');
    expect(myRegs.body.data[0].meetup.route.title).toContain('Collserola');

    const anon = await api.get('/me/registrations');
    expect(anon.status).toBe(401);
  });

  it('seedDatabase crea los datos de demo y es idempotente', async () => {
    await seedDatabase();

    expect(await testPrisma.user.count()).toBe(5);
    expect(await testPrisma.route.count()).toBe(7);
    expect(await testPrisma.meetup.count()).toBe(1);
    expect(await testPrisma.registration.count()).toBe(3);

    const marta = await testPrisma.user.findUnique({ where: { email: 'marta@sendera.test' } });
    expect(marta?.name).toBe('Marta Soler');
    expect(marta?.role).toBe('ORGANIZER');

    // Admin del seed (Fase 3).
    const admin = await testPrisma.user.findUnique({ where: { email: 'admin@sendera.test' } });
    expect(admin?.name).toBe('Admin Sendera');
    expect(admin?.role).toBe('ADMIN');

    // Rutas de Wikiloc (Fase 3): 4 nuevas con datos orientativos.
    const titles = (await testPrisma.route.findMany({ select: { title: true } })).map((r) => r.title);
    expect(titles).toContain('Garraf: Garraf – Vallcarca – Sitges');
    expect(titles).toContain('Sant Llorenç del Munt: La Mola por el Camí dels Monjos');
    expect(titles).toContain('Collserola: Baixador de Vallvidrera – Tibidabo – Carretera de les Aigües');
    expect(titles).toContain('Montserrat: Funicular de Sant Joan – Sant Jeroni – Monestir');
    const garraf = await testPrisma.route.findFirst({ where: { title: 'Garraf: Garraf – Vallcarca – Sitges' } });
    expect(garraf?.distanceKm).toBe(15.5);
    expect(garraf?.elevationM).toBe(575);

    const meetup = await testPrisma.meetup.findFirst({
      include: { registrations: true, route: true },
    });
    expect(meetup?.totalSpots).toBe(2);
    expect(meetup?.route.title).toContain('Collserola');
    const statuses = meetup?.registrations.map((r) => r.status).sort();
    expect(statuses).toEqual(['CONFIRMADA', 'CONFIRMADA', 'LISTA_ESPERA']);

    // Segunda llamada seguida: no duplica nada.
    await seedDatabase();
    expect(await testPrisma.user.count()).toBe(5);
    expect(await testPrisma.route.count()).toBe(7);
    expect(await testPrisma.meetup.count()).toBe(1);
    expect(await testPrisma.registration.count()).toBe(3);
  });

  it('neutralización de cuentas demo: contraseña aleatoria, sin borrar contenido, idempotente', async () => {
    // Cuenta demo "anterior al arreglo": demoNeutralizedAt null y
    // contraseña conocida por el test, con contenido propio.
    const passwordHash = await bcrypt.hash('ClaveConocida123', 10);
    const demo = await testPrisma.user.create({
      data: { name: 'Admin Sendera', email: 'admin@sendera.test', passwordHash, role: 'ADMIN' },
    });
    const route = await testPrisma.route.create({
      data: {
        title: 'Ruta del admin demo', description: 'Contenido que debe sobrevivir.',
        zone: 'Collserola', distanceKm: 5, elevationM: 100, durationMin: 60,
        difficulty: 'FACIL', terrainType: 'Sendero', createdById: demo.id,
      },
    });
    const tokenBefore = signToken({ sub: demo.id, email: demo.email, role: demo.role, tokenVersion: demo.tokenVersion });
    expect((await api.get('/me').set('Authorization', `Bearer ${tokenBefore}`)).status).toBe(200);

    expect(await neutralizeDemoAccounts()).toBe(1);

    // Ya no se puede entrar con la contraseña anterior y el token
    // emitido antes queda invalidado (tokenVersion+1).
    const login = await api.post('/auth/login')
      .send({ email: 'admin@sendera.test', password: 'ClaveConocida123' });
    expect(login.status).toBe(401);
    expect((await api.get('/me').set('Authorization', `Bearer ${tokenBefore}`)).status).toBe(401);

    // Contenido y cuenta intactos; marca puesta.
    const after = await testPrisma.user.findUnique({ where: { id: demo.id } });
    expect(after?.demoNeutralizedAt).not.toBeNull();
    expect(after?.tokenVersion).toBe(demo.tokenVersion + 1);
    expect(await testPrisma.route.findUnique({ where: { id: route.id } })).not.toBeNull();

    // Idempotente: segunda pasada no toca nada.
    expect(await neutralizeDemoAccounts()).toBe(0);
    const again = await testPrisma.user.findUnique({ where: { id: demo.id } });
    expect(again?.passwordHash).toBe(after?.passwordHash);
  });

  it('búsqueda de texto en rutas y quedadas (Fase 3)', async () => {
    const org = await register('Marta', 'marta@test.local', 'ORGANIZER');
    const coll = await createRoute(org.token, { title: 'Collserola: Tibidabo - Vallvidrera', zone: 'Collserola' });
    await createRoute(org.token, { title: 'Ruta B Montseny', description: 'Ruta por los hayedos del Montseny.', zone: 'Montseny', difficulty: 'MEDIA' });
    const garraf = await createRoute(org.token, {
      title: 'Ruta C Garraf',
      description: 'Vistas al mar y acantilados de Sitges.',
      zone: 'Garraf',
      difficulty: 'FACIL',
    });

    // Insensible a mayúsculas: título, zona y descripción.
    const q1 = await api.get('/routes?q=collserola');
    expect(q1.body.total).toBe(1);
    const q2 = await api.get('/routes?q=MONTSENY');
    expect(q2.body.total).toBe(1);
    const q3 = await api.get('/routes?q=acantilados');
    expect(q3.body.total).toBe(1);
    expect(q3.body.data[0].id).toBe(garraf.id);
    const q4 = await api.get('/routes?q=inexistente');
    expect(q4.body.total).toBe(0);
    // Se combina con los filtros: q + zone que no coincide = vacío.
    const q5 = await api.get('/routes?q=collserola&zone=Montseny');
    expect(q5.body.total).toBe(0);

    // En quedadas busca por título de ruta, punto de encuentro y descripción.
    const meetup = await createMeetup(org.token, coll.id, 5);
    const m1 = await api.get('/meetups?q=tibidabo');
    expect(m1.body.data.map((m: { id: string }) => m.id)).toContain(meetup.id);
    const m2 = await api.get('/meetups?q=collserola');
    expect(m2.body.data.map((m: { id: string }) => m.id)).toContain(meetup.id);
    const m3 = await api.get('/meetups?q=zzz-no-existe');
    expect(m3.body.total).toBe(0);
  });

  it('notificaciones al promocionar de lista de espera (Fase 3)', async () => {
    const org = await register('Marta', 'marta@test.local', 'ORGANIZER');
    const a = await register('Aina', 'aina@test.local');
    const b = await register('Bruno', 'bruno@test.local');
    const c = await register('Carla', 'carla@test.local');

    const route = await createRoute(org.token);
    const meetup = await createMeetup(org.token, route.id, 1);
    await api.post(`/meetups/${meetup.id}/registrations`).set('Authorization', `Bearer ${a.token}`);
    await api.post(`/meetups/${meetup.id}/registrations`).set('Authorization', `Bearer ${b.token}`);
    await api.post(`/meetups/${meetup.id}/registrations`).set('Authorization', `Bearer ${c.token}`);

    // Nadie tiene notificaciones todavía.
    const none = await api.get('/me/notifications/unread-count').set('Authorization', `Bearer ${b.token}`);
    expect(none.body.unread).toBe(0);

    // A cancela: B promociona y recibe la notificación, C no.
    await api.delete(`/meetups/${meetup.id}/registrations/me`).set('Authorization', `Bearer ${a.token}`);
    const notifs = await api.get('/me/notifications').set('Authorization', `Bearer ${b.token}`);
    expect(notifs.body.total).toBe(1);
    expect(notifs.body.data[0].type).toBe('PROMOTED');
    expect(notifs.body.data[0].read).toBe(false);
    expect(notifs.body.data[0].meetupId).toBe(meetup.id);
    expect(notifs.body.data[0].title).toContain('Collserola');
    // La notificación también lleva su versión en catalán (v0.6.0).
    expect(notifs.body.data[0].titleCa).toContain('Tens plaça');
    expect(notifs.body.data[0].messageCa).toContain("llista d'espera");
    const unread = await api.get('/me/notifications/unread-count').set('Authorization', `Bearer ${b.token}`);
    expect(unread.body.unread).toBe(1);
    const unreadC = await api.get('/me/notifications/unread-count').set('Authorization', `Bearer ${c.token}`);
    expect(unreadC.body.unread).toBe(0);

    // Marcar como leída: el contador baja a 0.
    const notifId = notifs.body.data[0].id;
    const read = await api
      .patch(`/me/notifications/${notifId}/read`)
      .set('Authorization', `Bearer ${b.token}`);
    expect(read.status).toBe(200);
    expect(read.body.read).toBe(true);
    const unreadAfter = await api.get('/me/notifications/unread-count').set('Authorization', `Bearer ${b.token}`);
    expect(unreadAfter.body.unread).toBe(0);

    // La notificación es solo de Bruno: Aina no puede marcarla como leída.
    const other = await api
      .patch(`/me/notifications/${notifId}/read`)
      .set('Authorization', `Bearer ${a.token}`);
    expect(other.status).toBe(404);
    const anon = await api.get('/me/notifications');
    expect(anon.status).toBe(401);

    // Ampliar plazas también promociona y notifica (C pasa a CONFIRMADA).
    const edited = await api
      .patch(`/meetups/${meetup.id}`)
      .set('Authorization', `Bearer ${org.token}`)
      .send({ totalSpots: 3 });
    expect(edited.status).toBe(200);
    const unreadC2 = await api.get('/me/notifications/unread-count').set('Authorization', `Bearer ${c.token}`);
    expect(unreadC2.body.unread).toBe(1);
  });

  it('plazo de cancelación (Fase 3)', async () => {
    const org = await register('Marta', 'marta@test.local', 'ORGANIZER');
    const user = await register('Jordi', 'jordi@test.local');
    const route = await createRoute(org.token);

    // Quedada dentro de 2 h con plazo por defecto (24 h): no se puede cancelar.
    const soon = new Date(Date.now() + 2 * 60 * 60 * 1000).toISOString();
    const mSoon = await api
      .post('/meetups')
      .set('Authorization', `Bearer ${org.token}`)
      .send({ routeId: route.id, dateTime: soon, meetingPoint: 'Parada FGC Tibidabo', totalSpots: 5 });
    expect(mSoon.status).toBe(201);
    expect(mSoon.body.cancelCutoffHours).toBe(24);
    await api.post(`/meetups/${mSoon.body.id}/registrations`).set('Authorization', `Bearer ${user.token}`);
    const blocked = await api
      .delete(`/meetups/${mSoon.body.id}/registrations/me`)
      .set('Authorization', `Bearer ${user.token}`);
    expect(blocked.status).toBe(400);
    expect(blocked.body.error.code).toBe('CANCELLATION_CLOSED');

    // Con plazo 0 se puede cancelar hasta que empiece la quedada.
    const mZero = await api
      .post('/meetups')
      .set('Authorization', `Bearer ${org.token}`)
      .send({ routeId: route.id, dateTime: soon, meetingPoint: 'Parada FGC Tibidabo', totalSpots: 5, cancelCutoffHours: 0 });
    expect(mZero.status).toBe(201);
    await api.post(`/meetups/${mZero.body.id}/registrations`).set('Authorization', `Bearer ${user.token}`);
    const allowed = await api
      .delete(`/meetups/${mZero.body.id}/registrations/me`)
      .set('Authorization', `Bearer ${user.token}`);
    expect(allowed.status).toBe(200);

    // El plazo se puede editar al editar la quedada.
    const mFar = await createMeetup(org.token, route.id, 5);
    const edited = await api
      .patch(`/meetups/${mFar.id}`)
      .set('Authorization', `Bearer ${org.token}`)
      .send({ cancelCutoffHours: 48 });
    expect(edited.status).toBe(200);
    expect(edited.body.cancelCutoffHours).toBe(48);
    // Y una quedada lejana se puede cancelar sin problema.
    await api.post(`/meetups/${mFar.id}/registrations`).set('Authorization', `Bearer ${user.token}`);
    const ok = await api
      .delete(`/meetups/${mFar.id}/registrations/me`)
      .set('Authorization', `Bearer ${user.token}`);
    expect(ok.status).toBe(200);
  });

  it('confirmación de asistencia (Fase 3)', async () => {
    const org = await register('Marta', 'marta@test.local', 'ORGANIZER');
    const a = await register('Aina', 'aina@test.local');
    const b = await register('Bruno', 'bruno@test.local');
    const c = await register('Carla', 'carla@test.local');
    const route = await createRoute(org.token);
    const meetup = await createMeetup(org.token, route.id, 1);

    // Sin inscripción: 404.
    const none = await api
      .post(`/meetups/${meetup.id}/registrations/me/confirm`)
      .set('Authorization', `Bearer ${c.token}`);
    expect(none.status).toBe(404);

    await api.post(`/meetups/${meetup.id}/registrations`).set('Authorization', `Bearer ${a.token}`);
    const wait = await api.post(`/meetups/${meetup.id}/registrations`).set('Authorization', `Bearer ${b.token}`);
    expect(wait.body.status).toBe('LISTA_ESPERA');

    // En lista de espera no se puede confirmar.
    const waitConfirm = await api
      .post(`/meetups/${meetup.id}/registrations/me/confirm`)
      .set('Authorization', `Bearer ${b.token}`);
    expect(waitConfirm.status).toBe(400);

    // Confirmada y antes de empezar: 200.
    const ok = await api
      .post(`/meetups/${meetup.id}/registrations/me/confirm`)
      .set('Authorization', `Bearer ${a.token}`);
    expect(ok.status).toBe(200);
    expect(ok.body.attendanceConfirmed).toBe(true);

    // La organizadora ve quién ha confirmado en el detalle.
    const detail = await api.get(`/meetups/${meetup.id}`).set('Authorization', `Bearer ${org.token}`);
    const byUser = new Map(detail.body.registrations.map((r: { userId: string; attendanceConfirmed: boolean }) => [r.userId, r.attendanceConfirmed]));
    expect(byUser.get(a.user.id)).toBe(true);
    expect(byUser.get(b.user.id)).toBe(false);
    const aina = detail.body.registrations.find((r: { userId: string }) => r.userId === a.user.id);
    expect(aina.user.name).toBe('Aina');

    // Una vez empezada la quedada, ya no se puede confirmar.
    await testPrisma.meetup.update({
      where: { id: meetup.id },
      data: { dateTime: new Date(Date.now() - 60 * 60 * 1000) },
    });
    const late = await api
      .post(`/meetups/${meetup.id}/registrations/me/confirm`)
      .set('Authorization', `Bearer ${a.token}`);
    expect(late.status).toBe(400);
  });

  it('panel de ADMIN (Fase 3)', async () => {
    await seedDatabase();
    const login = await api
      .post('/auth/login')
      .send({ email: 'admin@sendera.test', password: process.env.SEED_PASSWORD as string });
    expect(login.status).toBe(200);
    const adminToken = login.body.token;
    expect(login.body.user.role).toBe('ADMIN');

    const stats = await api.get('/admin/stats').set('Authorization', `Bearer ${adminToken}`);
    expect(stats.status).toBe(200);
    expect(stats.body.users).toBe(5);
    expect(stats.body.routes).toBe(7);
    expect(stats.body.meetups).toBe(1);
    expect(stats.body.registrations.total).toBe(3);
    expect(stats.body.registrations.byStatus).toEqual({ CONFIRMADA: 2, LISTA_ESPERA: 1, CANCELADA: 0 });
    expect(stats.body.notifications.total).toBe(0);
    expect(stats.body.notifications.unread).toBe(0);

    const users = await api.get('/admin/users').set('Authorization', `Bearer ${adminToken}`);
    expect(users.status).toBe(200);
    expect(users.body.total).toBe(5);
    const admins = await api.get('/admin/users?role=ADMIN').set('Authorization', `Bearer ${adminToken}`);
    expect(admins.body.total).toBe(1);
    expect(admins.body.data[0].email).toBe('admin@sendera.test');

    // Cambiar el rol de un usuario.
    const jordi = users.body.data.find((u: { email: string }) => u.email === 'jordi@sendera.test');
    const changed = await api
      .patch(`/admin/users/${jordi.id}/role`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ role: 'ORGANIZER' });
    expect(changed.status).toBe(200);
    expect(changed.body.role).toBe('ORGANIZER');
    const badRole = await api
      .patch(`/admin/users/${jordi.id}/role`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ role: 'SUPERUSER' });
    expect(badRole.status).toBe(400);
    const missing = await api
      .patch('/admin/users/00000000-0000-0000-0000-000000000000/role')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ role: 'ORGANIZER' });
    expect(missing.status).toBe(404);

    // Un admin no puede cambiarse su propio rol.
    const adminUser = users.body.data.find((u: { email: string }) => u.email === 'admin@sendera.test');
    const self = await api
      .patch(`/admin/users/${adminUser.id}/role`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ role: 'PARTICIPANT' });
    expect(self.status).toBe(400);

    // Un PARTICIPANT recibe 403 en todo el panel.
    const userLogin = await api
      .post('/auth/login')
      .send({ email: 'laia@sendera.test', password: process.env.SEED_PASSWORD as string });
    const userToken = userLogin.body.token;
    const forbiddenStats = await api.get('/admin/stats').set('Authorization', `Bearer ${userToken}`);
    expect(forbiddenStats.status).toBe(403);
    const forbiddenUsers = await api.get('/admin/users').set('Authorization', `Bearer ${userToken}`);
    expect(forbiddenUsers.status).toBe(403);
    const forbiddenRole = await api
      .patch(`/admin/users/${jordi.id}/role`)
      .set('Authorization', `Bearer ${userToken}`)
      .send({ role: 'ADMIN' });
    expect(forbiddenRole.status).toBe(403);
    const forbiddenDelete = await api
      .delete(`/admin/routes/${stats.body.routes}`)
      .set('Authorization', `Bearer ${userToken}`);
    expect(forbiddenDelete.status).toBe(403);
    const anon = await api.get('/admin/stats');
    expect(anon.status).toBe(401);

    // Borrar una ruta y una quedada como admin.
    // Se borra la ruta de Garraf, que no tiene quedadas, para no
    // arrastrar la quedada del seed en cascada.
    const routes = await api.get('/routes');
    const garrafRoute = routes.body.data.find((r: { title: string }) => r.title.includes('Garraf'));
    const deletedRoute = await api.delete(`/admin/routes/${garrafRoute.id}`).set('Authorization', `Bearer ${adminToken}`);
    expect(deletedRoute.status).toBe(200);
    const gone = await api.get(`/routes/${garrafRoute.id}`);
    expect(gone.status).toBe(404);
    const deletedMeetup = await api
      .delete(`/admin/meetups/${stats.body.meetups}`)
      .set('Authorization', `Bearer ${adminToken}`);
    expect(deletedMeetup.status).toBe(404); // id inventado: no existe
    const meetups = await api.get('/meetups');
    const meetupId = meetups.body.data[0].id;
    const deleted = await api.delete(`/admin/meetups/${meetupId}`).set('Authorization', `Bearer ${adminToken}`);
    expect(deleted.status).toBe(200);
    const goneMeetup = await api.get(`/meetups/${meetupId}`);
    expect(goneMeetup.status).toBe(404);
  });

  it('la migración de datos de Wikiloc es idempotente y exige a Marta (Fase 3)', async () => {
    // Lee el SQL de la migración de datos (una sentencia INSERT por ruta).
    const migrationDir = fs
      .readdirSync(path.join(PROJECT_ROOT, 'prisma', 'migrations'))
      .find((d) => d.endsWith('_wikiloc_routes'));
    expect(migrationDir).toBeDefined();
    const sql = fs.readFileSync(
      path.join(PROJECT_ROOT, 'prisma', 'migrations', migrationDir as string, 'migration.sql'),
      'utf-8',
    );
    const statements = sql
      .split(/;\s*\n/)
      .map((s) => s.trim())
      .filter((s) => s.includes('INSERT INTO')); // el 1º lleva pegada la cabecera de comentarios
    expect(statements).toHaveLength(4);

    // Sin Marta: no inserta nada y no falla.
    for (const stmt of statements) {
      await testPrisma.$executeRawUnsafe(stmt);
    }
    expect(await testPrisma.route.count()).toBe(0);

    // Con Marta: inserta las 4 rutas de Wikiloc.
    const passwordHash = await bcrypt.hash('Test12345!', 10);
    await testPrisma.user.create({
      data: { name: 'Marta Soler', email: 'marta@sendera.test', passwordHash, role: 'ORGANIZER' },
    });
    for (const stmt of statements) {
      await testPrisma.$executeRawUnsafe(stmt);
    }
    expect(await testPrisma.route.count()).toBe(4);
    const titles = (await testPrisma.route.findMany({ select: { title: true } })).map((r) => r.title);
    expect(titles).toContain('Garraf: Garraf – Vallcarca – Sitges');

    // Segunda vez: no duplica nada.
    for (const stmt of statements) {
      await testPrisma.$executeRawUnsafe(stmt);
    }
    expect(await testPrisma.route.count()).toBe(4);
  });

  it('filtros por fecha y estado en GET /me/registrations (Fase 4)', async () => {
    const org = await createUser('Marta', 'marta@test.local', 'ORGANIZER');
    const user = await createUser('Jordi', 'jordi@test.local');
    const route = await createRoute(org.token);

    // Dos quedadas: una dentro de 14 días y otra dentro de 30.
    const soon = await api
      .post('/meetups')
      .set('Authorization', `Bearer ${org.token}`)
      .send({
        routeId: route.id,
        dateTime: new Date(Date.now() + 14 * 24 * 60 * 60 * 1000).toISOString(),
        meetingPoint: 'Punto A',
        totalSpots: 5,
      });
    expect(soon.status).toBe(201);
    const later = await api
      .post('/meetups')
      .set('Authorization', `Bearer ${org.token}`)
      .send({
        routeId: route.id,
        dateTime: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString(),
        meetingPoint: 'Punto B',
        totalSpots: 5,
      });
    expect(later.status).toBe(201);

    const auth = { Authorization: `Bearer ${user.token}` };
    expect((await api.post(`/meetups/${soon.body.id}/registrations`).set(auth)).status).toBe(201);
    expect((await api.post(`/meetups/${later.body.id}/registrations`).set(auth)).status).toBe(201);

    // El usuario cancela la quedada próxima: queda CONFIRMADA + CANCELADA.
    const cancel = await api.delete(`/meetups/${soon.body.id}/registrations/me`).set(auth);
    expect(cancel.status).toBe(200);
    expect(cancel.body.status).toBe('CANCELADA');

    const all = await api.get('/me/registrations').set(auth);
    expect(all.body.total).toBe(2);

    const confirmed = await api.get('/me/registrations?status=CONFIRMADA').set(auth);
    expect(confirmed.body.total).toBe(1);
    expect(confirmed.body.data[0].meetupId).toBe(later.body.id);

    const cancelled = await api.get('/me/registrations?status=CANCELADA').set(auth);
    expect(cancelled.body.total).toBe(1);
    expect(cancelled.body.data[0].meetupId).toBe(soon.body.id);

    const from20d = new Date(Date.now() + 20 * 24 * 60 * 60 * 1000).toISOString();
    const after = await api.get(`/me/registrations?dateFrom=${encodeURIComponent(from20d)}`).set(auth);
    expect(after.body.total).toBe(1);
    expect(after.body.data[0].meetupId).toBe(later.body.id);

    const before = await api.get(`/me/registrations?dateTo=${encodeURIComponent(from20d)}`).set(auth);
    expect(before.body.total).toBe(1);
    expect(before.body.data[0].meetupId).toBe(soon.body.id);

    // Filtros combinados: confirmada y después de 20 días → la de 30 días.
    const combined = await api
      .get(`/me/registrations?status=CONFIRMADA&dateFrom=${encodeURIComponent(from20d)}`)
      .set(auth);
    expect(combined.body.total).toBe(1);

    // Combinación sin resultados y paginación.
    const none = await api
      .get(`/me/registrations?status=CANCELADA&dateFrom=${encodeURIComponent(from20d)}`)
      .set(auth);
    expect(none.body.total).toBe(0);
    const page2 = await api.get('/me/registrations?limit=1&page=2').set(auth);
    expect(page2.body.total).toBe(2);
    expect(page2.body.data).toHaveLength(1);

    // Parámetros inválidos → 400.
    expect((await api.get('/me/registrations?status=NO_EXISTE').set(auth)).status).toBe(400);
    expect((await api.get('/me/registrations?dateFrom=no-es-fecha').set(auth)).status).toBe(400);
  });

  it('GET /me y cambio de contraseña (Fase 4)', async () => {
    const user = await register('Jordi', 'jordi@test.local');

    const me = await api.get('/me').set('Authorization', `Bearer ${user.token}`);
    expect(me.status).toBe(200);
    expect(me.body.email).toBe('jordi@test.local');
    expect(me.body.name).toBe('Jordi');
    expect(me.body.role).toBe('PARTICIPANT');
    expect(me.body.createdAt).toBeDefined();
    expect(me.body.passwordHash).toBeUndefined();
    expect(me.body.password).toBeUndefined();

    expect((await api.get('/me')).status).toBe(401);

    const auth = { Authorization: `Bearer ${user.token}` };
    // Contraseña actual incorrecta → 401.
    const wrong = await api
      .post('/auth/change-password')
      .set(auth)
      .send({ currentPassword: 'NoEsEsta123', newPassword: 'NuevaClave123' });
    expect(wrong.status).toBe(401);

    // Nueva contraseña demasiado corta → 400.
    const short = await api
      .post('/auth/change-password')
      .set(auth)
      .send({ currentPassword: 'Test12345!', newPassword: 'corta' });
    expect(short.status).toBe(400);

    // Cambio correcto: tokenVersion sube, el token anterior deja de
    // valer y la respuesta trae un token nuevo para la sesión.
    const changed = await api
      .post('/auth/change-password')
      .set(auth)
      .send({ currentPassword: 'Test12345!', newPassword: 'NuevaClave123' });
    expect(changed.status).toBe(200);
    expect(changed.body.user.email).toBe('jordi@test.local');
    expect(changed.body.token).toBeDefined();
    expect((await api.get('/me').set(auth)).status).toBe(401);
    expect((await api.get('/me').set('Authorization', `Bearer ${changed.body.token}`)).status).toBe(200);

    // La contraseña antigua ya no sirve; la nueva sí.
    const oldLogin = await api.post('/auth/login').send({ email: 'jordi@test.local', password: 'Test12345!' });
    expect(oldLogin.status).toBe(401);
    const newLogin = await api.post('/auth/login').send({ email: 'jordi@test.local', password: 'NuevaClave123' });
    expect(newLogin.status).toBe(200);
    expect(newLogin.body.token).toBeDefined();
  });

  it('detalle de quedada: lista pública de asistentes sin emails (Fase 4)', async () => {
    const org = await createUser('Marta', 'marta@test.local', 'ORGANIZER');
    const a = await createUser('Aina', 'aina@test.local');
    const b = await createUser('Bruno', 'bruno@test.local');
    const route = await createRoute(org.token);
    const meetup = await createMeetup(org.token, route.id, 2);

    await api.post(`/meetups/${meetup.id}/registrations`).set('Authorization', `Bearer ${a.token}`);
    await api.post(`/meetups/${meetup.id}/registrations`).set('Authorization', `Bearer ${b.token}`);
    const confirm = await api
      .post(`/meetups/${meetup.id}/registrations/me/confirm`)
      .set('Authorization', `Bearer ${a.token}`);
    expect(confirm.status).toBe(200);

    const detail = await api.get(`/meetups/${meetup.id}`);
    expect(detail.status).toBe(200);
    expect(detail.body.attendees).toHaveLength(2);
    const names = detail.body.attendees.map((x: { name: string }) => x.name);
    expect(names).toContain('Aina');
    expect(names).toContain('Bruno');
    const aina = detail.body.attendees.find((x: { name: string }) => x.name === 'Aina');
    expect(aina.attendanceConfirmed).toBe(true);
    const bruno = detail.body.attendees.find((x: { name: string }) => x.name === 'Bruno');
    expect(bruno.attendanceConfirmed).toBe(false);
    // Ni la lista de asistentes ni las inscripciones exponen emails.
    expect(JSON.stringify(detail.body)).not.toContain('@test.local');
    expect(JSON.stringify(detail.body.attendees)).not.toContain('email');
  });

  it('comentarios en quedadas (Fase 4)', async () => {
    const org = await createUser('Marta', 'marta@test.local', 'ORGANIZER');
    const a = await createUser('Aina', 'aina@test.local');
    const b = await createUser('Bruno', 'bruno@test.local');
    const route = await createRoute(org.token);
    const meetup = await createMeetup(org.token, route.id, 5);

    // Quedada inexistente → 404 en GET y POST.
    expect((await api.get('/meetups/no-existe/comments')).status).toBe(404);
    expect(
      (await api
        .post('/meetups/no-existe/comments')
        .set('Authorization', `Bearer ${a.token}`)
        .send({ text: 'Hola' })).status,
    ).toBe(404);

    // Sin autenticar → 401; texto vacío o >500 caracteres → 400.
    expect((await api.post(`/meetups/${meetup.id}/comments`).send({ text: 'Hola' })).status).toBe(401);
    expect(
      (await api
        .post(`/meetups/${meetup.id}/comments`)
        .set('Authorization', `Bearer ${a.token}`)
        .send({ text: '' })).status,
    ).toBe(400);
    expect(
      (await api
        .post(`/meetups/${meetup.id}/comments`)
        .set('Authorization', `Bearer ${a.token}`)
        .send({ text: 'x'.repeat(501) })).status,
    ).toBe(400);

    const created = await api
      .post(`/meetups/${meetup.id}/comments`)
      .set('Authorization', `Bearer ${a.token}`)
      .send({ text: '¡Nos vemos en la salida!' });
    expect(created.status).toBe(201);
    expect(created.body.text).toBe('¡Nos vemos en la salida!');
    expect(created.body.user.name).toBe('Aina');
    expect(created.body.user.email).toBeUndefined();

    // El listado es público y paginado.
    const list = await api.get(`/meetups/${meetup.id}/comments`);
    expect(list.status).toBe(200);
    expect(list.body.total).toBe(1);
    expect(list.body.data).toHaveLength(1);

    // Otro usuario no puede borrarlo (403); el autor sí (200).
    const forbidden = await api
      .delete(`/meetups/${meetup.id}/comments/${created.body.id}`)
      .set('Authorization', `Bearer ${b.token}`);
    expect(forbidden.status).toBe(403);
    const deleted = await api
      .delete(`/meetups/${meetup.id}/comments/${created.body.id}`)
      .set('Authorization', `Bearer ${a.token}`);
    expect(deleted.status).toBe(200);
    expect((await api.get(`/meetups/${meetup.id}/comments`)).body.total).toBe(0);
    // Borrarlo de nuevo → 404.
    const gone = await api
      .delete(`/meetups/${meetup.id}/comments/${created.body.id}`)
      .set('Authorization', `Bearer ${a.token}`);
    expect(gone.status).toBe(404);
  });

  it('subida de portada de ruta (Fase 4)', async () => {
    // PNG de 1x1 píxel válido.
    const png = Buffer.from(
      '89504e470d0a1a0a0000000d49484452000000010000000108060000001f15c4890000000a49444154789c6360000000020001e221bc330000000049454e44ae426082',
      'hex',
    );
    const org = await createUser('Marta', 'marta@test.local', 'ORGANIZER');
    const other = await createUser('Pol', 'pol@test.local', 'ORGANIZER');
    const route = await createRoute(org.token);
    const uploadsDir = path.join(PROJECT_ROOT, 'public', 'uploads');
    const uploaded: string[] = [];
    const track = () => {
      const before = new Set(fs.existsSync(uploadsDir) ? fs.readdirSync(uploadsDir) : []);
      return () => {
        if (!fs.existsSync(uploadsDir)) return;
        for (const f of fs.readdirSync(uploadsDir)) {
          if (!before.has(f)) {
            uploaded.push(f);
            fs.unlinkSync(path.join(uploadsDir, f));
          }
        }
      };
    };

    // Sin autenticar → 401.
    const anon = await api.post(`/routes/${route.id}/cover`).attach('cover', png, 'cover.png');
    expect(anon.status).toBe(401);

    // Otro organizador que no es el creador → 403.
    const forbidden = await api
      .post(`/routes/${route.id}/cover`)
      .set('Authorization', `Bearer ${other.token}`)
      .attach('cover', png, 'cover.png');
    expect(forbidden.status).toBe(403);
    // El archivo rechazado no queda huérfano en disco.
    expect(fs.existsSync(uploadsDir) ? fs.readdirSync(uploadsDir).length : 0).toBe(0);

    // Sin archivo → 400.
    const noFile = await api.post(`/routes/${route.id}/cover`).set('Authorization', `Bearer ${org.token}`);
    expect(noFile.status).toBe(400);

    // Tipo no permitido → 400 INVALID_FILE.
    const wrongType = await api
      .post(`/routes/${route.id}/cover`)
      .set('Authorization', `Bearer ${org.token}`)
      .attach('cover', Buffer.from('no es una imagen'), 'nota.txt');
    expect(wrongType.status).toBe(400);
    expect(wrongType.body.error.code).toBe('INVALID_FILE');

    // Archivo demasiado grande (>5 MB) → 400 FILE_TOO_LARGE.
    const huge = await api
      .post(`/routes/${route.id}/cover`)
      .set('Authorization', `Bearer ${org.token}`)
      .attach('cover', Buffer.alloc(6 * 1024 * 1024, 0), 'grande.png');
    expect(huge.status).toBe(400);
    expect(huge.body.error.code).toBe('FILE_TOO_LARGE');
    // Tampoco queda un archivo parcial en disco.
    expect(fs.existsSync(uploadsDir) ? fs.readdirSync(uploadsDir).length : 0).toBe(0);

    // Ruta inexistente → 404 (el archivo huérfano se limpia).
    const cleanup404 = track();
    const missing = await api
      .post('/routes/no-existe/cover')
      .set('Authorization', `Bearer ${org.token}`)
      .attach('cover', png, 'cover.png');
    expect(missing.status).toBe(404);
    cleanup404();

    // Subida correcta: devuelve coverImageUrl y el archivo se sirve.
    const cleanupOk = track();
    const ok = await api
      .post(`/routes/${route.id}/cover`)
      .set('Authorization', `Bearer ${org.token}`)
      .attach('cover', png, 'cover.png');
    expect(ok.status).toBe(200);
    expect(ok.body.coverImageUrl).toMatch(/^\/uploads\/[a-z0-9-]+\.png$/);
    const served = await api.get(ok.body.coverImageUrl);
    expect(served.status).toBe(200);
    expect(served.headers['content-type']).toContain('image/png');
    // Subir una segunda portada borra la primera del disco.
    const firstUrl = ok.body.coverImageUrl as string;
    const second = await api
      .post(`/routes/${route.id}/cover`)
      .set('Authorization', `Bearer ${org.token}`)
      .attach('cover', png, 'cover.png');
    expect(second.status).toBe(200);
    expect(second.body.coverImageUrl).not.toBe(firstUrl);
    expect(fs.existsSync(path.join(uploadsDir, path.basename(firstUrl)))).toBe(false);
    expect(fs.existsSync(path.join(uploadsDir, path.basename(second.body.coverImageUrl as string)))).toBe(true);
    // El detalle de la ruta también la expone (la actual, no la primera).
    const detail = await api.get(`/routes/${route.id}`);
    expect(detail.body.coverImageUrl).toBe(second.body.coverImageUrl);
    cleanupOk();
    for (const f of uploaded) {
      expect(fs.existsSync(path.join(uploadsDir, f))).toBe(false);
    }
  });

  it('recordatorios de quedadas próximas y email opcional (Fase 4)', async () => {
    const { getUpcomingMeetups, sendReminders } = await import('../src/lib/reminders');
    const nodemailer = (await import('nodemailer')).default;

    const org = await createUser('Marta', 'marta@test.local', 'ORGANIZER');
    const a = await createUser('Aina', 'aina@test.local');
    const route = await createRoute(org.token);
    // Quedada dentro de 12 horas (dentro de la ventana de 24 h).
    const soon = await api
      .post('/meetups')
      .set('Authorization', `Bearer ${org.token}`)
      .send({
        routeId: route.id,
        dateTime: new Date(Date.now() + 12 * 60 * 60 * 1000).toISOString(),
        meetingPoint: 'Punto A',
        totalSpots: 5,
      });
    expect(soon.status).toBe(201);
    await api.post(`/meetups/${soon.body.id}/registrations`).set('Authorization', `Bearer ${a.token}`);

    const upcoming = await getUpcomingMeetups(24);
    expect(upcoming).toHaveLength(1);
    expect(upcoming[0].id).toBe(soon.body.id);
    expect(upcoming[0].registrations).toHaveLength(1);
    expect(upcoming[0].registrations[0].user.email).toBe('aina@test.local');

    // Con un transporte mock se envía el recordatorio.
    const transport = nodemailer.createTransport({ jsonTransport: true });
    const sent = await sendReminders(24, transport);
    expect(sent.meetups).toBe(1);
    expect(sent.sent).toBe(1);
    expect(sent.skipped).toBe(0);

    // Sin transporte y sin SMTP configurado no se envía nada ni falla.
    const noSmtp = await sendReminders(24);
    expect(noSmtp.meetups).toBe(1);
    expect(noSmtp.sent).toBe(0);
    expect(noSmtp.skipped).toBe(1);

    // Una quedada dentro de 30 días no entra en la ventana de 24 h.
    const later = await api
      .post('/meetups')
      .set('Authorization', `Bearer ${org.token}`)
      .send({
        routeId: route.id,
        dateTime: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString(),
        meetingPoint: 'Punto B',
        totalSpots: 5,
      });
    expect(later.status).toBe(201);
    const upcomingAgain = await getUpcomingMeetups(24);
    expect(upcomingAgain).toHaveLength(1);
  });

  it('OpenAPI: /openapi.json es válido y cubre los endpoints (Fase 4)', async () => {
    const health = await api.get('/health');
    expect(health.body.version).toBe('0.9.1');

    const spec = await api.get('/openapi.json');
    expect(spec.status).toBe(200);
    expect(spec.body.openapi).toMatch(/^3\./);
    expect(spec.body.info.version).toBe('0.8.0');
    const paths = Object.keys(spec.body.paths);
    for (const p of [
      '/auth/register',
      '/auth/login',
      '/auth/change-password',
      '/routes',
      '/routes/{id}',
      '/routes/{id}/cover',
      '/routes/{id}/favorite',
      '/routes/{id}/ratings',
      '/meetups',
      '/meetups/{id}',
      '/meetups/{meetupId}/registrations',
      '/meetups/{meetupId}/registrations/me',
      '/meetups/{meetupId}/registrations/me/confirm',
      '/meetups/{id}/comments',
      '/meetups/{id}/comments/{commentId}',
      '/meetups/{id}/proposals',
      '/meetups/{id}/proposals/{proposalId}/vote',
      '/meetups/{id}/proposals/{proposalId}/cancel',
      '/me',
      '/me/meetups',
      '/me/registrations',
      '/me/favorites',
      '/me/notifications',
      '/me/notifications/unread-count',
      '/admin/stats',
      '/admin/users',
      '/admin/users/{id}/role',
      '/admin/routes/{id}',
      '/admin/meetups/{id}',
    ]) {
      expect(paths).toContain(p);
    }

    const docs = await api.get('/docs');
    expect(docs.status).toBe(200);
    expect(docs.headers['content-type']).toContain('text/html');
    expect(docs.text).toContain('/openapi.json');
  });

  // Fase 5: coordenadas, guía y PATCH /routes/:id.
  it('crear una ruta con coordenadas y guía, y verlas en el detalle', async () => {
    const org = await createUser('Marta', 'marta@test.local', 'ORGANIZER');
    const route = await createRoute(org.token, {
      latitude: 41.42152,
      longitude: 2.11907,
      guide: 'Cómo llegar: en autobús hasta la Plaça del Tibidabo.',
    });
    expect(route.latitude).toBe(41.42152);
    expect(route.longitude).toBe(2.11907);
    expect(route.guide).toContain('Plaça del Tibidabo');

    const detail = await api.get(`/routes/${route.id}`);
    expect(detail.status).toBe(200);
    expect(detail.body.latitude).toBe(41.42152);
    expect(detail.body.longitude).toBe(2.11907);
    expect(detail.body.guide).toContain('Plaça del Tibidabo');

    const list = await api.get('/routes');
    expect(list.body.data[0].latitude).toBe(41.42152);
    expect(list.body.data[0].guide).toContain('Plaça del Tibidabo');
  });

  it('PATCH /routes/:id: la creadora edita coordenadas, guía y título', async () => {
    const org = await createUser('Marta', 'marta@test.local', 'ORGANIZER');
    const route = await createRoute(org.token);

    const res = await api
      .patch(`/routes/${route.id}`)
      .set('Authorization', `Bearer ${org.token}`)
      .send({ title: 'Collserola: Tibidabo - Vallvidrera (editada)', latitude: 41.42152, longitude: 2.11907, guide: 'Guía actualizada.' });
    expect(res.status).toBe(200);
    expect(res.body.title).toBe('Collserola: Tibidabo - Vallvidrera (editada)');
    expect(res.body.latitude).toBe(41.42152);
    expect(res.body.longitude).toBe(2.11907);
    expect(res.body.guide).toBe('Guía actualizada.');
    // Los campos no enviados quedan como estaban.
    expect(res.body.distanceKm).toBe(12.5);
    expect(res.body.zone).toBe('Collserola');

    const detail = await api.get(`/routes/${route.id}`);
    expect(detail.body.guide).toBe('Guía actualizada.');
  });

  it('PATCH /routes/:id: coordenadas fuera de rango -> 400', async () => {
    const org = await createUser('Marta', 'marta@test.local', 'ORGANIZER');
    const route = await createRoute(org.token);

    const lat = await api
      .patch(`/routes/${route.id}`)
      .set('Authorization', `Bearer ${org.token}`)
      .send({ latitude: 91 });
    expect(lat.status).toBe(400);
    expect(lat.body.error.code).toBe('VALIDATION_ERROR');

    const lng = await api
      .patch(`/routes/${route.id}`)
      .set('Authorization', `Bearer ${org.token}`)
      .send({ longitude: -181 });
    expect(lng.status).toBe(400);

    // La ruta no cambió.
    const detail = await api.get(`/routes/${route.id}`);
    expect(detail.body.latitude).toBeNull();
  });

  it('PATCH /routes/:id: otra organizadora no puede editar -> 403', async () => {
    const org = await createUser('Marta', 'marta@test.local', 'ORGANIZER');
    const other = await createUser('Núria', 'nuria@test.local', 'ORGANIZER');
    const route = await createRoute(org.token);

    const res = await api
      .patch(`/routes/${route.id}`)
      .set('Authorization', `Bearer ${other.token}`)
      .send({ title: 'Intento de robo' });
    expect(res.status).toBe(403);
    expect(res.body.error.code).toBe('FORBIDDEN');
  });

  it('PATCH /routes/:id: un ADMIN puede editar una ruta ajena', async () => {
    const org = await createUser('Marta', 'marta@test.local', 'ORGANIZER');
    const admin = await createUser('Admin', 'admin@test.local', 'ADMIN');
    const route = await createRoute(org.token);

    const res = await api
      .patch(`/routes/${route.id}`)
      .set('Authorization', `Bearer ${admin.token}`)
      .send({ guide: 'Guía revisada por el equipo.' });
    expect(res.status).toBe(200);
    expect(res.body.guide).toBe('Guía revisada por el equipo.');
  });

  it('PATCH /routes/:id: sin token -> 401, como PARTICIPANT -> 403, inexistente -> 404', async () => {
    const org = await createUser('Marta', 'marta@test.local', 'ORGANIZER');
    const participant = await createUser('Jordi', 'jordi@test.local');
    const route = await createRoute(org.token);

    const noToken = await api.patch(`/routes/${route.id}`).send({ title: 'X' });
    expect(noToken.status).toBe(401);

    const asParticipant = await api
      .patch(`/routes/${route.id}`)
      .set('Authorization', `Bearer ${participant.token}`)
      .send({ title: 'X' });
    expect(asParticipant.status).toBe(403);

    const missing = await api
      .patch('/routes/00000000-0000-0000-0000-000000000000')
      .set('Authorization', `Bearer ${org.token}`)
      .send({ title: 'Título válido' });
    expect(missing.status).toBe(404);
  });

  it('la migración de datos de la Fase 5 rellena coordenadas y guía de las rutas del seed', async () => {
    // Una ruta con título del seed pero sin coordenadas ni guía,
    // como las que ya existen en producción.
    const org = await createUser('Marta', 'marta@test.local', 'ORGANIZER');
    await testPrisma.route.create({
      data: {
        title: 'Garraf: Garraf – Vallcarca – Sitges',
        description: 'Ruta de prueba sin coordenadas.',
        zone: 'Garraf',
        distanceKm: 15.5,
        elevationM: 575,
        durationMin: 300,
        difficulty: 'MEDIA',
        terrainType: 'Sendero',
        createdById: org.user.id,
      },
    });
    // Y una ruta con otro título, que la migración no debe tocar.
    const other = await createRoute(org.token, { title: 'Ruta inventada: prueba sin seed' });
    expect(other.latitude).toBeNull();

    const sql = fs.readFileSync(
      path.join(PROJECT_ROOT, 'prisma', 'migrations', '20261208032806_route_coords_guide_data', 'migration.sql'),
      'utf8',
    );
    // Las guías contienen líneas en blanco entre párrafos, así que
    // se separa por el límite entre sentencias (UPDATE...), no por
    // líneas en blanco.
    const statements = sql.split(/\n\n(?=UPDATE )/).map((s) => s.trim()).filter((s) => s.startsWith('UPDATE'));
    expect(statements.length).toBe(7);
    for (const stmt of statements) {
      await testPrisma.$executeRawUnsafe(stmt);
    }
    // Idempotente: aplicarla otra vez deja los mismos valores.
    for (const stmt of statements) {
      await testPrisma.$executeRawUnsafe(stmt);
    }

    const garraf = await testPrisma.route.findFirst({ where: { title: 'Garraf: Garraf – Vallcarca – Sitges' } });
    expect(garraf?.latitude).toBe(41.2548);
    expect(garraf?.longitude).toBe(1.90265);
    expect(garraf?.guide).toContain('GR-92');
    expect(garraf?.guide).toContain('Wikiloc');

    const untouched = await testPrisma.route.findUnique({ where: { id: other.id } });
    expect(untouched?.latitude).toBeNull();
    expect(untouched?.guide).toBeNull();
  });

  it('el seed crea las 7 rutas con coordenadas y guía', async () => {
    await seedDatabase();
    const res = await api.get('/routes?limit=20');
    expect(res.status).toBe(200);
    expect(res.body.total).toBe(7);
    for (const r of res.body.data as { latitude: number | null; longitude: number | null; guide: string | null }[]) {
      expect(typeof r.latitude).toBe('number');
      expect(typeof r.longitude).toBe('number');
      expect(typeof r.guide).toBe('string');
      expect(r.guide!.length).toBeGreaterThan(500);
    }
    const byTitle = new Map(res.body.data.map((r: { title: string; latitude: number }) => [r.title, r.latitude]));
    expect(byTitle.get('Collserola: Tibidabo - Vallvidrera')).toBe(41.42152);
    expect(byTitle.get('Montserrat: Funicular de Sant Joan – Sant Jeroni – Monestir')).toBe(41.5888);
  });

  it('el seed crea las 7 rutas con descripción y guía en catalán (v0.6.0)', async () => {
    await seedDatabase();
    const res = await api.get('/routes?limit=20');
    expect(res.status).toBe(200);
    expect(res.body.total).toBe(7);
    for (const r of res.body.data as {
      title: string;
      descriptionCa: string | null;
      guideCa: string | null;
    }[]) {
      expect(typeof r.descriptionCa).toBe('string');
      expect(r.descriptionCa!.length).toBeGreaterThan(50);
      expect(typeof r.guideCa).toBe('string');
      expect(r.guideCa!.length).toBeGreaterThan(500);
    }
    // El título de Montseny ya no tiene la errata (lHome -> l'Home).
    const titles = res.body.data.map((r: { title: string }) => r.title);
    expect(titles).toContain("Montseny: Turó de l'Home des de Fontmartina");
    expect(titles).not.toContain('Montseny: Turó de lHome des de Fontmartina');
    const montseny = res.body.data.find(
      (r: { title: string }) => r.title === "Montseny: Turó de l'Home des de Fontmartina",
    ) as { description: string; descriptionCa: string; guideCa: string };
    expect(montseny.descriptionCa).toContain("Turó de l'Home");
    expect(montseny.guideCa).toContain('fageda');
    // La descripción en español también lleva el apóstrofo (la
    // migración 20261208161400 corrige la errata que la migración
    // bilingüe dejó en las BDs que ya existían).
    expect(montseny.description).toBe(
      "Ruta al Turó de l'Home, techo del Montseny, por hayedos y crestas con vistas al Pirineo.",
    );
    // Ningún campo de ninguna ruta del seed contiene la errata.
    for (const r of res.body.data as {
      title: string;
      description: string;
      descriptionCa: string | null;
      guide: string | null;
      guideCa: string | null;
    }[]) {
      for (const field of [r.title, r.description, r.descriptionCa, r.guide, r.guideCa]) {
        expect(field ?? '').not.toContain('lHome');
      }
    }
    // La guía en catalán conserva la atribución de Wikiloc.
    const garraf = res.body.data.find(
      (r: { title: string }) => r.title === 'Garraf: Garraf – Vallcarca – Sitges',
    ) as { guideCa: string };
    expect(garraf.guideCa).toContain('Wikiloc');
    // La quedada del seed lleva su descripción en catalán.
    const meetups = await api.get('/meetups?limit=10');
    expect(meetups.body.total).toBe(1);
    expect(meetups.body.data[0].description).toBe('Quedada por Collserola. Ritmo tranquilo.');
    expect(meetups.body.data[0].descriptionCa).toBe('Trobada per Collserola. Ritme tranquil.');
  });

  it('el seed crea las 7 rutas con métricas y 2 fotos cada una (v0.8.0)', async () => {
    await seedDatabase();
    const res = await api.get('/routes?limit=20');
    expect(res.status).toBe(200);
    expect(res.body.total).toBe(7);
    for (const r of res.body.data as {
      title: string;
      driveKm: number | null;
      driveMinutes: number | null;
      fuelCostEur: number | null;
      trailStatus: string | null;
      foodInfo: string | null;
      transitNote: string | null;
    }[]) {
      expect(typeof r.driveKm, r.title).toBe('number');
      expect(typeof r.driveMinutes, r.title).toBe('number');
      expect(typeof r.fuelCostEur, r.title).toBe('number');
      expect(r.trailStatus, r.title).toBe('ABIERTO');
      expect(typeof r.foodInfo, r.title).toBe('string');
      expect(typeof r.transitNote, r.title).toBe('string');
    }
    const byTitle = new Map(
      res.body.data.map((r: { title: string; driveKm: number; driveMinutes: number; fuelCostEur: number; transitMinutes: number | null }) => [r.title, r]),
    );
    const garraf = byTitle.get('Garraf: Garraf – Vallcarca – Sitges') as { driveKm: number; driveMinutes: number; fuelCostEur: number; transitMinutes: number };
    expect(garraf.driveKm).toBe(29.4);
    expect(garraf.driveMinutes).toBe(31);
    expect(garraf.fuelCostEur).toBe(6);
    expect(garraf.transitMinutes).toBe(35);
    const montseny = byTitle.get("Montseny: Turó de l'Home des de Fontmartina") as { transitMinutes: number | null };
    expect(montseny.transitMinutes).toBeNull();
    // El detalle trae la galería: 2 fotos por ruta.
    const detail = await api.get(`/routes/${(res.body.data[0] as { id: string }).id}`);
    expect(detail.status).toBe(200);
    expect(Array.isArray(detail.body.photos)).toBe(true);
    expect(detail.body.photos.length).toBe(2);
    for (const p of detail.body.photos as { imageUrl: string; caption: string }[]) {
      expect(p.imageUrl).toMatch(/^https:\/\/(upload|thumb)\.wikimedia\.org\//);
      expect(p.caption).toContain('Wikimedia Commons');
    }
  });

  it('migración 20261208171001: rellena las métricas y las fotos sin tocar coordenadas ni guías', async () => {
    const org = await createUser('Marta', 'marta@test.local', 'ORGANIZER');
    // Estado de producción antes de la migración: rutas con
    // coordenadas y guía, sin métricas ni fotos.
    const route = await testPrisma.route.create({
      data: {
        title: 'Garraf: Garraf – Vallcarca – Sitges',
        description: 'Recorrido lineal por el macizo del Garraf.',
        zone: 'Garraf',
        distanceKm: 15.5,
        elevationM: 575,
        durationMin: 300,
        difficulty: 'MEDIA',
        terrainType: 'Sendero',
        latitude: 41.2548,
        longitude: 1.90265,
        guide: 'Guía que no debe tocarse.',
        createdById: org.user.id,
      },
    });
    const other = await createRoute(org.token, { title: 'Ruta inventada: prueba sin seed' });
    expect(other.driveKm).toBeNull();

    const sql = fs.readFileSync(
      path.join(PROJECT_ROOT, 'prisma', 'migrations', '20261208171001_route_metrics_data', 'migration.sql'),
      'utf8',
    );
    // Cada sentencia es una sola línea (los UPDATE van separados
    // por una línea en blanco; los INSERT van seguidos), así que se
    // separa por el inicio de cada sentencia, no por líneas en blanco.
    const statements = sql.split(/\n(?=UPDATE |DELETE |INSERT )/).map((s) => s.trim()).filter((s) => /^(UPDATE|DELETE|INSERT)/.test(s));
    expect(statements.filter((s) => s.startsWith('UPDATE')).length).toBe(7);
    expect(statements.filter((s) => s.startsWith('INSERT')).length).toBe(14);
    for (const stmt of statements) {
      await testPrisma.$executeRawUnsafe(stmt);
    }
    // Idempotente: aplicarla otra vez deja los mismos valores y
    // las mismas 2 fotos (el DELETE previo evita duplicados).
    for (const stmt of statements) {
      await testPrisma.$executeRawUnsafe(stmt);
    }

    const garraf = await testPrisma.route.findUnique({ where: { id: route.id } });
    expect(garraf?.driveKm).toBe(29.4);
    expect(garraf?.driveMinutes).toBe(31);
    expect(garraf?.transitMinutes).toBe(35);
    expect(garraf?.fuelCostEur).toBe(6);
    expect(garraf?.trailStatus).toBe('ABIERTO');
    expect(garraf?.foodInfo).toContain('Garraf');
    // Coordenadas y guía intactas.
    expect(garraf?.latitude).toBe(41.2548);
    expect(garraf?.longitude).toBe(1.90265);
    expect(garraf?.guide).toBe('Guía que no debe tocarse.');
    const photos = await testPrisma.routePhoto.findMany({ where: { routeId: route.id } });
    expect(photos.length).toBe(2);
    const untouched = await testPrisma.route.findUnique({ where: { id: other.id } });
    expect(untouched?.driveKm).toBeNull();
    expect(untouched?.trailStatus).toBe('ABIERTO');
  });

  it('PATCH /routes/:id: la creadora edita las métricas; otra organizadora no (403)', async () => {
    const org = await createUser('Marta', 'marta@test.local', 'ORGANIZER');
    const other = await createUser('Núria', 'nuria@test.local', 'ORGANIZER');
    const route = await createRoute(org.token, { title: 'Ruta de prueba con métricas' });
    const res = await api
      .patch(`/routes/${route.id}`)
      .set('Authorization', `Bearer ${org.token}`)
      .send({ driveKm: 20, driveMinutes: 25, transitMinutes: 40, fuelCostEur: 4, trailStatus: 'PRECAUCION', trailStatusNote: 'Barro tras la lluvia.' });
    expect(res.status).toBe(200);
    expect(res.body.driveKm).toBe(20);
    expect(res.body.driveMinutes).toBe(25);
    expect(res.body.trailStatus).toBe('PRECAUCION');
    expect(res.body.trailStatusNote).toBe('Barro tras la lluvia.');
    const forbidden = await api
      .patch(`/routes/${route.id}`)
      .set('Authorization', `Bearer ${other.token}`)
      .send({ driveKm: 99 });
    expect(forbidden.status).toBe(403);
    const invalid = await api
      .patch(`/routes/${route.id}`)
      .set('Authorization', `Bearer ${org.token}`)
      .send({ trailStatus: 'DESCONOCIDO' });
    expect(invalid.status).toBe(400);
  });

  it('fotos de las vistas: añadir por URL y por subida, límite de 5, permisos y borrado', async () => {
    const org = await createUser('Marta', 'marta@test.local', 'ORGANIZER');
    const other = await createUser('Núria', 'nuria@test.local', 'ORGANIZER');
    const participant = await createUser('Jordi', 'jordi@test.local', 'PARTICIPANT');
    const route = await createRoute(org.token, { title: 'Ruta de prueba con fotos' });

    // Sin token -> 401; participante -> 403 (ni siquiera es ORGANIZER).
    const noToken = await api.post(`/routes/${route.id}/photos`).send({ imageUrl: 'https://upload.wikimedia.org/wikipedia/commons/f/f6/Vallcarca3.JPG' });
    expect(noToken.status).toBe(401);
    const asParticipant = await api
      .post(`/routes/${route.id}/photos`)
      .set('Authorization', `Bearer ${participant.token}`)
      .send({ imageUrl: 'https://upload.wikimedia.org/wikipedia/commons/f/f6/Vallcarca3.JPG' });
    expect(asParticipant.status).toBe(403);
    // Otra organizadora -> 403 (no es la creadora).
    const asOther = await api
      .post(`/routes/${route.id}/photos`)
      .set('Authorization', `Bearer ${other.token}`)
      .send({ imageUrl: 'https://upload.wikimedia.org/wikipedia/commons/f/f6/Vallcarca3.JPG' });
    expect(asOther.status).toBe(403);
    // URL http -> 400.
    const http = await api
      .post(`/routes/${route.id}/photos`)
      .set('Authorization', `Bearer ${org.token}`)
      .send({ imageUrl: 'http://example.com/foto.jpg' });
    expect(http.status).toBe(400);
    // Por URL externa: 201.
    const byUrl = await api
      .post(`/routes/${route.id}/photos`)
      .set('Authorization', `Bearer ${org.token}`)
      .send({ imageUrl: 'https://upload.wikimedia.org/wikipedia/commons/f/f6/Vallcarca3.JPG', caption: 'Vallcarca.' });
    expect(byUrl.status).toBe(201);
    expect(byUrl.body.imageUrl).toContain('wikimedia.org');
    // Por subida de archivo: 201 y se sirve en /uploads/.
    const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==', 'base64');
    const byUpload = await api
      .post(`/routes/${route.id}/photos`)
      .set('Authorization', `Bearer ${org.token}`)
      .attach('photo', png, 'vista.png');
    expect(byUpload.status).toBe(201);
    expect(byUpload.body.imageUrl).toMatch(/^\/uploads\/.+\.png$/);
    const served = await api.get(byUpload.body.imageUrl);
    expect(served.status).toBe(200);
    expect(served.headers['content-type']).toContain('image/png');
    // 3 más por URL hasta 5; la sexta -> 400.
    for (let i = 0; i < 3; i++) {
      const r = await api
        .post(`/routes/${route.id}/photos`)
        .set('Authorization', `Bearer ${org.token}`)
        .send({ imageUrl: `https://upload.wikimedia.org/wikipedia/commons/f/f6/Vallcarca3.JPG?${i}` });
      expect(r.status).toBe(201);
    }
    const sixth = await api
      .post(`/routes/${route.id}/photos`)
      .set('Authorization', `Bearer ${org.token}`)
      .send({ imageUrl: 'https://upload.wikimedia.org/wikipedia/commons/f/f6/Vallcarca3.JPG' });
    expect(sixth.status).toBe(400);
    // Borrar: otra organizadora -> 403; la creadora -> 204.
    const delForbidden = await api
      .delete(`/routes/${route.id}/photos/${byUrl.body.id}`)
      .set('Authorization', `Bearer ${other.token}`);
    expect(delForbidden.status).toBe(403);
    const del = await api
      .delete(`/routes/${route.id}/photos/${byUrl.body.id}`)
      .set('Authorization', `Bearer ${org.token}`);
    expect(del.status).toBe(204);
    const detail = await api.get(`/routes/${route.id}`);
    expect(detail.body.photos.length).toBe(4);
    // Borrar una foto inexistente -> 404.
    const delMissing = await api
      .delete(`/routes/${route.id}/photos/00000000-0000-0000-0000-000000000000`)
      .set('Authorization', `Bearer ${org.token}`);
    expect(delMissing.status).toBe(404);
  });

  it('migración 20261208161400: corrige «lHome» en la descripción en español de Montseny', async () => {
    const org = await createUser('Marta', 'marta@test.local', 'ORGANIZER');
    // Estado de producción antes de la corrección: título ya
    // corregido por la migración bilingüe, descripción en español
    // todavía con la errata.
    const route = await testPrisma.route.create({
      data: {
        title: "Montseny: Turó de l'Home des de Fontmartina",
        description:
          'Ruta al Turó de lHome, techo del Montseny, por hayedos y crestas con vistas al Pirineo.',
        descriptionCa:
          "Ruta al Turó de l'Home, sostre del Montseny, per fagedes i crestes amb vistes al Pirineu.",
        zone: 'Montseny',
        distanceKm: 9,
        elevationM: 480,
        durationMin: 270,
        difficulty: 'MEDIA',
        terrainType: 'Pista forestal',
        createdById: org.user.id,
      },
    });
    const sql = fs
      .readFileSync(
        path.join(
          PROJECT_ROOT,
          'prisma',
          'migrations',
          '20261208161400_montseny_description_typo',
          'migration.sql',
        ),
        'utf-8',
      )
      .split('\n')
      .filter((line) => !line.trimStart().startsWith('--'))
      .join('\n');
    // La migración es idempotente: se ejecuta dos veces.
    await testPrisma.$executeRawUnsafe(sql);
    await testPrisma.$executeRawUnsafe(sql);
    const fixed = await testPrisma.route.findUnique({ where: { id: route.id } });
    expect(fixed?.description).toBe(
      "Ruta al Turó de l'Home, techo del Montseny, por hayedos y crestas con vistas al Pirineo.",
    );
    // No toca nada más: título, catalán y coordenadas intactos.
    expect(fixed?.title).toBe("Montseny: Turó de l'Home des de Fontmartina");
    expect(fixed?.descriptionCa).toBe(
      "Ruta al Turó de l'Home, sostre del Montseny, per fagedes i crestes amb vistes al Pirineu.",
    );
    expect(fixed?.latitude).toBeNull();
  });

  it('migración 20261208162600: la cuenta de Boris (hello@borismitkov.com) pasa a ORGANIZER', async () => {
    // Estado de producción: Boris entra con su cuenta PARTICIPANT y no
    // ve «Programar una quedada»; él pidió ser organizador.
    const boris = await createUser('Boris Mitkov', 'hello@borismitkov.com', 'PARTICIPANT');
    const other = await createUser('Otra persona', 'otra@test.local', 'PARTICIPANT');
    const sql = fs
      .readFileSync(
        path.join(
          PROJECT_ROOT,
          'prisma',
          'migrations',
          '20261208162600_boris_organizer',
          'migration.sql',
        ),
        'utf-8',
      )
      .split('\n')
      .filter((line) => !line.trimStart().startsWith('--'))
      .join('\n');
    // La migración es idempotente: se ejecuta dos veces.
    await testPrisma.$executeRawUnsafe(sql);
    await testPrisma.$executeRawUnsafe(sql);
    const fixed = await testPrisma.user.findUnique({ where: { id: boris.user.id } });
    expect(fixed?.role).toBe('ORGANIZER');
    // No toca a ningún otro usuario.
    const untouched = await testPrisma.user.findUnique({ where: { id: other.user.id } });
    expect(untouched?.role).toBe('PARTICIPANT');
    // Si la cuenta aún no existiera, la migración no falla (0 filas).
    await testPrisma.user.delete({ where: { id: boris.user.id } });
    await expect(testPrisma.$executeRawUnsafe(sql)).resolves.toBeDefined();
  });

  it('OpenAPI documenta PATCH /routes/{id} y los campos nuevos', async () => {
    const spec = await api.get('/openapi.json');
    expect(spec.status).toBe(200);
    expect(spec.body.paths['/routes/{id}'].patch).toBeDefined();
    const routeProps = spec.body.components.schemas.Route.properties;
    expect(routeProps.latitude).toBeDefined();
    expect(routeProps.longitude).toBeDefined();
    expect(routeProps.guide).toBeDefined();
    expect(routeProps.descriptionCa).toBeDefined();
    expect(routeProps.guideCa).toBeDefined();
    expect(spec.body.components.schemas.UpdateRouteInput).toBeDefined();
    expect(spec.body.components.schemas.Meetup.properties.descriptionCa).toBeDefined();
    expect(spec.body.components.schemas.Notification.properties.titleCa).toBeDefined();
    expect(spec.body.components.schemas.Notification.properties.messageCa).toBeDefined();
  });

  it('contenido bilingüe: crear y editar ruta con descriptionCa y guideCa (v0.6.0)', async () => {
    const org = await createUser('Marta', 'marta@test.local', 'ORGANIZER');
    const route = await createRoute(org.token, {
      descriptionCa: 'Ruta circular per Collserola amb vistes a Barcelona.',
      guideCa: 'Com arribar-hi: amb autobús fins a la Plaça del Tibidabo.',
    });
    expect(route.descriptionCa).toBe('Ruta circular per Collserola amb vistes a Barcelona.');
    expect(route.guideCa).toBe('Com arribar-hi: amb autobús fins a la Plaça del Tibidabo.');
    // El español queda igual.
    expect(route.description).toBe('Ruta circular por Collserola con vistas a Barcelona.');

    // Sin catalán, la API devuelve null (el frontend hace el fallback).
    const plain = await createRoute(org.token, { title: 'Ruta sin catalán' });
    expect(plain.descriptionCa).toBeNull();
    expect(plain.guideCa).toBeNull();

    // PATCH parcial con solo el catalán.
    const edited = await api
      .patch(`/routes/${route.id}`)
      .set('Authorization', `Bearer ${org.token}`)
      .send({ guideCa: 'Guia actualitzada.' });
    expect(edited.status).toBe(200);
    expect(edited.body.guideCa).toBe('Guia actualitzada.');
    expect(edited.body.guide).toBeNull();
    expect(edited.body.description).toBe('Ruta circular por Collserola con vistas a Barcelona.');

    const detail = await api.get(`/routes/${route.id}`);
    expect(detail.body.descriptionCa).toBe('Ruta circular per Collserola amb vistes a Barcelona.');
    expect(detail.body.guideCa).toBe('Guia actualitzada.');
  });

  it('contenido bilingüe: quedada con descriptionCa (v0.6.0)', async () => {
    const org = await createUser('Marta', 'marta@test.local', 'ORGANIZER');
    const route = await createRoute(org.token);
    const date = new Date(Date.now() + 14 * 24 * 60 * 60 * 1000).toISOString();
    const res = await api
      .post('/meetups')
      .set('Authorization', `Bearer ${org.token}`)
      .send({
        routeId: route.id,
        dateTime: date,
        meetingPoint: 'Parada FGC Tibidabo',
        totalSpots: 2,
        description: 'Quedada por Collserola. Ritmo tranquilo.',
        descriptionCa: 'Trobada per Collserola. Ritme tranquil.',
      });
    expect(res.status).toBe(201);
    expect(res.body.descriptionCa).toBe('Trobada per Collserola. Ritme tranquil.');
    expect(res.body.description).toBe('Quedada por Collserola. Ritmo tranquilo.');

    const edited = await api
      .patch(`/meetups/${res.body.id}`)
      .set('Authorization', `Bearer ${org.token}`)
      .send({ descriptionCa: 'Trobada actualitzada.' });
    expect(edited.status).toBe(200);
    expect(edited.body.descriptionCa).toBe('Trobada actualitzada.');
  });

  it('la búsqueda encuentra rutas por el texto en catalán (v0.6.0)', async () => {
    const org = await createUser('Marta', 'marta@test.local', 'ORGANIZER');
    await createRoute(org.token, {
      title: 'Ruta de prueba catalana',
      descriptionCa: 'Ruta per la fageda amb vistes al Pirineu.',
      guideCa: 'Com arribar-hi: des de Sant Celoni.',
    });
    const byCa = await api.get('/routes?q=fageda');
    expect(byCa.body.total).toBe(1);
    const byGuideCa = await api.get('/routes?q=Sant Celoni');
    expect(byGuideCa.body.total).toBe(1);
    // La búsqueda en español sigue funcionando.
    const byEs = await api.get('/routes?q=Collserola');
    expect(byEs.body.total).toBe(1);
  });

  it('la migración bilingüe rellena el catalán y corrige el título de Montseny (v0.6.0)', async () => {
    // Rutas como las que ya existen en producción: sin catalán y,
    // en Montseny, con el título con la errata.
    const org = await createUser('Marta', 'marta@test.local', 'ORGANIZER');
    await testPrisma.route.create({
      data: {
        title: 'Garraf: Garraf – Vallcarca – Sitges',
        description: 'Ruta de prueba sin catalán.',
        zone: 'Garraf',
        distanceKm: 15.5,
        elevationM: 575,
        durationMin: 300,
        difficulty: 'MEDIA',
        terrainType: 'Sendero',
        createdById: org.user.id,
      },
    });
    const montseny = await testPrisma.route.create({
      data: {
        title: 'Montseny: Turó de lHome des de Fontmartina',
        description: 'Ruta de prueba sin catalán.',
        zone: 'Montseny',
        distanceKm: 9,
        elevationM: 480,
        durationMin: 270,
        difficulty: 'MEDIA',
        terrainType: 'Pista forestal',
        createdById: org.user.id,
      },
    });
    // Una quedada con la descripción antigua del seed.
    const meetup = await testPrisma.meetup.create({
      data: {
        routeId: montseny.id,
        organizerId: org.user.id,
        dateTime: new Date(Date.now() + 14 * 24 * 60 * 60 * 1000),
        meetingPoint: 'Fontmartina',
        totalSpots: 2,
        description: 'Quedada de domingo por Collserola. Ritmo tranquilo.',
      },
    });
    // Y una ruta con otro título, que la migración no debe tocar.
    const other = await createRoute(org.token, { title: 'Ruta inventada: prueba sin seed' });
    expect(other.descriptionCa).toBeNull();

    const sql = fs.readFileSync(
      path.join(PROJECT_ROOT, 'prisma', 'migrations', '20261208160000_bilingual_content', 'migration.sql'),
      'utf8',
    );
    const statements = sql.split(/\n\n(?=UPDATE )/).map((s) => s.trim()).filter((s) => s.startsWith('UPDATE'));
    expect(statements.length).toBe(8);
    for (const stmt of statements) {
      await testPrisma.$executeRawUnsafe(stmt);
    }
    // Idempotente: aplicarla otra vez deja los mismos valores.
    for (const stmt of statements) {
      await testPrisma.$executeRawUnsafe(stmt);
    }

    const garraf = await testPrisma.route.findFirst({ where: { title: 'Garraf: Garraf – Vallcarca – Sitges' } });
    expect(garraf?.descriptionCa).toContain('GR-92');
    expect(garraf?.guideCa).toContain('Wikiloc');
    // El español y las coordenadas no se tocan.
    expect(garraf?.description).toBe('Ruta de prueba sin catalán.');
    expect(garraf?.latitude).toBeNull();

    const fixed = await testPrisma.route.findUnique({ where: { id: montseny.id } });
    expect(fixed?.title).toBe("Montseny: Turó de l'Home des de Fontmartina");
    expect(fixed?.descriptionCa).toContain("Turó de l'Home");
    expect(fixed?.guideCa).toContain('fageda');
    expect(await testPrisma.route.findFirst({ where: { title: 'Montseny: Turó de lHome des de Fontmartina' } })).toBeNull();

    const fixedMeetup = await testPrisma.meetup.findUnique({ where: { id: meetup.id } });
    expect(fixedMeetup?.description).toBe('Quedada por Collserola. Ritmo tranquilo.');
    expect(fixedMeetup?.descriptionCa).toBe('Trobada per Collserola. Ritme tranquil.');

    const untouched = await testPrisma.route.findUnique({ where: { id: other.id } });
    expect(untouched?.descriptionCa).toBeNull();
    expect(untouched?.guideCa).toBeNull();
  });

  it('registro como ORGANIZER y un ORGANIZER se apunta a la quedada de otro ORGANIZER', async () => {
    // (1) Registro vía HTTP con role ORGANIZER: la cuenta nace organizadora.
    const orgA = await register('Marta Test', 'marta-test@example.com', 'ORGANIZER');
    expect(orgA.user.role).toBe('ORGANIZER');
    // Registro sin rol -> PARTICIPANT por defecto.
    const noRole = await api.post('/auth/register').send({
      name: 'Jordi Test', email: 'jordi-test@example.com', password: 'Test12345!',
    });
    expect(noRole.status).toBe(201);
    expect(noRole.body.user.role).toBe('PARTICIPANT');
    // ADMIN no se puede pedir en registro -> 400.
    const bad = await api.post('/auth/register').send({
      name: 'Malicioso', email: 'malicioso@example.com', password: 'Test12345!', role: 'ADMIN',
    });
    expect(bad.status).toBe(400);
    // La organizadora A crea ruta y quedada de 1 plaza.
    const route = await createRoute(orgA.token);
    const meetup = await createMeetup(orgA.token, route.id, 1);
    // (2) Otro ORGANIZER se apunta a la quedada ajena -> CONFIRMADA.
    const orgB = await createUser('Núria Test', 'nuria-test@example.com', 'ORGANIZER');
    const join = await api
      .post(`/meetups/${meetup.id}/registrations`)
      .set('Authorization', `Bearer ${orgB.token}`)
      .send({});
    expect(join.status).toBe(201);
    expect(join.body.status).toBe('CONFIRMADA');
    // Con la quedada completa, un tercer ORGANIZER entra en lista de espera.
    const orgC = await createUser('Pol Test', 'pol-test@example.com', 'ORGANIZER');
    const wait = await api
      .post(`/meetups/${meetup.id}/registrations`)
      .set('Authorization', `Bearer ${orgC.token}`)
      .send({});
    expect(wait.status).toBe(201);
    expect(wait.body.status).toBe('LISTA_ESPERA');
  });

  // v0.7.0: propuestas de cambio de día/hora.
  it('propuestas de cambio de fecha: crear, votar y resolución por mayoría', async () => {
    const org = await createUser('Marta Test', 'marta-p@test.local', 'ORGANIZER');
    const a = await createUser('Aina Test', 'aina-p@test.local');
    const b = await createUser('Bruno Test', 'bruno-p@test.local');
    const c = await createUser('Carla Test', 'carla-p@test.local');
    const d = await createUser('Dídac Test', 'didac-p@test.local');
    const route = await createRoute(org.token);
    const meetup = await createMeetup(org.token, route.id, 2);
    // A y B confirmados; C en lista de espera.
    for (const u of [a, b]) {
      const r = await api
        .post(`/meetups/${meetup.id}/registrations`)
        .set('Authorization', `Bearer ${u.token}`)
        .send({});
      expect(r.status).toBe(201);
      expect(r.body.status).toBe('CONFIRMADA');
    }
    const wait = await api
      .post(`/meetups/${meetup.id}/registrations`)
      .set('Authorization', `Bearer ${c.token}`)
      .send({});
    expect(wait.body.status).toBe('LISTA_ESPERA');

    const future = new Date(Date.now() + 15 * 24 * 60 * 60 * 1000).toISOString();
    const past = new Date(Date.now() - 60 * 60 * 1000).toISOString();

    // La lista de espera no puede proponer -> 403, ni quien no está inscrito.
    const byWaitlist = await api
      .post(`/meetups/${meetup.id}/proposals`)
      .set('Authorization', `Bearer ${c.token}`)
      .send({ proposedDateTime: future });
    expect(byWaitlist.status).toBe(403);
    const byOutsider = await api
      .post(`/meetups/${meetup.id}/proposals`)
      .set('Authorization', `Bearer ${d.token}`)
      .send({ proposedDateTime: future });
    expect(byOutsider.status).toBe(403);
    // Fecha pasada -> 400.
    const byPast = await api
      .post(`/meetups/${meetup.id}/proposals`)
      .set('Authorization', `Bearer ${a.token}`)
      .send({ proposedDateTime: past });
    expect(byPast.status).toBe(400);

    // A propone: 201, ABIERTA, 2 votantes y su voto SÍ automático.
    const created = await api
      .post(`/meetups/${meetup.id}/proposals`)
      .set('Authorization', `Bearer ${a.token}`)
      .send({ proposedDateTime: future, note: '¿Os va mejor el domingo?' });
    expect(created.status).toBe(201);
    expect(created.body.status).toBe('ABIERTA');
    expect(created.body.eligibleCount).toBe(2);
    expect(created.body.yesCount).toBe(1);
    expect(created.body.noCount).toBe(0);
    expect(created.body.votes).toHaveLength(1);
    const proposalId = created.body.id;

    // Segunda propuesta abierta -> 409.
    const second = await api
      .post(`/meetups/${meetup.id}/proposals`)
      .set('Authorization', `Bearer ${b.token}`)
      .send({ proposedDateTime: future });
    expect(second.status).toBe(409);

    // B vota NO: votan todos (1 SÍ, 1 NO) -> sin mayoría -> RECHAZADA y la fecha no cambia.
    const voteNo = await api
      .post(`/meetups/${meetup.id}/proposals/${proposalId}/vote`)
      .set('Authorization', `Bearer ${b.token}`)
      .send({ vote: false });
    expect(voteNo.status).toBe(200);
    expect(voteNo.body.status).toBe('RECHAZADA');
    expect(voteNo.body.yesCount).toBe(1);
    expect(voteNo.body.noCount).toBe(1);
    const detail1 = await api.get(`/meetups/${meetup.id}`);
    expect(detail1.body.dateTime).toBe(meetup.dateTime);
    // Votar en una propuesta cerrada -> 400.
    const voteClosed = await api
      .post(`/meetups/${meetup.id}/proposals/${proposalId}/vote`)
      .set('Authorization', `Bearer ${b.token}`)
      .send({ vote: true });
    expect(voteClosed.status).toBe(400);

    // Nueva propuesta de B: A vota SÍ -> 2 SÍ de 2 -> ACEPTADA y la fecha cambia.
    const future2 = new Date(Date.now() + 16 * 24 * 60 * 60 * 1000).toISOString();
    const created2 = await api
      .post(`/meetups/${meetup.id}/proposals`)
      .set('Authorization', `Bearer ${b.token}`)
      .send({ proposedDateTime: future2 });
    expect(created2.status).toBe(201);
    expect(created2.body.status).toBe('ABIERTA');
    const voteYes = await api
      .post(`/meetups/${meetup.id}/proposals/${created2.body.id}/vote`)
      .set('Authorization', `Bearer ${a.token}`)
      .send({ vote: true });
    expect(voteYes.status).toBe(200);
    expect(voteYes.body.status).toBe('ACEPTADA');
    const detail2 = await api.get(`/meetups/${meetup.id}`);
    expect(detail2.body.dateTime).toBe(future2);
    // Notificación de la resolución para cada inscrito (A, B y C).
    for (const u of [a, b, c]) {
      const notes = await api.get('/me/notifications').set('Authorization', `Bearer ${u.token}`);
      expect(notes.status).toBe(200);
      const types = notes.body.data.map((n: { type: string }) => n.type);
      expect(types).toContain('PROPOSAL_REJECTED');
      expect(types).toContain('PROPOSAL_ACCEPTED');
    }
  });

  it('propuestas: cambiar el voto y cancelar (solo proponente, organizador o ADMIN)', async () => {
    const org = await createUser('Marta Test', 'marta-p3@test.local', 'ORGANIZER');
    const a = await createUser('Aina Test', 'aina-p3@test.local');
    const b = await createUser('Bruno Test', 'bruno-p3@test.local');
    const c = await createUser('Carla Test', 'carla-p3@test.local');
    const d = await createUser('Dídac Test', 'didac-p3@test.local');
    const route = await createRoute(org.token);
    const meetup = await createMeetup(org.token, route.id, 3);
    for (const u of [a, b, c]) {
      const r = await api
        .post(`/meetups/${meetup.id}/registrations`)
        .set('Authorization', `Bearer ${u.token}`)
        .send({});
      expect(r.body.status).toBe('CONFIRMADA');
    }
    const future = new Date(Date.now() + 15 * 24 * 60 * 60 * 1000).toISOString();
    const created = await api
      .post(`/meetups/${meetup.id}/proposals`)
      .set('Authorization', `Bearer ${a.token}`)
      .send({ proposedDateTime: future });
    expect(created.status).toBe(201);
    const pid = created.body.id;
    // D (ni inscrito) no puede votar -> 403.
    const byOutsider = await api
      .post(`/meetups/${meetup.id}/proposals/${pid}/vote`)
      .set('Authorization', `Bearer ${d.token}`)
      .send({ vote: true });
    expect(byOutsider.status).toBe(403);
    // B vota NO y cambia a SÍ: el voto se actualiza y la propuesta sigue abierta (2 de 3).
    const voteNo = await api
      .post(`/meetups/${meetup.id}/proposals/${pid}/vote`)
      .set('Authorization', `Bearer ${b.token}`)
      .send({ vote: false });
    expect(voteNo.status).toBe(200);
    expect(voteNo.body.status).toBe('ABIERTA');
    expect(voteNo.body.noCount).toBe(1);
    const voteYes = await api
      .post(`/meetups/${meetup.id}/proposals/${pid}/vote`)
      .set('Authorization', `Bearer ${b.token}`)
      .send({ vote: true });
    expect(voteYes.status).toBe(200);
    expect(voteYes.body.status).toBe('ABIERTA');
    expect(voteYes.body.yesCount).toBe(2);
    expect(voteYes.body.noCount).toBe(0);
    expect(voteYes.body.votedCount).toBe(2);
    // B no puede cancelar la propuesta de A -> 403; el organizador sí.
    const cancelByB = await api
      .post(`/meetups/${meetup.id}/proposals/${pid}/cancel`)
      .set('Authorization', `Bearer ${b.token}`);
    expect(cancelByB.status).toBe(403);
    const cancelByOrg = await api
      .post(`/meetups/${meetup.id}/proposals/${pid}/cancel`)
      .set('Authorization', `Bearer ${org.token}`);
    expect(cancelByOrg.status).toBe(200);
    expect(cancelByOrg.body.status).toBe('CANCELADA');
    // Votar en una propuesta cancelada -> 400.
    const voteClosed = await api
      .post(`/meetups/${meetup.id}/proposals/${pid}/vote`)
      .set('Authorization', `Bearer ${c.token}`)
      .send({ vote: true });
    expect(voteClosed.status).toBe(400);
  });

  it('propuestas: cancelar la inscripción con la propuesta ya resuelta no cambia nada', async () => {
    const org = await createUser('Marta Test', 'marta-p4@test.local', 'ORGANIZER');
    const a = await createUser('Aina Test', 'aina-p4@test.local');
    const b = await createUser('Bruno Test', 'bruno-p4@test.local');
    const d = await createUser('Dídac Test', 'didac-p4@test.local');
    const route = await createRoute(org.token);
    const meetup = await createMeetup(org.token, route.id, 2);
    // A y B confirmados; D en lista de espera.
    for (const u of [a, b]) {
      const r = await api
        .post(`/meetups/${meetup.id}/registrations`)
        .set('Authorization', `Bearer ${u.token}`)
        .send({});
      expect(r.body.status).toBe('CONFIRMADA');
    }
    const wait = await api
      .post(`/meetups/${meetup.id}/registrations`)
      .set('Authorization', `Bearer ${d.token}`)
      .send({});
    expect(wait.body.status).toBe('LISTA_ESPERA');
    const future = new Date(Date.now() + 15 * 24 * 60 * 60 * 1000).toISOString();
    const created = await api
      .post(`/meetups/${meetup.id}/proposals`)
      .set('Authorization', `Bearer ${a.token}`)
      .send({ proposedDateTime: future });
    expect(created.status).toBe(201);
    const pid = created.body.id;
    // B vota NO: votan todos (1 SÍ, 1 NO) -> sin mayoría -> RECHAZADA.
    const voteNo = await api
      .post(`/meetups/${meetup.id}/proposals/${pid}/vote`)
      .set('Authorization', `Bearer ${b.token}`)
      .send({ vote: false });
    expect(voteNo.body.status).toBe('RECHAZADA');
    // B cancela su inscripción: D promociona a CONFIRMADA y la
    // propuesta rechazada no cambia.
    const cancel = await api
      .delete(`/meetups/${meetup.id}/registrations/me`)
      .set('Authorization', `Bearer ${b.token}`);
    expect(cancel.status).toBe(200);
    expect(cancel.body.promoted.map((p: { userId: string }) => p.userId)).toContain(d.user.id);
    const detail = await api.get(`/meetups/${meetup.id}`);
    const byUser = new Map(
      detail.body.registrations.map((r: { userId: string; status: string }) => [r.userId, r.status]),
    );
    expect(byUser.get(d.user.id)).toBe('CONFIRMADA');
    const list = await api
      .get(`/meetups/${meetup.id}/proposals`)
      .set('Authorization', `Bearer ${a.token}`);
    expect(list.body[0].status).toBe('RECHAZADA');
  });

  it('propuestas: la salida de un votante re-evalúa la resolución', async () => {
    const org = await createUser('Marta Test', 'marta-p5@test.local', 'ORGANIZER');
    const a = await createUser('Aina Test', 'aina-p5@test.local');
    const b = await createUser('Bruno Test', 'bruno-p5@test.local');
    const c = await createUser('Carla Test', 'carla-p5@test.local');
    const d = await createUser('Dídac Test', 'didac-p5@test.local');
    const route = await createRoute(org.token);
    const meetup = await createMeetup(org.token, route.id, 3);
    for (const u of [a, b, c]) {
      const r = await api
        .post(`/meetups/${meetup.id}/registrations`)
        .set('Authorization', `Bearer ${u.token}`)
        .send({});
      expect(r.body.status).toBe('CONFIRMADA');
    }
    // D en lista de espera (promocionará cuando B cancele).
    const wait = await api
      .post(`/meetups/${meetup.id}/registrations`)
      .set('Authorization', `Bearer ${d.token}`)
      .send({});
    expect(wait.body.status).toBe('LISTA_ESPERA');
    const future = new Date(Date.now() + 15 * 24 * 60 * 60 * 1000).toISOString();
    const created = await api
      .post(`/meetups/${meetup.id}/proposals`)
      .set('Authorization', `Bearer ${a.token}`)
      .send({ proposedDateTime: future });
    expect(created.status).toBe(201);
    const pid = created.body.id;
    // B vota NO: 1 SÍ, 1 NO de 3 -> sigue abierta.
    const voteNo = await api
      .post(`/meetups/${meetup.id}/proposals/${pid}/vote`)
      .set('Authorization', `Bearer ${b.token}`)
      .send({ vote: false });
    expect(voteNo.body.status).toBe('ABIERTA');
    // B cancela su inscripción: su voto se borra, queda [A, C] y D
    // promociona a CONFIRMADA pero no era votante (conjunto fijo).
    const cancel = await api
      .delete(`/meetups/${meetup.id}/registrations/me`)
      .set('Authorization', `Bearer ${b.token}`);
    expect(cancel.status).toBe(200);
    expect(cancel.body.promoted.map((p: { userId: string }) => p.userId)).toContain(d.user.id);
    const list = await api
      .get(`/meetups/${meetup.id}/proposals`)
      .set('Authorization', `Bearer ${a.token}`);
    expect(list.status).toBe(200);
    expect(list.body[0].status).toBe('ABIERTA');
    expect(list.body[0].eligibleCount).toBe(2);
    expect(list.body[0].votedCount).toBe(1);
    // D, aunque ahora tiene plaza, no puede votar en esta propuesta.
    const voteByD = await api
      .post(`/meetups/${meetup.id}/proposals/${pid}/vote`)
      .set('Authorization', `Bearer ${d.token}`)
      .send({ vote: true });
    expect(voteByD.status).toBe(403);
    // C vota SÍ: votan todos los que quedan (2 SÍ de 2) -> ACEPTADA y cambia la fecha.
    const voteYes = await api
      .post(`/meetups/${meetup.id}/proposals/${pid}/vote`)
      .set('Authorization', `Bearer ${c.token}`)
      .send({ vote: true });
    expect(voteYes.status).toBe(200);
    expect(voteYes.body.status).toBe('ACEPTADA');
    const detail = await api.get(`/meetups/${meetup.id}`);
    expect(detail.body.dateTime).toBe(future);
  });

  it('propuestas: visibilidad y quedada cancelada', async () => {
    const org = await createUser('Marta Test', 'marta-p6@test.local', 'ORGANIZER');
    const a = await createUser('Aina Test', 'aina-p6@test.local');
    const outsider = await createUser('Dídac Test', 'didac-p6@test.local');
    const route = await createRoute(org.token);
    const meetup = await createMeetup(org.token, route.id, 1);
    const reg = await api
      .post(`/meetups/${meetup.id}/registrations`)
      .set('Authorization', `Bearer ${a.token}`)
      .send({});
    expect(reg.body.status).toBe('CONFIRMADA');
    // A es la única votante: su propuesta se acepta en el acto.
    const future = new Date(Date.now() + 15 * 24 * 60 * 60 * 1000).toISOString();
    const created = await api
      .post(`/meetups/${meetup.id}/proposals`)
      .set('Authorization', `Bearer ${a.token}`)
      .send({ proposedDateTime: future });
    expect(created.status).toBe(201);
    expect(created.body.status).toBe('ACEPTADA');
    const detail = await api.get(`/meetups/${meetup.id}`);
    expect(detail.body.dateTime).toBe(future);
    // Quien no está inscrito no ve las propuestas -> 403; el
    // organizador y la inscrita sí; sin token -> 401.
    const asOutsider = await api
      .get(`/meetups/${meetup.id}/proposals`)
      .set('Authorization', `Bearer ${outsider.token}`);
    expect(asOutsider.status).toBe(403);
    const asOrg = await api
      .get(`/meetups/${meetup.id}/proposals`)
      .set('Authorization', `Bearer ${org.token}`);
    expect(asOrg.status).toBe(200);
    expect(asOrg.body).toHaveLength(1);
    const asA = await api
      .get(`/meetups/${meetup.id}/proposals`)
      .set('Authorization', `Bearer ${a.token}`);
    expect(asA.status).toBe(200);
    const anon = await api.get(`/meetups/${meetup.id}/proposals`);
    expect(anon.status).toBe(401);
    // En una quedada cancelada no se puede proponer -> 400.
    const meetup2 = await createMeetup(org.token, route.id, 1);
    await api
      .post(`/meetups/${meetup2.id}/registrations`)
      .set('Authorization', `Bearer ${a.token}`)
      .send({});
    const cancelled = await api
      .post(`/meetups/${meetup2.id}/cancel`)
      .set('Authorization', `Bearer ${org.token}`);
    expect(cancelled.status).toBe(200);
    const onCancelled = await api
      .post(`/meetups/${meetup2.id}/proposals`)
      .set('Authorization', `Bearer ${a.token}`)
      .send({ proposedDateTime: future });
    expect(onCancelled.status).toBe(400);
  });

  it('OpenAPI documenta las propuestas de cambio de fecha (v0.7.0)', async () => {
    const spec = await api.get('/openapi.json');
    expect(spec.status).toBe(200);
    expect(spec.body.paths['/meetups/{id}/proposals'].post).toBeDefined();
    expect(spec.body.paths['/meetups/{id}/proposals'].get).toBeDefined();
    expect(spec.body.paths['/meetups/{id}/proposals/{proposalId}/vote'].post).toBeDefined();
    expect(spec.body.paths['/meetups/{id}/proposals/{proposalId}/cancel'].post).toBeDefined();
    expect(spec.body.components.schemas.MeetupProposal).toBeDefined();
    expect(spec.body.components.schemas.ProposalVote).toBeDefined();
    expect(spec.body.components.schemas.CreateProposalInput).toBeDefined();
    expect(spec.body.components.schemas.VoteProposalInput).toBeDefined();
    expect(spec.body.components.schemas.ProposalStatus).toBeDefined();
  });


  it('social: @usuario al registrarse, perfil público sin email y edición con unicidad', async () => {
    const boris = await api.post('/auth/register').send({
      name: 'Boris Mitkov', email: 'boris@test.local', password: 'Test12345!', role: 'ORGANIZER',
    });
    expect(boris.status).toBe(201);
    expect(boris.body.user.username).toBe('boris_mitkov');

    // Username repetido en registro -> 409.
    const dup = await api.post('/auth/register').send({
      name: 'Otro Boris', email: 'otro@test.local', password: 'Test12345!', username: 'boris_mitkov',
    });
    expect(dup.status).toBe(409);

    // Perfil público: sin email.
    const profile = await api.get('/users/boris_mitkov');
    expect(profile.status).toBe(200);
    expect(profile.body.name).toBe('Boris Mitkov');
    expect(profile.body.email).toBeUndefined();
    expect(profile.body.stats.organizedCount).toBe(0);

    // Editar bio y username; el viejo deja de existir.
    const patch = await api.patch('/me/profile')
      .set('Authorization', `Bearer ${boris.body.token}`)
      .send({ username: 'boris_sendera', bio: 'Senderismo y código.' });
    expect(patch.status).toBe(200);
    expect(patch.body.username).toBe('boris_sendera');
    expect((await api.get('/users/boris_mitkov')).status).toBe(404);
    expect((await api.get('/users/boris_sendera')).body.bio).toBe('Senderismo y código.');

    // Cuenta anterior sin username: el login se lo genera.
    const legacy = await createUser('Laia Ferrer', 'laia-legacy@test.local');
    const login = await api.post('/auth/login').send({ email: 'laia-legacy@test.local', password: 'Test12345!' });
    expect(login.status).toBe(200);
    expect(login.body.user.username).toBe('laia_ferrer');
    expect(legacy.user.id).toBe(login.body.user.id);
  });

  it('social: comentarios en ruta y quedada con me gusta y aviso al organizador', async () => {
    const org = await createUser('Marta Soler', 'marta-social@test.local', 'ORGANIZER');
    const guest = await createUser('Pol Vila', 'pol-social@test.local');
    const route = await createRoute(org.token);
    const meetup = await createMeetup(org.token, route.id, 5);

    const routeComment = await api.post(`/routes/${route.id}/comments`)
      .set('Authorization', `Bearer ${guest.token}`)
      .send({ text: '¿Hay agua en el camino?' });
    expect(routeComment.status).toBe(201);
    expect(routeComment.body.user.username).toBeNull();

    const meetupComment = await api.post(`/meetups/${meetup.id}/comments`)
      .set('Authorization', `Bearer ${guest.token}`)
      .send({ text: 'Nos vemos en la parada.' });
    expect(meetupComment.status).toBe(201);

    const like = await api.post(`/meetups/${meetup.id}/comments/${meetupComment.body.id}/like`)
      .set('Authorization', `Bearer ${org.token}`);
    expect(like.body).toEqual({ likeCount: 1, likedByMe: true });
    const unlike = await api.post(`/meetups/${meetup.id}/comments/${meetupComment.body.id}/like`)
      .set('Authorization', `Bearer ${org.token}`);
    expect(unlike.body).toEqual({ likeCount: 0, likedByMe: false });

    const list = await api.get(`/routes/${route.id}/comments`);
    expect(list.body.data).toHaveLength(1);
    expect(list.body.data[0].likeCount).toBe(0);

    // La organizadora recibe avisos de ambos comentarios.
    const notices = await testPrisma.notification.findMany({ where: { userId: org.user.id, type: 'COMMENT' } });
    expect(notices).toHaveLength(2);
  });

  it('social: fotos de quedada con validación de firma y permisos de borrado', async () => {
    const org = await createUser('Marta Soler', 'marta-fotos@test.local', 'ORGANIZER');
    const guest = await createUser('Laia Ferrer', 'laia-fotos@test.local');
    const other = await createUser('Pol Vila', 'pol-fotos@test.local');
    const route = await createRoute(org.token);
    const meetup = await createMeetup(org.token, route.id, 5);
    // Solo sube fotos quien tiene plaza confirmada (ITV bloque 2).
    const guestReg = await api.post(`/meetups/${meetup.id}/registrations`)
      .set('Authorization', `Bearer ${guest.token}`);
    expect(guestReg.body.status).toBe('CONFIRMADA');

    // PNG válido de 1x1.
    const png = Buffer.from(
      'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8Xw8AAwMCAO+ip1sAAAAASUVORK5CYII=',
      'base64',
    );
    const up = await api.post(`/meetups/${meetup.id}/photos`)
      .set('Authorization', `Bearer ${guest.token}`)
      .field('caption', 'Cima al amanecer')
      .attach('photo', png, { filename: 'cima.png', contentType: 'image/png' });
    expect(up.status).toBe(201);
    expect(up.body.caption).toBe('Cima al amanecer');
    expect(up.body.imageUrl).toMatch(/^\/uploads\//);

    // Archivo falso con mimetype de imagen -> 400 por firma.
    const fake = await api.post(`/meetups/${meetup.id}/photos`)
      .set('Authorization', `Bearer ${guest.token}`)
      .attach('photo', Buffer.from('esto no es una imagen'), { filename: 'falsa.png', contentType: 'image/png' });
    expect(fake.status).toBe(400);

    const gallery = await api.get(`/meetups/${meetup.id}/photos`);
    expect(gallery.body).toHaveLength(1);

    // Otra persona no puede borrarla; la organizadora sí.
    const forbidden = await api.delete(`/meetups/${meetup.id}/photos/${up.body.id}`)
      .set('Authorization', `Bearer ${other.token}`);
    expect(forbidden.status).toBe(403);
    const deleted = await api.delete(`/meetups/${meetup.id}/photos/${up.body.id}`)
      .set('Authorization', `Bearer ${org.token}`);
    expect(deleted.status).toBe(200);
    expect((await api.get(`/meetups/${meetup.id}/photos`)).body).toHaveLength(0);
  });

  it('ITV bloque 2: promoción sin email y detalle público sin espera/canceladas', async () => {
    const org = await createUser('Marta ITV2', 'marta-itv2@test.local', 'ORGANIZER');
    const a = await createUser('Aina Confirmada', 'aina-itv2@test.local');
    const b = await createUser('Bruno Espera', 'bruno-itv2@test.local');
    const c = await createUser('Carla Espera', 'carla-itv2@test.local');
    const route = await createRoute(org.token);
    const meetup = await createMeetup(org.token, route.id, 1);
    for (const u of [a, b, c]) {
      await api.post(`/meetups/${meetup.id}/registrations`)
        .set('Authorization', `Bearer ${u.token}`);
    }

    // Anónimo: solo la confirmada y conteos; ni nombres ni emails
    // de la lista de espera.
    const anon = await api.get(`/meetups/${meetup.id}`);
    expect(anon.status).toBe(200);
    expect(anon.body.registrations.map((r: { userId: string }) => r.userId)).toEqual([a.user.id]);
    expect(anon.body.attendees.map((x: { userId: string }) => x.userId)).toEqual([a.user.id]);
    expect(anon.body.registrationCounts).toEqual({ confirmed: 1, waitlist: 2 });
    const anonJson = JSON.stringify(anon.body);
    expect(anonJson).not.toContain('Bruno Espera');
    expect(anonJson).not.toContain('Carla Espera');
    expect(anonJson).not.toContain('@test.local');

    // Bruno (en espera) ve su inscripción y la confirmada, no la de Carla.
    const asWait = await api.get(`/meetups/${meetup.id}`)
      .set('Authorization', `Bearer ${b.token}`);
    expect(asWait.body.registrations.map((r: { userId: string }) => r.userId).sort())
      .toEqual([a.user.id, b.user.id].sort());
    expect(JSON.stringify(asWait.body)).not.toContain('Carla Espera');

    // Aina cancela: Bruno promociona, pero la respuesta no lleva
    // su email ni su nombre.
    const cancel = await api.delete(`/meetups/${meetup.id}/registrations/me`)
      .set('Authorization', `Bearer ${a.token}`);
    expect(cancel.status).toBe(200);
    expect(cancel.body.promoted).toEqual([
      expect.objectContaining({ userId: b.user.id, status: 'CONFIRMADA' }),
    ]);
    expect(cancel.body.promoted[0]).not.toHaveProperty('email');
    expect(cancel.body.promoted[0]).not.toHaveProperty('name');
    expect(JSON.stringify(cancel.body)).not.toContain('bruno-itv2@test.local');
    expect(JSON.stringify(cancel.body)).not.toContain('Bruno Espera');

    // Tras la cancelación, el anónimo ya no ve a Aina (cancelada).
    const after = await api.get(`/meetups/${meetup.id}`);
    expect(after.body.registrations.map((r: { userId: string }) => r.userId)).toEqual([b.user.id]);
    expect(JSON.stringify(after.body)).not.toContain('Aina Confirmada');

    // Ampliar plazas promociona a Carla, también sin email/nombre.
    const edited = await api.patch(`/meetups/${meetup.id}`)
      .set('Authorization', `Bearer ${org.token}`)
      .send({ totalSpots: 2 });
    expect(edited.status).toBe(200);
    expect(edited.body.promoted).toEqual([
      expect.objectContaining({ userId: c.user.id, status: 'CONFIRMADA' }),
    ]);
    expect(JSON.stringify(edited.body)).not.toContain('carla-itv2@test.local');
    expect(JSON.stringify(edited.body)).not.toContain('Carla Espera');
    expect(edited.body).not.toHaveProperty('promotedNotifications');
  });

  it('ITV bloque 2: foto de quedada solo con plaza confirmada y sin EXIF', async () => {
    const org = await createUser('Marta Fotos2', 'marta-fotos2@test.local', 'ORGANIZER');
    const guest = await createUser('Laia Fotos2', 'laia-fotos2@test.local');
    const waiter = await createUser('Pol Espera2', 'pol-espera2@test.local');
    const outsider = await createUser('Joan Fuera2', 'joan-fuera2@test.local');
    const route = await createRoute(org.token);
    const meetup = await createMeetup(org.token, route.id, 1);
    await api.post(`/meetups/${meetup.id}/registrations`)
      .set('Authorization', `Bearer ${guest.token}`);
    const wait = await api.post(`/meetups/${meetup.id}/registrations`)
      .set('Authorization', `Bearer ${waiter.token}`);
    expect(wait.body.status).toBe('LISTA_ESPERA');

    const png = Buffer.from(
      'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8Xw8AAwMCAO+ip1sAAAAASUVORK5CYII=',
      'base64',
    );
    // Sin inscripción y en lista de espera: 403.
    for (const u of [outsider, waiter]) {
      const res = await api.post(`/meetups/${meetup.id}/photos`)
        .set('Authorization', `Bearer ${u.token}`)
        .attach('photo', png, { filename: 'cima.png', contentType: 'image/png' });
      expect(res.status).toBe(403);
    }
    expect((await api.get(`/meetups/${meetup.id}/photos`)).body).toHaveLength(0);

    // Confirmada sube un JPEG con EXIF/GPS: se guarda sin metadatos.
    const segment = (marker: number, payload: Buffer) => {
      const header = Buffer.alloc(4);
      header[0] = 0xff; header[1] = marker;
      header.writeUInt16BE(payload.length + 2, 2);
      return Buffer.concat([header, payload]);
    };
    const jpeg = Buffer.concat([
      Buffer.from([0xff, 0xd8]),
      segment(0xe0, Buffer.concat([
        Buffer.from('JFIF\0', 'ascii'), Buffer.from([1, 1, 0, 0, 1, 0, 1, 0, 0]),
      ])),
      segment(0xe1, Buffer.from('Exif\0\0II*\0GPSLatitude 41.3874', 'ascii')),
      segment(0xc0, Buffer.from([8, 0, 1, 0, 1, 1, 1, 0x11, 0])),
      segment(0xda, Buffer.from([1, 1, 0, 0, 63, 0])),
      Buffer.from([0x11, 0xff, 0x00, 0x22]),
      Buffer.from([0xff, 0xd9]),
    ]);
    const up = await api.post(`/meetups/${meetup.id}/photos`)
      .set('Authorization', `Bearer ${guest.token}`)
      .attach('photo', jpeg, { filename: 'cima.jpg', contentType: 'image/jpeg' });
    expect(up.status).toBe(201);
    const stored = fs.readFileSync(
      path.join(PROJECT_ROOT, 'public', 'uploads', path.basename(up.body.imageUrl)),
    );
    expect(stored.toString('latin1')).not.toContain('Exif');
    expect(stored.toString('latin1')).not.toContain('GPSLatitude');
    expect(stored.subarray(0, 2)).toEqual(Buffer.from([0xff, 0xd8]));
    fs.unlinkSync(path.join(PROJECT_ROOT, 'public', 'uploads', path.basename(up.body.imageUrl)));

    // La organizadora también puede subir sin inscripción.
    const orgUp = await api.post(`/meetups/${meetup.id}/photos`)
      .set('Authorization', `Bearer ${org.token}`)
      .attach('photo', png, { filename: 'cima.png', contentType: 'image/png' });
    expect(orgUp.status).toBe(201);
    fs.unlinkSync(path.join(PROJECT_ROOT, 'public', 'uploads', path.basename(orgUp.body.imageUrl)));
  });

  it('ITV bloque 2: JSON malformado, búsqueda inválida y registro genérico', async () => {
    // JSON malformado: 400 INVALID_JSON, no 500.
    const malformed = await api.post('/auth/login')
      .set('Content-Type', 'application/json')
      .send('{esto no es json');
    expect(malformed.status).toBe(400);
    expect(malformed.body.error.code).toBe('INVALID_JSON');

    // Parámetros de búsqueda/paginación inválidos: 400, no 500.
    const badQueries = [
      `/routes?q=${'x'.repeat(101)}`,
      '/routes?difficulty=EXTREMA',
      '/routes?page=abc',
      '/routes?page=0',
      '/routes?limit=101',
      '/meetups?status=NO_EXISTE',
      '/meetups?dateFrom=ayer',
      '/meetups?dateFrom=2026-12-20&dateTo=2026-12-01',
    ];
    for (const url of badQueries) {
      const res = await api.get(url);
      expect(res.status, url).toBe(400);
    }
    // Y los válidos siguen funcionando.
    expect((await api.get('/routes?q=collserola&page=1&limit=10')).status).toBe(200);
    expect((await api.get('/meetups?status=ABIERTA&limit=10')).status).toBe(200);

    // Registro duplicado: mensaje genérico sin revelar que el
    // email ya existe (enumeración de correos).
    const first = await api.post('/auth/register').send({
      name: 'Núria ITV2', email: 'nuria-itv2@test.local', password: 'Test12345!',
    });
    expect(first.status).toBe(201);
    const duplicate = await api.post('/auth/register').send({
      name: 'Otra Persona', email: 'nuria-itv2@test.local', password: 'Test12345!',
    });
    expect(duplicate.status).toBe(409);
    expect(duplicate.body.error.code).toBe('REGISTRATION_FAILED');
    expect(duplicate.body.error.message).not.toContain('Ya existe');
    expect(duplicate.body.error.message).toContain('Si ya tienes cuenta, inicia sesión');
  });

  it('rate limiting en /auth', async () => {
    // Este test va el último: agota el límite (60/min por IP en
    // tests, ver tests/setup.ts) con logins fallidos y comprueba que
    // al final llega un 429.
    let saw429 = false;
    for (let i = 0; i < 80; i++) {
      const res = await api
        .post('/auth/login')
        .send({ email: 'nadie@test.local', password: 'ClaveIncorrecta123' });
      if (res.status === 429) {
        saw429 = true;
        expect(res.body.error.code).toBe('RATE_LIMITED');
        break;
      }
      expect([401, 400]).toContain(res.status);
    }
    expect(saw429).toBe(true);
  });
});
