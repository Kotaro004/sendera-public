// Sendera — tests del bloque 1 de la ITV de seguridad.
// Sin BD (Prisma mockeado): cuentas demo, traversal de fotos,
// JWT/tokenVersion, trust proxy y CORS.
import fs from 'node:fs';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('../src/lib/prisma', () => ({
  prisma: {
    user: { findUnique: vi.fn(), findMany: vi.fn(), updateMany: vi.fn() },
    route: { findUnique: vi.fn(), update: vi.fn() },
    routePhoto: { count: vi.fn(), create: vi.fn(), delete: vi.fn(), findFirst: vi.fn() },
  },
}));

import { prisma } from '../src/lib/prisma';
import { isSafeUploadUrl, isValidPhotoUrl, resolveUploadPath } from '../src/lib/photoUrl';
import { DEMO_ACCOUNT_EMAILS, neutralizeDemoAccounts } from '../src/lib/demoAccounts';
import { getSeedPassword } from '../src/lib/seed';
import { capJwtExpiresIn, shouldTrustProxy } from '../src/config/env';
import { signToken } from '../src/utils/jwt';
import { optionalAuth, requireAuth } from '../src/middlewares/auth';
import { deleteUploadedFile } from '../src/middlewares/upload';
import { isAllowedOrigin } from '../src/app';
import { createPhotoSchema } from '../src/modules/routes/routes.schemas';
import { deleteRoutePhoto } from '../src/modules/routes/routes.service';

const mock = (fn: unknown) => fn as ReturnType<typeof vi.fn>;
const UPLOADS_DIR = path.join(process.cwd(), 'public', 'uploads');

beforeEach(() => vi.clearAllMocks());

describe('seguridad — URL de foto estricta', () => {
  it('acepta subidas seguras y Wikimedia https', () => {
    expect(isValidPhotoUrl('/uploads/1720000000000-abc123.jpg')).toBe(true);
    expect(isValidPhotoUrl('/uploads/foto_1.PNG')).toBe(true);
    expect(isValidPhotoUrl('https://upload.wikimedia.org/wikipedia/commons/f/f6/Vallcarca3.JPG')).toBe(true);
    expect(isValidPhotoUrl('https://thumb.wikimedia.org/wikipedia/commons/thumb/7/7d/La_Mola_%28Montserrat%29.jpg/1280px-La_Mola.jpg')).toBe(true);
  });

  it('rechaza traversal, encoding, backslash y rutas absolutas', () => {
    const attacks = [
      '/uploads/../../public/app.js',
      '/uploads/../app.js',
      '/uploads/..%2f..%2fpublic%2fapp.js',
      '/uploads/%2e%2e/app.js',
      '/uploads/..\\..\\public\\app.js',
      '/uploads/sub/foto.jpg',
      '/uploads/foto.jpg?x=1',
      '/uploads/foto.jpg#x',
      '/uploads/.hidden.jpg',
      '/uploads/foto.exe',
      '/uploads/',
      '/etc/passwd',
      '//uploads/foto.jpg',
      'uploads/foto.jpg',
    ];
    for (const u of attacks) {
      expect(isValidPhotoUrl(u), u).toBe(false);
      expect(isSafeUploadUrl(u), u).toBe(false);
      expect(createPhotoSchema.safeParse({ imageUrl: u }).success, u).toBe(false);
    }
  });

  it('rechaza https que no sea Wikimedia y otros esquemas', () => {
    const bad = [
      'https://example.com/foto.jpg',
      'https://upload.wikimedia.org.evil.com/foto.jpg',
      'https://evilupload.wikimedia.org/foto.jpg',
      'http://upload.wikimedia.org/foto.jpg',
      'https://user:pass@upload.wikimedia.org/foto.jpg',
      'https://upload.wikimedia.org:8443/foto.jpg',
      'https://upload.wikimedia.org/wikipedia/../secret.jpg',
      'https://upload.wikimedia.org/%2e%2e/secret.jpg',
      'javascript:alert(1)',
      'data:image/png;base64,AAAA',
    ];
    for (const u of bad) {
      expect(isValidPhotoUrl(u), u).toBe(false);
    }
  });

  it('resolveUploadPath solo resuelve dentro de uploads', () => {
    expect(resolveUploadPath('/uploads/foto.jpg', UPLOADS_DIR))
      .toBe(path.join(UPLOADS_DIR, 'foto.jpg'));
    expect(resolveUploadPath('/uploads/../../public/app.js', UPLOADS_DIR)).toBeNull();
    expect(resolveUploadPath('https://upload.wikimedia.org/x.jpg', UPLOADS_DIR)).toBeNull();
    expect(resolveUploadPath(null, UPLOADS_DIR)).toBeNull();
  });
});

describe('seguridad — borrado de archivos sin traversal', () => {
  const sentinel = path.join(UPLOADS_DIR, `security-sentinel-${Date.now()}.jpg`);
  const legit = path.join(UPLOADS_DIR, `security-legit-${Date.now()}.jpg`);

  afterEach(() => {
    for (const f of [sentinel, legit]) fs.rmSync(f, { force: true });
  });

  it('deleteUploadedFile con traversal no borra fuera ni dentro', async () => {
    fs.mkdirSync(UPLOADS_DIR, { recursive: true });
    fs.writeFileSync(sentinel, 'sentinel');
    const appJs = path.join(process.cwd(), 'public', 'app.js');
    const appJsBefore = fs.existsSync(appJs);
    // Ataque clásico: salir de uploads hasta public/app.js, y
    // variante que con basename caería sobre el centinela.
    await deleteUploadedFile('/uploads/../../public/app.js');
    await deleteUploadedFile(`/uploads/../../public/uploads/${path.basename(sentinel)}`);
    await deleteUploadedFile(`/uploads/..%2f${path.basename(sentinel)}`);
    expect(fs.existsSync(sentinel)).toBe(true);
    expect(fs.existsSync(appJs)).toBe(appJsBefore);
  });

  it('deleteUploadedFile borra una subida legítima', async () => {
    fs.mkdirSync(UPLOADS_DIR, { recursive: true });
    fs.writeFileSync(legit, 'foto');
    await deleteUploadedFile(`/uploads/${path.basename(legit)}`);
    expect(fs.existsSync(legit)).toBe(false);
  });

  it('borrar una foto de ruta con imageUrl traversal no borra public/app.js', async () => {
    mock(prisma.route.findUnique).mockResolvedValue({ id: 'route-1', createdById: 'org-1' });
    mock(prisma.routePhoto.findFirst).mockResolvedValue({
      id: 'photo-1', imageUrl: '/uploads/../../public/app.js',
    });
    mock(prisma.routePhoto.delete).mockResolvedValue({ id: 'photo-1' });
    const appJs = path.join(process.cwd(), 'public', 'app.js');
    const before = fs.existsSync(appJs) ? fs.statSync(appJs).mtimeMs : null;
    await deleteRoutePhoto('route-1', 'photo-1', { id: 'org-1', role: 'ORGANIZER' });
    expect(prisma.routePhoto.delete).toHaveBeenCalled();
    const after = fs.existsSync(appJs) ? fs.statSync(appJs).mtimeMs : null;
    expect(after).toBe(before);
  });
});

describe('seguridad — neutralización de cuentas demo', () => {
  it('cubre las 5 cuentas conocidas, incluida admin', () => {
    expect([...DEMO_ACCOUNT_EMAILS]).toEqual([
      'marta@sendera.test', 'jordi@sendera.test', 'laia@sendera.test',
      'pol@sendera.test', 'admin@sendera.test',
    ]);
  });

  it('pone contraseña aleatoria distinta por cuenta, tokenVersion+1 y marca', async () => {
    mock(prisma.user.findMany).mockResolvedValue([
      { id: 'u-marta', email: 'marta@sendera.test' },
      { id: 'u-admin', email: 'admin@sendera.test' },
    ]);
    mock(prisma.user.updateMany).mockResolvedValue({ count: 1 });

    await expect(neutralizeDemoAccounts()).resolves.toBe(2);

    expect(prisma.user.findMany).toHaveBeenCalledWith({
      where: { email: { in: [...DEMO_ACCOUNT_EMAILS] }, demoNeutralizedAt: null },
      select: { id: true, email: true },
    });
    const calls = mock(prisma.user.updateMany).mock.calls;
    expect(calls).toHaveLength(2);
    const hashes = calls.map(([arg]) => arg.data.passwordHash as string);
    for (const [arg] of calls) {
      expect(arg.where.demoNeutralizedAt).toBeNull();
      expect(arg.data.tokenVersion).toEqual({ increment: 1 });
      expect(arg.data.demoNeutralizedAt).toBeInstanceOf(Date);
      expect(arg.data.passwordHash).toMatch(/^\$2[aby]\$10\$/);
    }
    // Aleatoria por cuenta: los hashes no coinciden entre sí.
    expect(hashes[0]).not.toBe(hashes[1]);
  });

  it('es idempotente: sin cuentas pendientes no actualiza nada', async () => {
    mock(prisma.user.findMany).mockResolvedValue([]);
    await expect(neutralizeDemoAccounts()).resolves.toBe(0);
    expect(prisma.user.updateMany).not.toHaveBeenCalled();
  });
});

describe('seguridad — getSeedPassword desde el entorno', () => {
  const saved = { ...process.env };
  afterEach(() => {
    process.env.SEED_PASSWORD = saved.SEED_PASSWORD;
    process.env.NODE_ENV = saved.NODE_ENV;
  });

  it('usa SEED_PASSWORD si tiene 12+ caracteres', () => {
    process.env.SEED_PASSWORD = 'una-clave-larga-123';
    expect(getSeedPassword()).toBe('una-clave-larga-123');
  });

  it('rechaza SEED_PASSWORD corta', () => {
    process.env.SEED_PASSWORD = 'corta';
    expect(() => getSeedPassword()).toThrow(/al menos 12/);
  });

  it('en dev/test sin SEED_PASSWORD da error claro (sin valor por defecto)', () => {
    delete process.env.SEED_PASSWORD;
    process.env.NODE_ENV = 'test';
    expect(() => getSeedPassword()).toThrow(/Falta SEED_PASSWORD/);
  });

  it('en producción sin SEED_PASSWORD genera una aleatoria no impresa', () => {
    delete process.env.SEED_PASSWORD;
    process.env.NODE_ENV = 'production';
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    const a = getSeedPassword();
    const b = getSeedPassword();
    expect(a.length).toBeGreaterThanOrEqual(24);
    expect(a).not.toBe(b);
    // El aviso no contiene la contraseña generada.
    for (const call of warn.mock.calls) {
      expect(String(call[0])).not.toContain(a);
    }
    warn.mockRestore();
  });
});

describe('seguridad — JWT vigencia y tokenVersion', () => {
  it('recorta la vigencia a 24 h como máximo', () => {
    expect(capJwtExpiresIn(undefined)).toBe('24h');
    expect(capJwtExpiresIn('7d')).toBe('24h');
    expect(capJwtExpiresIn('48h')).toBe('24h');
    expect(capJwtExpiresIn('24h')).toBe('24h');
    expect(capJwtExpiresIn('12h')).toBe('12h');
    expect(capJwtExpiresIn('3600')).toBe('3600');
    expect(capJwtExpiresIn('basura')).toBe('24h');
  });

  function fakeReqRes(token?: string) {
    const req = {
      headers: token ? { authorization: `Bearer ${token}` } : {},
    } as never;
    return { req, res: {} as never, next: vi.fn() };
  }

  it('requireAuth acepta tokenVersion coincidente y usa el rol de la BD', async () => {
    mock(prisma.user.findUnique).mockResolvedValue({
      id: 'u1', email: 'a@example.com', role: 'ADMIN', tokenVersion: 2,
    });
    const token = signToken({ sub: 'u1', email: 'a@example.com', role: 'PARTICIPANT', tokenVersion: 2 });
    const { req, res, next } = fakeReqRes(token);
    await requireAuth(req, res, next);
    expect(next).toHaveBeenCalledWith();
    expect((req as { user?: { role: string } }).user?.role).toBe('ADMIN');
  });

  it('requireAuth rechaza tokenVersion antigua (contraseña/rol cambiado)', async () => {
    mock(prisma.user.findUnique).mockResolvedValue({
      id: 'u1', email: 'a@example.com', role: 'PARTICIPANT', tokenVersion: 3,
    });
    const token = signToken({ sub: 'u1', email: 'a@example.com', role: 'PARTICIPANT', tokenVersion: 2 });
    const { req, res, next } = fakeReqRes(token);
    await requireAuth(req, res, next);
    expect(next.mock.calls[0][0]).toMatchObject({ status: 401 });
  });

  it('requireAuth rechaza tokens sin tokenVersion (anteriores al arreglo)', async () => {
    const legacy = signToken({ sub: 'u1', email: 'a@example.com', role: 'ADMIN' } as never);
    const { req, res, next } = fakeReqRes(legacy);
    await requireAuth(req, res, next);
    expect(next.mock.calls[0][0]).toMatchObject({ status: 401 });
    expect(prisma.user.findUnique).not.toHaveBeenCalled();
  });

  it('optionalAuth trata un token invalidado como anónimo', async () => {
    mock(prisma.user.findUnique).mockResolvedValue({
      id: 'u1', email: 'a@example.com', role: 'PARTICIPANT', tokenVersion: 9,
    });
    const token = signToken({ sub: 'u1', email: 'a@example.com', role: 'PARTICIPANT', tokenVersion: 1 });
    const { req, res, next } = fakeReqRes(token);
    await optionalAuth(req, res, next);
    expect(next).toHaveBeenCalledWith();
    expect((req as { user?: unknown }).user).toBeUndefined();
  });
});

describe('seguridad — trust proxy y CORS', () => {
  it('trust proxy solo en producción o Render', () => {
    expect(shouldTrustProxy({ NODE_ENV: 'production' })).toBe(true);
    expect(shouldTrustProxy({ NODE_ENV: 'development', RENDER: 'true' })).toBe(true);
    expect(shouldTrustProxy({ NODE_ENV: 'development' })).toBe(false);
    expect(shouldTrustProxy({ NODE_ENV: 'test' })).toBe(false);
    expect(shouldTrustProxy({})).toBe(false);
  });

  it('CORS: mismo origen sí, otro origen no, localhost solo en dev', () => {
    // Sin Origin (curl / mismo origen sin CORS).
    expect(isAllowedOrigin(undefined, 'sendera.example', 'production')).toBe(true);
    // Mismo origen.
    expect(isAllowedOrigin('https://sendera.example', 'sendera.example', 'production')).toBe(true);
    // Origen ajeno en producción.
    expect(isAllowedOrigin('https://evil.example', 'sendera.example', 'production')).toBe(false);
    expect(isAllowedOrigin('https://sendera.example.evil.example', 'sendera.example', 'production')).toBe(false);
    // Localhost: dev sí, producción no.
    expect(isAllowedOrigin('http://localhost:5173', 'localhost:3000', 'development')).toBe(true);
    expect(isAllowedOrigin('http://127.0.0.1:5173', 'sendera.example', 'development')).toBe(true);
    expect(isAllowedOrigin('http://localhost:5173', 'sendera.example', 'production')).toBe(false);
    // Origin malformado o esquema raro.
    expect(isAllowedOrigin('no-es-una-url', 'sendera.example', 'production')).toBe(false);
    expect(isAllowedOrigin('null', 'sendera.example', 'production')).toBe(false);
  });
});
