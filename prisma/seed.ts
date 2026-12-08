/**
 * Sendera — seed de desarrollo (envoltorio manual).
 *
 * La lógica está en src/lib/seed.ts (se compila con `tsc` y la usa
 * también el arranque del servidor cuando SEED_ON_BOOT=true).
 * Este archivo solo la ejecuta cuando se corre directamente:
 *
 *   npm run db:seed
 *   # o: npx tsx prisma/seed.ts
 *   # o: npx prisma migrate reset (lo ejecuta solo al final)
 *
 * Contraseña de los usuarios de seed: sale de la variable de entorno
 * `SEED_PASSWORD` (mínimo 12 caracteres, ver src/lib/seed.ts).
 * Sin ella el seed no se ejecuta. En local va en `.env`.
 */
import 'dotenv/config';
import { seedDatabase } from '../src/lib/seed';
import { prisma } from '../src/lib/prisma';

async function main(): Promise<void> {
  await seedDatabase();
}

// Solo se ejecuta como script (tsx prisma/seed.ts); importar este
// archivo desde otro sitio no siembra nada.
const isMainEntry =
  typeof require !== 'undefined' &&
  typeof module !== 'undefined' &&
  require.main === module;

if (isMainEntry) {
  main()
    .catch((err) => {
      console.error('Error en el seed:', err);
      process.exit(1);
    })
    .finally(async () => {
      await prisma.$disconnect();
    });
}
