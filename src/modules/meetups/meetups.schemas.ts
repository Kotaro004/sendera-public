import { z } from 'zod';

export const createMeetupSchema = z.object({
  routeId: z.string().uuid('routeId debe ser un UUID válido'),
  dateTime: z.string().datetime('dateTime debe ser ISO 8601, por ejemplo 2026-12-20T09:00:00.000Z'),
  meetingPoint: z.string().min(3).max(300),
  totalSpots: z.number().int().min(1, 'Debe haber al menos 1 plaza').max(200),
  description: z.string().max(5000).optional(),
  // Descripción en catalán (v0.6.0), opcional; con fallback al español.
  descriptionCa: z.string().max(5000).optional(),
  // Horas antes de la quedada hasta las que se puede cancelar
  // una inscripción. Por defecto 24 h; 0 = hasta que empiece.
  cancelCutoffHours: z.number().int().min(0, 'El plazo no puede ser negativo').max(720).optional(),
});

export type CreateMeetupInput = z.infer<typeof createMeetupSchema>;

export const updateMeetupSchema = z
  .object({
    dateTime: z.string().datetime('dateTime debe ser ISO 8601').optional(),
    meetingPoint: z.string().min(3).max(300).optional(),
    totalSpots: z.number().int().min(1, 'Debe haber al menos 1 plaza').max(200).optional(),
    description: z.string().max(5000).nullable().optional(),
    descriptionCa: z.string().max(5000).nullable().optional(),
    cancelCutoffHours: z.number().int().min(0, 'El plazo no puede ser negativo').max(720).optional(),
  })
  .refine((data) => Object.keys(data).length > 0, 'Nada que actualizar');

export type UpdateMeetupInput = z.infer<typeof updateMeetupSchema>;
