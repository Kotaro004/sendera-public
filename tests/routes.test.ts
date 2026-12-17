import { describe, expect, it, vi, beforeEach } from 'vitest';
import { createPhotoSchema, createRouteSchema, updateRouteSchema } from '../src/modules/routes/routes.schemas';

// Mock del cliente Prisma: el servicio de rutas solo usa prisma.route.
// Así el test de creación de ruta no necesita PostgreSQL.
vi.mock('../src/lib/prisma', () => ({
  prisma: {
    route: {
      create: vi.fn(),
      findMany: vi.fn(),
      findUnique: vi.fn(),
      update: vi.fn(),
    },
    routePhoto: {
      count: vi.fn(),
      create: vi.fn(),
      delete: vi.fn(),
      findFirst: vi.fn(),
    },
  },
}));

import { prisma } from '../src/lib/prisma';
import { addRoutePhoto, createRoute, deleteRoutePhoto, updateRoute } from '../src/modules/routes/routes.service';

const validRoute = {
  title: 'Collserola: Tibidabo - Vallvidrera',
  description: 'Ruta circular por Collserola con vistas a Barcelona.',
  zone: 'Collserola',
  distanceKm: 12.5,
  elevationM: 350,
  durationMin: 240,
  difficulty: 'MEDIA' as const,
  terrainType: 'Sendero',
};

describe('routes — validación con zod', () => {
  it('acepta una ruta válida', () => {
    expect(createRouteSchema.safeParse(validRoute).success).toBe(true);
  });

  it('rechaza una dificultad no permitida', () => {
    const result = createRouteSchema.safeParse({ ...validRoute, difficulty: 'EXTREMA' });
    expect(result.success).toBe(false);
  });

  it('rechaza una distancia negativa', () => {
    const result = createRouteSchema.safeParse({ ...validRoute, distanceKm: -1 });
    expect(result.success).toBe(false);
  });

  it('acepta coordenadas y guía opcionales', () => {
    const result = createRouteSchema.safeParse({
      ...validRoute,
      latitude: 41.42152,
      longitude: 2.11907,
      guide: 'Cómo llegar: en autobús hasta la Plaça del Tibidabo.',
    });
    expect(result.success).toBe(true);
  });

  it('rechaza una latitud mayor que 90', () => {
    expect(createRouteSchema.safeParse({ ...validRoute, latitude: 91 }).success).toBe(false);
  });

  it('rechaza una latitud menor que -90', () => {
    expect(createRouteSchema.safeParse({ ...validRoute, latitude: -91 }).success).toBe(false);
  });

  it('rechaza una longitud mayor que 180', () => {
    expect(createRouteSchema.safeParse({ ...validRoute, longitude: 181 }).success).toBe(false);
  });

  it('rechaza una longitud menor que -180', () => {
    expect(createRouteSchema.safeParse({ ...validRoute, longitude: -181 }).success).toBe(false);
  });

  it('rechaza una guía demasiado larga', () => {
    expect(createRouteSchema.safeParse({ ...validRoute, guide: 'x'.repeat(20001) }).success).toBe(false);
  });

  it('acepta descripción y guía en catalán (v0.6.0)', () => {
    const result = createRouteSchema.safeParse({
      ...validRoute,
      descriptionCa: 'Ruta circular per Collserola amb vistes a Barcelona.',
      guideCa: 'Com arribar-hi: amb autobús fins a la Plaça del Tibidabo.',
    });
    expect(result.success).toBe(true);
  });

  it('rechaza una guía en catalán demasiado larga', () => {
    expect(createRouteSchema.safeParse({ ...validRoute, guideCa: 'x'.repeat(20001) }).success).toBe(false);
  });

  it('rechaza una descripción en catalán demasiado larga', () => {
    expect(createRouteSchema.safeParse({ ...validRoute, descriptionCa: 'x'.repeat(5001) }).success).toBe(false);
  });

  // Métricas (v0.8.0): todas opcionales, con sus reglas.
  it('acepta una ruta con todas las métricas', () => {
    const result = createRouteSchema.safeParse({
      ...validRoute,
      driveKm: 29.4,
      driveMinutes: 31,
      transitMinutes: 35,
      transitNote: 'R2 Sud hasta Garraf, 35 min desde Sants.',
      transitNoteCa: 'R2 Sud fins a Garraf, 35 min des de Sants.',
      fuelCostEur: 6,
      foodInfo: 'En Garraf hay restaurantes junto al puerto.',
      foodInfoCa: 'A Garraf hi ha restaurants al costat del port.',
      trailStatus: 'ABIERTO',
      trailStatusNote: 'En invierno puede haber hielo.',
      trailStatusNoteCa: "A l'hivern hi pot haver gel.",
    });
    expect(result.success).toBe(true);
  });

  it('acepta una ruta sin métricas (son opcionales)', () => {
    expect(createRouteSchema.safeParse(validRoute).success).toBe(true);
  });

  it('rechaza una distancia en coche negativa o cero', () => {
    expect(createRouteSchema.safeParse({ ...validRoute, driveKm: 0 }).success).toBe(false);
    expect(createRouteSchema.safeParse({ ...validRoute, driveKm: -5 }).success).toBe(false);
  });

  it('rechaza un tiempo en tren negativo o cero', () => {
    expect(createRouteSchema.safeParse({ ...validRoute, transitMinutes: 0 }).success).toBe(false);
    expect(createRouteSchema.safeParse({ ...validRoute, transitMinutes: -10 }).success).toBe(false);
  });

  it('rechaza una gasolina estimada negativa', () => {
    expect(createRouteSchema.safeParse({ ...validRoute, fuelCostEur: -1 }).success).toBe(false);
  });

  it('rechaza un estado del sendero no permitido', () => {
    expect(createRouteSchema.safeParse({ ...validRoute, trailStatus: 'DESCONOCIDO' }).success).toBe(false);
  });

  it('rechaza una nota de transporte demasiado larga', () => {
    expect(createRouteSchema.safeParse({ ...validRoute, transitNote: 'x'.repeat(1001) }).success).toBe(false);
  });

  it('acepta editar solo las métricas (PATCH parcial)', () => {
    const result = updateRouteSchema.safeParse({ driveKm: 14.8, driveMinutes: 22, trailStatus: 'PRECAUCION' });
    expect(result.success).toBe(true);
  });
});

describe('routes — fotos de las vistas (v0.8.0)', () => {
  it('acepta una URL externa https con pie', () => {
    expect(
      createPhotoSchema.safeParse({
        imageUrl: 'https://upload.wikimedia.org/wikipedia/commons/f/f6/Vallcarca3.JPG',
        caption: 'Vallcarca. Foto: Wikimedia Commons (Xufanc), CC BY-SA 3.0',
      }).success,
    ).toBe(true);
  });

  it('acepta una subida (/uploads/...)', () => {
    expect(
      createPhotoSchema.safeParse({ imageUrl: '/uploads/123-abc.jpg' }).success,
    ).toBe(true);
  });

  it('rechaza una URL http (no https)', () => {
    expect(
      createPhotoSchema.safeParse({ imageUrl: 'http://example.com/foto.jpg' }).success,
    ).toBe(false);
  });

  it('rechaza un pie demasiado largo', () => {
    expect(
      createPhotoSchema.safeParse({ imageUrl: 'https://upload.wikimedia.org/x.jpg', caption: 'x'.repeat(501) }).success,
    ).toBe(false);
  });

  it('el creador añade una foto por URL externa', async () => {
    const route = { id: 'route-1', createdById: 'org-1' };
    (prisma.route.findUnique as ReturnType<typeof vi.fn>).mockResolvedValue(route);
    (prisma.routePhoto.count as ReturnType<typeof vi.fn>).mockResolvedValue(2);
    (prisma.routePhoto.create as ReturnType<typeof vi.fn>).mockResolvedValue({ id: 'photo-1', routeId: 'route-1' });
    const photo = await addRoutePhoto('route-1', { imageUrl: 'https://upload.wikimedia.org/wikipedia/commons/f/f6/Vallcarca3.JPG' }, { id: 'org-1', role: 'ORGANIZER' });
    expect(photo.id).toBe('photo-1');
    expect(prisma.routePhoto.create).toHaveBeenCalledWith({
      data: { routeId: 'route-1', imageUrl: 'https://upload.wikimedia.org/wikipedia/commons/f/f6/Vallcarca3.JPG' },
    });
  });

  it('otro organizador no puede añadir fotos (403)', async () => {
    const route = { id: 'route-1', createdById: 'org-1' };
    (prisma.route.findUnique as ReturnType<typeof vi.fn>).mockResolvedValue(route);
    await expect(
      addRoutePhoto('route-1', { imageUrl: 'https://upload.wikimedia.org/x.jpg' }, { id: 'org-2', role: 'ORGANIZER' }),
    ).rejects.toMatchObject({ status: 403 });
  });

  it('con 5 fotos ya no se puede añadir otra (400)', async () => {
    const route = { id: 'route-1', createdById: 'org-1' };
    (prisma.route.findUnique as ReturnType<typeof vi.fn>).mockResolvedValue(route);
    (prisma.routePhoto.count as ReturnType<typeof vi.fn>).mockResolvedValue(5);
    await expect(
      addRoutePhoto('route-1', { imageUrl: 'https://upload.wikimedia.org/x.jpg' }, { id: 'org-1', role: 'ORGANIZER' }),
    ).rejects.toMatchObject({ status: 400 });
  });

  it('el creador borra una foto', async () => {
    const route = { id: 'route-1', createdById: 'org-1' };
    (prisma.route.findUnique as ReturnType<typeof vi.fn>).mockResolvedValue(route);
    (prisma.routePhoto.findFirst as ReturnType<typeof vi.fn>).mockResolvedValue({ id: 'photo-1', imageUrl: 'https://upload.wikimedia.org/x.jpg' });
    (prisma.routePhoto.delete as ReturnType<typeof vi.fn>).mockResolvedValue({ id: 'photo-1' });
    await deleteRoutePhoto('route-1', 'photo-1', { id: 'org-1', role: 'ORGANIZER' });
    expect(prisma.routePhoto.delete).toHaveBeenCalledWith({ where: { id: 'photo-1' } });
  });

  it('borrar una foto inexistente da 404', async () => {
    const route = { id: 'route-1', createdById: 'org-1' };
    (prisma.route.findUnique as ReturnType<typeof vi.fn>).mockResolvedValue(route);
    (prisma.routePhoto.findFirst as ReturnType<typeof vi.fn>).mockResolvedValue(null);
    await expect(
      deleteRoutePhoto('route-1', 'photo-9', { id: 'org-1', role: 'ORGANIZER' }),
    ).rejects.toMatchObject({ status: 404 });
  });
});

describe('routes — validación de la edición parcial (PATCH)', () => {
  it('acepta un objeto vacío (no cambia nada)', () => {
    expect(updateRouteSchema.safeParse({}).success).toBe(true);
  });

  it('acepta solo las coordenadas', () => {
    expect(updateRouteSchema.safeParse({ latitude: 41.42, longitude: 2.11 }).success).toBe(true);
  });

  it('acepta solo la guía', () => {
    expect(updateRouteSchema.safeParse({ guide: 'Guía nueva.' }).success).toBe(true);
  });

  it('acepta solo la guía en catalán', () => {
    expect(updateRouteSchema.safeParse({ guideCa: 'Guia nova.' }).success).toBe(true);
  });

  it('acepta solo la descripción en catalán', () => {
    expect(updateRouteSchema.safeParse({ descriptionCa: 'Descripció nova.' }).success).toBe(true);
  });

  it('rechaza una latitud fuera de rango al editar', () => {
    expect(updateRouteSchema.safeParse({ latitude: 100 }).success).toBe(false);
  });

  it('rechaza un título demasiado corto al editar', () => {
    expect(updateRouteSchema.safeParse({ title: 'AB' }).success).toBe(false);
  });
});

describe('routes — creación (servicio, con Prisma mockeado)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('crea una ruta con el organizador que la crea', async () => {
    const created = { id: 'route-1', ...validRoute, createdById: 'user-1' };
    (prisma.route.create as unknown as ReturnType<typeof vi.fn>).mockResolvedValue(created);

    const result = await createRoute(validRoute, 'user-1');

    expect(prisma.route.create).toHaveBeenCalledWith({
      data: { ...validRoute, createdById: 'user-1' },
      include: { createdBy: { select: { id: true, name: true, username: true, avatarUrl: true, role: true } } },
    });
    expect(result.id).toBe('route-1');
  });
});

describe('routes — edición (servicio, con Prisma mockeado)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  const creator = { id: 'user-1', role: 'ORGANIZER' };
  const other = { id: 'user-2', role: 'ORGANIZER' };
  const admin = { id: 'user-3', role: 'ADMIN' };

  it('el creador edita coordenadas y guía', async () => {
    const existing = { id: 'route-1', ...validRoute, createdById: 'user-1' };
    (prisma.route.findUnique as unknown as ReturnType<typeof vi.fn>).mockResolvedValue(existing);
    const updated = { ...existing, latitude: 41.42152, longitude: 2.11907, guide: 'Guía nueva.' };
    (prisma.route.update as unknown as ReturnType<typeof vi.fn>).mockResolvedValue(updated);

    const result = await updateRoute('route-1', { latitude: 41.42152, longitude: 2.11907, guide: 'Guía nueva.' }, creator);

    expect(prisma.route.update).toHaveBeenCalledWith({
      where: { id: 'route-1' },
      data: { latitude: 41.42152, longitude: 2.11907, guide: 'Guía nueva.' },
      include: { createdBy: { select: { id: true, name: true, username: true, avatarUrl: true, role: true } } },
    });
    expect(result.latitude).toBe(41.42152);
    expect(result.guide).toBe('Guía nueva.');
  });

  it('un ADMIN puede editar una ruta ajena', async () => {
    const existing = { id: 'route-1', ...validRoute, createdById: 'user-1' };
    (prisma.route.findUnique as unknown as ReturnType<typeof vi.fn>).mockResolvedValue(existing);
    (prisma.route.update as unknown as ReturnType<typeof vi.fn>).mockResolvedValue({ ...existing, title: 'Nuevo título' });

    const result = await updateRoute('route-1', { title: 'Nuevo título' }, admin);
    expect(result.title).toBe('Nuevo título');
  });

  it('otro organizador no puede editar la ruta (403)', async () => {
    const existing = { id: 'route-1', ...validRoute, createdById: 'user-1' };
    (prisma.route.findUnique as unknown as ReturnType<typeof vi.fn>).mockResolvedValue(existing);

    await expect(updateRoute('route-1', { title: 'Nuevo título' }, other)).rejects.toMatchObject({ status: 403 });
    expect(prisma.route.update).not.toHaveBeenCalled();
  });

  it('editar una ruta inexistente da 404', async () => {
    (prisma.route.findUnique as unknown as ReturnType<typeof vi.fn>).mockResolvedValue(null);

    await expect(updateRoute('no-existe', { title: 'Nuevo título' }, creator)).rejects.toMatchObject({ status: 404 });
    expect(prisma.route.update).not.toHaveBeenCalled();
  });
});
