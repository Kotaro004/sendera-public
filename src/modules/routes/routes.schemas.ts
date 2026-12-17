import { z } from 'zod';
import { isValidPhotoUrl } from '../../lib/photoUrl';

// Estado del sendero (v0.8.0): si el sendero existe y se puede hacer.
export const trailStatusSchema = z.enum(['ABIERTO', 'PRECAUCION', 'CERRADO']);

export const createRouteSchema = z.object({
  title: z.string().min(3, 'El título debe tener al menos 3 caracteres').max(200),
  description: z.string().min(10, 'La descripción debe tener al menos 10 caracteres').max(5000),
  zone: z.string().min(2).max(100),
  distanceKm: z.number().positive('La distancia debe ser mayor que 0'),
  elevationM: z.number().int().min(0, 'El desnivel no puede ser negativo'),
  durationMin: z.number().int().positive('La duración debe ser mayor que 0'),
  difficulty: z.enum(['FACIL', 'MEDIA', 'DIFICIL']),
  terrainType: z.string().min(2).max(100),
  // Coordenadas del punto de inicio (Fase 5), opcionales.
  latitude: z.number().min(-90, 'La latitud debe estar entre -90 y 90').max(90, 'La latitud debe estar entre -90 y 90').optional(),
  longitude: z.number().min(-180, 'La longitud debe estar entre -180 y 180').max(180, 'La longitud debe estar entre -180 y 180').optional(),
  // Guía escrita de la ruta (Fase 5), opcional.
  guide: z.string().max(20000, 'La guía no puede superar los 20000 caracteres').optional(),
  // Contenido en catalán (v0.6.0), opcional; con fallback al español
  // si está vacío (lo aplica el frontend).
  descriptionCa: z.string().max(5000).optional(),
  guideCa: z.string().max(20000, 'La guía en catalán no puede superar los 20000 caracteres').optional(),
  // Métricas (v0.8.0): lo que se mira antes de una quedada.
  // Coche por carretera desde Barcelona (Plaça de Catalunya),
  // transporte público, gasolina estimada, comida y estado del
  // sendero. Todas opcionales; PATCH las admite porque
  // updateRouteSchema es createRouteSchema.partial().
  driveKm: z.number().positive('La distancia en coche debe ser mayor que 0').optional(),
  driveMinutes: z.number().int().positive('El tiempo en coche debe ser mayor que 0').optional(),
  transitMinutes: z.number().int().positive('El tiempo en transporte público debe ser mayor que 0').optional(),
  transitNote: z.string().max(1000).optional(),
  transitNoteCa: z.string().max(1000).optional(),
  fuelCostEur: z.number().min(0, 'La gasolina estimada no puede ser negativa').optional(),
  foodInfo: z.string().max(2000).optional(),
  foodInfoCa: z.string().max(2000).optional(),
  trailStatus: trailStatusSchema.optional(),
  trailStatusNote: z.string().max(1000).optional(),
  trailStatusNoteCa: z.string().max(1000).optional(),
});

export type CreateRouteInput = z.infer<typeof createRouteSchema>;

// Edición parcial de una ruta (Fase 5): PATCH /routes/:id.
// Todos los campos son opcionales; solo se actualizan los enviados.
export const updateRouteSchema = createRouteSchema.partial();

export type UpdateRouteInput = z.infer<typeof updateRouteSchema>;

// Foto de las vistas de una ruta (v0.8.0): POST /routes/:id/photos.
// imageUrl es una URL https de Wikimedia Commons o la ruta segura
// de un archivo subido (/uploads/<nombre-seguro>); el archivo llega
// por multipart y el controlador rellena imageUrl antes de validar.
// Validación estricta compartida en src/lib/photoUrl.ts: rechaza
// traversal (..), backslash, URL-encoding en /uploads/, rutas
// absolutas y cualquier host que no sea Wikimedia (la CSP tampoco
// cargaría otra cosa).
export const createPhotoSchema = z.object({
  imageUrl: z.string().refine(isValidPhotoUrl, 'La foto debe ser una URL https de Wikimedia Commons o una subida (/uploads/<nombre>)'),
  caption: z.string().max(500).optional(),
  captionCa: z.string().max(500).optional(),
});

export type CreatePhotoInput = z.infer<typeof createPhotoSchema>;
