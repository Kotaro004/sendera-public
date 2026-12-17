import { describe, expect, it } from 'vitest';
import { hashPassword, verifyPassword } from '../src/utils/password';
import { signToken, verifyToken } from '../src/utils/jwt';
import { loginSchema, registerSchema } from '../src/modules/auth/auth.schemas';

// Estos tests no necesitan base de datos.
// Las variables de entorno las pone tests/setup.ts antes de importar src.

describe('auth — contraseñas', () => {
  it('hashea una contraseña y la verifica correctamente', async () => {
    const hash = await hashPassword('contraseña-segura-123');
    expect(hash).not.toBe('contraseña-segura-123');
    expect(await verifyPassword('contraseña-segura-123', hash)).toBe(true);
    expect(await verifyPassword('otra-contraseña', hash)).toBe(false);
  });
});

describe('auth — JWT', () => {
  it('firma un token y lo verifica con el usuario y el rol', () => {
    const token = signToken({ sub: 'user-1', email: 'boris@example.com', role: 'ORGANIZER', tokenVersion: 3 });
    const payload = verifyToken(token);
    expect(payload.sub).toBe('user-1');
    expect(payload.email).toBe('boris@example.com');
    expect(payload.role).toBe('ORGANIZER');
    expect(payload.tokenVersion).toBe(3);
  });

  it('rechaza un token manipulado', () => {
    const token = signToken({ sub: 'user-1', email: 'boris@example.com', role: 'PARTICIPANT', tokenVersion: 0 });
    expect(() => verifyToken(token + 'x')).toThrow();
  });
});

describe('auth — validación con zod', () => {
  it('rechaza un registro con contraseña corta', () => {
    const result = registerSchema.safeParse({
      name: 'Boris',
      email: 'boris@example.com',
      password: '123',
    });
    expect(result.success).toBe(false);
  });

  it('acepta un registro válido', () => {
    const result = registerSchema.safeParse({
      name: 'Boris Mitkov',
      email: 'boris@example.com',
      password: 'contraseña-segura-123',
      role: 'ORGANIZER',
    });
    expect(result.success).toBe(true);
  });

  it('acepta un registro sin rol (el servicio lo crea PARTICIPANT por defecto)', () => {
    const result = registerSchema.safeParse({
      name: 'Boris Mitkov',
      email: 'boris@example.com',
      password: 'contraseña-segura-123',
    });
    expect(result.success).toBe(true);
  });

  it('rechaza un registro con rol ADMIN (no se puede pedir en registro)', () => {
    const result = registerSchema.safeParse({
      name: 'Boris Mitkov',
      email: 'boris@example.com',
      password: 'contraseña-segura-123',
      role: 'ADMIN',
    });
    expect(result.success).toBe(false);
  });

  it('rechaza un login con email inválido', () => {
    const result = loginSchema.safeParse({ email: 'no-es-un-email', password: 'x' });
    expect(result.success).toBe(false);
  });
});
