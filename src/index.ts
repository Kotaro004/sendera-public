import { config } from './config/env';
import { createApp } from './app';
import { prisma } from './lib/prisma';
import { seedDatabase } from './lib/seed';
import { ensureExtraRoutes } from './lib/extraRoutes';
import { ensureRouteCovers } from './lib/routeCovers';
import { ensureUsernames } from './lib/username';

async function main() {
  const app = createApp();

  // Comprueba la conexión a la BD al arrancar.
  // Si la BD no está levantada, el error es explícito y el proceso sale.
  try {
    await prisma.$connect();
    console.log('Conectado a PostgreSQL');
  } catch (err) {
    console.error('No se pudo conectar a PostgreSQL. ¿Está levantada? `npm run db:up`');
    console.error(err);
    process.exit(1);
  }

  // Siembra automática de datos de demo: solo si SEED_ON_BOOT=true y
  // la BD está vacía (0 usuarios). Si el seed falla, la app sigue
  // arrancando con la BD vacía; el error solo queda registrado.
  // @usuario para cuentas anteriores: idempotente, en cada arranque.
  try {
    const filled = await ensureUsernames();
    if (filled) console.log(`Usernames generados para ${filled} cuentas anteriores.`);
  } catch (err) {
    console.error('No se pudieron generar los usernames:', err);
  }

  if (config.seedOnBoot) {
    try {
      const userCount = await prisma.user.count();
      if (userCount === 0) {
        console.log('SEED_ON_BOOT: BD vacía, sembrando datos de demo…');
        await seedDatabase();
      } else {
        console.log(`SEED_ON_BOOT: ya hay ${userCount} usuarios, no se siembra.`);
      }
      // Repertorio ampliado: crea solo las rutas que falten, también
      // en BDs ya pobladas. Idempotente y sin borrar nada.
      await ensureExtraRoutes();
      // Portadas épicas de Wikimedia Commons para las rutas del
      // repertorio sin foto. Idempotente, no pisa fotos de usuarios.
      await ensureRouteCovers();
    } catch (err) {
      console.error('SEED_ON_BOOT: el seed falló, la app sigue con la BD vacía:', err);
    }
  }

  app.listen(config.port, () => {
    console.log(`Sendera API en http://localhost:${config.port}`);
    console.log('GET /health para comprobar que responde');
  });
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
