import { z } from 'zod';
import { usernameSchema } from '../auth/auth.schemas';

export const updateProfileSchema = z.object({
  name: z.string().trim().min(2, 'El nombre debe tener al menos 2 caracteres').max(100).optional(),
  username: usernameSchema.optional(),
  bio: z.string().trim().max(280, 'La bio no puede superar los 280 caracteres').nullable().optional(),
}).refine((v) => Object.keys(v).length > 0, 'Nada que actualizar');

export type UpdateProfileInput = z.infer<typeof updateProfileSchema>;
