// Sendera — neutralización de las cuentas demo del seed
// (ITV de seguridad, bloque 1).
//
// Las cuentas demo conocidas (@sendera.test) se crearon en su día
// con una contraseña pública que estaba en el código. Para cerrar
// ese agujero sin borrar contenido ni romper claves foráneas, al
// arrancar (siempre, no solo con SEED_ON_BOOT; ver src/index.ts)
// se neutraliza cada cuenta demo que aún no lo esté:
//
//   passwordHash  -> hash bcrypt de una contraseña aleatoria
//                    (crypto.randomBytes) que nadie conoce y que
//                    nunca se imprime ni se guarda en claro.
//   tokenVersion  -> +1 (invalida los JWT ya emitidos).
//   demoNeutralizedAt -> marca de tiempo (el marcador idempotente).
//
// No se compara contra la contraseña antigua: eso obligaría a
// mantenerla en el código. El marcador demoNeutralizedAt distingue
// las cuentas anteriores a este arreglo (null -> neutralizar) de
// las creadas después por el seed con SEED_PASSWORD del entorno
// (el seed pone la marca al crearlas, porque su contraseña ya no
// es pública; ver src/lib/seed.ts). Ejecutarlo en cada arranque es
// idempotente: sin cuentas pendientes no hace nada.
//
// Cubrir también admin@sendera.test exista o no: si no existe, no
// se crea nada; si existe y no está marcada, se neutraliza igual.
import crypto from 'node:crypto';
import bcrypt from 'bcryptjs';
import { prisma } from './prisma';

/** Emails de las cuentas demo que crea el seed. */
export const DEMO_ACCOUNT_EMAILS = [
  'marta@sendera.test',
  'jordi@sendera.test',
  'laia@sendera.test',
  'pol@sendera.test',
  'admin@sendera.test',
] as const;

/**
 * Neutraliza las cuentas demo aún no neutralizadas.
 * Devuelve cuántas se han neutralizado en esta ejecución.
 */
export async function neutralizeDemoAccounts(): Promise<number> {
  const pending = await prisma.user.findMany({
    where: {
      email: { in: [...DEMO_ACCOUNT_EMAILS] },
      demoNeutralizedAt: null,
    },
    select: { id: true, email: true },
  });

  let neutralized = 0;
  for (const user of pending) {
    // Contraseña aleatoria distinta por cuenta, desconocida para
    // todo el mundo (incluido este proceso: solo se guarda el hash).
    const randomPassword = crypto.randomBytes(32).toString('base64url');
    const passwordHash = await bcrypt.hash(randomPassword, 10);
    // updateMany con la condición demoNeutralizedAt: null para que
    // dos instancias arrancando a la vez no se pisen: solo una
    // gana y la otra ve count 0.
    const result = await prisma.user.updateMany({
      where: { id: user.id, demoNeutralizedAt: null },
      data: {
        passwordHash,
        tokenVersion: { increment: 1 },
        demoNeutralizedAt: new Date(),
      },
    });
    neutralized += result.count;
  }
  return neutralized;
}
