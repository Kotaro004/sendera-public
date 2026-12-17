/**
 * Sendera — seed de datos de demo.
 *
 * La lógica vive aquí (en src/) para que se compile con `tsc` y esté
 * disponible en producción (dist/), donde el servidor la ejecuta al
 * arrancar si SEED_ON_BOOT=true y la base de datos está vacía
 * (ver src/index.ts). El plan Free de Render no tiene Shell, así que
 * esta es la forma de poblar la BD de producción.
 *
 * Crea datos coherentes y reproducibles:
 * - 1 ORGANIZER (Marta Soler), 1 ADMIN (Admin Sendera) y 3 PARTICIPANT (Jordi, Laia, Pol)
 * - 7 rutas reales de Barcelona/Catalunya: las 3 iniciales (Collserola,
 *   Montserrat, Montseny) y 4 más con datos orientativos tomados de rutas
 *   públicas de Wikiloc (wikiloc.com) —distancia, desnivel, duración y
 *   dificultad—: Garraf, La Mola, Vallvidrera–Tibidabo y Funicular de
 *   Sant Joan. Las descripciones están redactadas con palabras propias.
 *   Cada ruta lleva además sus coordenadas de inicio verificadas y su
 *   guía escrita (ver src/lib/routeGuides.ts, Fase 5).
 * - 1 quedada en Collserola con 2 plazas: Jordi y Laia CONFIRMADA, Pol en LISTA_ESPERA
 *
 * Atribución: los datos de las 4 rutas nuevas son orientativos y
 * proceden de rutas públicas de Wikiloc (wikiloc.com).
 *
 * Es idempotente: borra primero los datos de seed anteriores (por email /
 * título) y vuelve a crearlos, así se puede ejecutar tantas veces como se quiera.
 *
 * Contraseña de los usuarios de seed: sale de la variable de entorno
 * `SEED_PASSWORD` (mínimo 12 caracteres). NO hay ninguna contraseña
 * por defecto en el código: si falta, el seed no se ejecuta.
 * - En local, ponla en `.env` (ver `.env.example`).
 * - En producción (Render), `render.yaml` la genera con `generateValue`
 *   y se puede consultar en el panel de Render -> Environment.
 * - Si `NODE_ENV=production` y no está definida, se genera una
 *   contraseña aleatoria que nadie conoce: las cuentas demo existen
 *   pero no se puede entrar con ellas hasta definir `SEED_PASSWORD`.
 * Las cuentas demo anteriores a este arreglo (creadas con la antigua
 * contraseña pública) se neutralizan al arrancar el servidor; ver
 * src/lib/demoAccounts.ts.
 */
import bcrypt from 'bcryptjs';
import crypto from 'node:crypto';
import { Role } from '@prisma/client';
import { prisma } from './prisma';
import { DEMO_ACCOUNT_EMAILS } from './demoAccounts';
import { ROUTE_GUIDES } from './routeGuides';
import { ROUTE_METRICS } from './routeMetrics';

export const SEED_EMAILS = [...DEMO_ACCOUNT_EMAILS];

export const SEED_ROUTE_TITLES = [
  'Collserola: Tibidabo - Vallvidrera',
  'Montserrat: Sant Jeroni des de Monistrol',
  "Montseny: Turó de l'Home des de Fontmartina",
  // Nuevas en Fase 3, con datos orientativos de rutas públicas de Wikiloc.
  'Garraf: Garraf – Vallcarca – Sitges',
  'Sant Llorenç del Munt: La Mola por el Camí dels Monjos',
  'Collserola: Baixador de Vallvidrera – Tibidabo – Carretera de les Aigües',
  'Montserrat: Funicular de Sant Joan – Sant Jeroni – Monestir',
];

export function getSeedPassword(): string {
  const fromEnv = process.env.SEED_PASSWORD;
  if (fromEnv) {
    if (fromEnv.length < 12) {
      throw new Error('SEED_PASSWORD debe tener al menos 12 caracteres.');
    }
    return fromEnv;
  }
  if (process.env.NODE_ENV === 'production') {
    // Sin SEED_PASSWORD en producción: contraseña aleatoria desconocida.
    // Las cuentas demo se crean pero nadie puede entrar con ellas.
    // NO se imprime la contraseña generada.
    console.warn(
      'SEED_PASSWORD no definida en producción: cuentas demo creadas con contraseña aleatoria. Define SEED_PASSWORD en el host para conocerla.',
    );
    return crypto.randomBytes(24).toString('base64url');
  }
  throw new Error(
    'Falta SEED_PASSWORD (mínimo 12 caracteres). Defínela en .env para sembrar datos de demo.',
  );
}

export async function seedDatabase(): Promise<void> {
  // Limpieza de una ejecución anterior del seed.
  await prisma.registration.deleteMany({
    where: { user: { email: { in: SEED_EMAILS } } },
  });
  await prisma.meetup.deleteMany({
    where: { organizer: { email: { in: SEED_EMAILS } } },
  });
  await prisma.route.deleteMany({ where: { title: { in: SEED_ROUTE_TITLES } } });
  await prisma.user.deleteMany({ where: { email: { in: SEED_EMAILS } } });

  const passwordHash = await bcrypt.hash(getSeedPassword(), 10);
  // Marca de neutralización puesta al crear: la contraseña ya no es
  // pública (sale de SEED_PASSWORD o es aleatoria), así que el
  // arranque no debe neutralizar estas cuentas (demoAccounts.ts).
  const seededAt = new Date();

  const marta = await prisma.user.create({
    data: {
      name: 'Marta Soler',
      username: 'marta_soler',
      bio: 'Organizo salidas por Collserola y Montserrat casi cada semana.',
      email: 'marta@sendera.test',
      passwordHash,
      demoNeutralizedAt: seededAt,
      role: Role.ORGANIZER,
    },
  });
  const jordi = await prisma.user.create({
    data: { name: 'Jordi Puig', username: 'jordi_puig', email: 'jordi@sendera.test', passwordHash, demoNeutralizedAt: seededAt, role: Role.PARTICIPANT },
  });
  const laia = await prisma.user.create({
    data: { name: 'Laia Ferrer', username: 'laia_ferrer', bio: 'Fan del Garraf y de las rutas con mar.', email: 'laia@sendera.test', passwordHash, demoNeutralizedAt: seededAt, role: Role.PARTICIPANT },
  });
  const pol = await prisma.user.create({
    data: { name: 'Pol Vila', username: 'pol_vila', email: 'pol@sendera.test', passwordHash, demoNeutralizedAt: seededAt, role: Role.PARTICIPANT },
  });
  const admin = await prisma.user.create({
    data: { name: 'Admin Sendera', username: 'admin_sendera', email: 'admin@sendera.test', passwordHash, demoNeutralizedAt: seededAt, role: Role.ADMIN },
  });

  const collserola = await prisma.route.create({
    data: {
      title: 'Collserola: Tibidabo - Vallvidrera',
      description:
        'Ruta circular por Collserola con vistas a Barcelona, desde el Tibidabo hasta Vallvidrera.',
      zone: 'Collserola',
      distanceKm: 12.5,
      elevationM: 350,
      durationMin: 240,
      difficulty: 'MEDIA',
      terrainType: 'Sendero',
      ...ROUTE_GUIDES['Collserola: Tibidabo - Vallvidrera'],
      ...ROUTE_METRICS['Collserola: Tibidabo - Vallvidrera'],
      photos: { create: ROUTE_METRICS['Collserola: Tibidabo - Vallvidrera'].photos },
      createdById: marta.id,
    },
  });
  await prisma.route.create({
    data: {
      title: 'Montserrat: Sant Jeroni des de Monistrol',
      description:
        'Subida clásica a Sant Jeroni, el punto más alto de Montserrat, con vistas al Pirineo y al mar.',
      zone: 'Montserrat',
      distanceKm: 10.2,
      elevationM: 720,
      durationMin: 300,
      difficulty: 'DIFICIL',
      terrainType: 'Sendero de montaña',
      ...ROUTE_GUIDES['Montserrat: Sant Jeroni des de Monistrol'],
      ...ROUTE_METRICS['Montserrat: Sant Jeroni des de Monistrol'],
      photos: { create: ROUTE_METRICS['Montserrat: Sant Jeroni des de Monistrol'].photos },
      createdById: marta.id,
    },
  });
  await prisma.route.create({
    data: {
      title: "Montseny: Turó de l'Home des de Fontmartina",
      description:
        "Ruta al Turó de l'Home, techo del Montseny, por hayedos y crestas con vistas al Pirineo.",
      zone: 'Montseny',
      distanceKm: 9,
      elevationM: 480,
      durationMin: 270,
      difficulty: 'MEDIA',
      terrainType: 'Pista forestal',
      ...ROUTE_GUIDES["Montseny: Turó de l'Home des de Fontmartina"],
      ...ROUTE_METRICS["Montseny: Turó de l'Home des de Fontmartina"],
      photos: { create: ROUTE_METRICS["Montseny: Turó de l'Home des de Fontmartina"].photos },
      createdById: marta.id,
    },
  });
  // Rutas nuevas (Fase 3): datos orientativos de rutas públicas de
  // Wikiloc (wikiloc.com); descripciones redactadas con palabras propias.
  await prisma.route.create({
    data: {
      title: 'Garraf: Garraf – Vallcarca – Sitges',
      description:
        'Recorrido lineal por el macizo del Garraf siguiendo el GR-92, de la estación de Garraf a Sitges entre viñedos, monte mediterráneo y vistas al mar.',
      zone: 'Garraf',
      distanceKm: 15.5,
      elevationM: 575,
      durationMin: 300,
      difficulty: 'MEDIA',
      terrainType: 'Sendero',
      ...ROUTE_GUIDES['Garraf: Garraf – Vallcarca – Sitges'],
      ...ROUTE_METRICS['Garraf: Garraf – Vallcarca – Sitges'],
      photos: { create: ROUTE_METRICS['Garraf: Garraf – Vallcarca – Sitges'].photos },
      createdById: marta.id,
    },
  });
  await prisma.route.create({
    data: {
      title: 'Sant Llorenç del Munt: La Mola por el Camí dels Monjos',
      description:
        'Subida clásica a La Mola, el techo del Vallès Occidental, por el Camí dels Monjos desde Matadepera hasta el monasterio románico de la cima.',
      zone: 'Sant Llorenç del Munt',
      distanceKm: 5.9,
      elevationM: 444,
      durationMin: 180,
      difficulty: 'FACIL',
      terrainType: 'Sendero',
      ...ROUTE_GUIDES['Sant Llorenç del Munt: La Mola por el Camí dels Monjos'],
      ...ROUTE_METRICS['Sant Llorenç del Munt: La Mola por el Camí dels Monjos'],
      photos: { create: ROUTE_METRICS['Sant Llorenç del Munt: La Mola por el Camí dels Monjos'].photos },
      createdById: marta.id,
    },
  });
  await prisma.route.create({
    data: {
      title: 'Collserola: Baixador de Vallvidrera – Tibidabo – Carretera de les Aigües',
      description:
        'Vuelta por Collserola desde el Baixador de Vallvidrera: subida al Tibidabo por senderos y regreso por la Carretera de les Aigües con vistas a Barcelona.',
      zone: 'Collserola',
      distanceKm: 11.2,
      elevationM: 551,
      durationMin: 310,
      difficulty: 'MEDIA',
      terrainType: 'Sendero',
      ...ROUTE_GUIDES['Collserola: Baixador de Vallvidrera – Tibidabo – Carretera de les Aigües'],
      ...ROUTE_METRICS['Collserola: Baixador de Vallvidrera – Tibidabo – Carretera de les Aigües'],
      photos: { create: ROUTE_METRICS['Collserola: Baixador de Vallvidrera – Tibidabo – Carretera de les Aigües'].photos },
      createdById: marta.id,
    },
  });
  await prisma.route.create({
    data: {
      title: 'Montserrat: Funicular de Sant Joan – Sant Jeroni – Monestir',
      description:
        'La excursión clásica de Montserrat: funicular hasta Sant Joan, cima de Sant Jeroni y bajada al monasterio por el Camí Vell.',
      zone: 'Montserrat',
      distanceKm: 8.1,
      elevationM: 261,
      durationMin: 240,
      difficulty: 'FACIL',
      terrainType: 'Sendero',
      ...ROUTE_GUIDES['Montserrat: Funicular de Sant Joan – Sant Jeroni – Monestir'],
      ...ROUTE_METRICS['Montserrat: Funicular de Sant Joan – Sant Jeroni – Monestir'],
      photos: { create: ROUTE_METRICS['Montserrat: Funicular de Sant Joan – Sant Jeroni – Monestir'].photos },
      createdById: marta.id,
    },
  });

  const date = new Date(Date.now() + 14 * 24 * 60 * 60 * 1000);
  date.setUTCHours(9, 0, 0, 0);
  const meetup = await prisma.meetup.create({
    data: {
      routeId: collserola.id,
      organizerId: marta.id,
      dateTime: date,
      meetingPoint: 'Parada FGC Tibidabo, Barcelona',
      totalSpots: 2,
      description: 'Quedada por Collserola. Ritmo tranquilo.',
      descriptionCa: 'Trobada per Collserola. Ritme tranquil.',
    },
  });

  await prisma.registration.createMany({
    data: [
      { meetupId: meetup.id, userId: jordi.id, status: 'CONFIRMADA' },
      { meetupId: meetup.id, userId: laia.id, status: 'CONFIRMADA' },
      { meetupId: meetup.id, userId: pol.id, status: 'LISTA_ESPERA' },
    ],
  });

  console.log('Seed completado:');
  console.log('- Usuarios: marta@sendera.test (ORGANIZER), admin@sendera.test (ADMIN), jordi@, laia@, pol@sendera.test (PARTICIPANT)');
  console.log('- Rutas: Collserola, Montserrat, Montseny, Garraf, Sant Llorenç del Munt (7 en total)');
  console.log(`- Quedada: Collserola, 2 plazas, ${date.toISOString()} (Jordi y Laia CONFIRMADA, Pol LISTA_ESPERA)`);
  console.log('- Contraseña de todos los usuarios de demo: la de SEED_PASSWORD (nunca se imprime).');
  console.log('- Atribución: los datos de Garraf, La Mola, Vallvidrera–Tibidabo y Funicular de Sant Joan son orientativos, tomados de rutas públicas de Wikiloc (wikiloc.com).');
}
