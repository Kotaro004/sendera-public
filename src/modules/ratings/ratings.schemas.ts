import { z } from 'zod';

export const rateRouteSchema = z.object({
  score: z.number().int('La nota debe ser un número entero').min(1, 'La nota mínima es 1').max(5, 'La nota máxima es 5'),
  comment: z.string().max(1000, 'El comentario no puede superar 1000 caracteres').optional(),
});

export type RateRouteInput = z.infer<typeof rateRouteSchema>;
