import { z } from 'zod';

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
});

export type CreateRouteInput = z.infer<typeof createRouteSchema>;

// Edición parcial de una ruta (Fase 5): PATCH /routes/:id.
// Todos los campos son opcionales; solo se actualizan los enviados.
export const updateRouteSchema = createRouteSchema.partial();

export type UpdateRouteInput = z.infer<typeof updateRouteSchema>;
