import { z } from 'zod';

export const createCommentSchema = z.object({
  text: z
    .string()
    .trim()
    .min(1, 'El comentario no puede estar vacío')
    .max(500, 'El comentario no puede tener más de 500 caracteres'),
});

export type CreateCommentInput = z.infer<typeof createCommentSchema>;
