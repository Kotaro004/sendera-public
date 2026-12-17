import { z } from 'zod';
import { isValidUsername, normalizeUsername } from '../../lib/username';

export const usernameSchema = z.string()
  .transform(normalizeUsername)
  .refine(isValidUsername, 'El nombre de usuario debe tener 3-20 caracteres: minúsculas, números y guion bajo');

export const registerSchema = z.object({
  name: z.string().min(2, 'El nombre debe tener al menos 2 caracteres').max(100),
  email: z.string().email('Email inválido').max(255),
  password: z.string().min(8, 'La contraseña debe tener al menos 8 caracteres').max(128),
  // El rol se puede pedir en el registro: PARTICIPANT u ORGANIZER.
  // El rol ADMIN solo lo puede asignar un ADMIN existente.
  role: z.enum(['PARTICIPANT', 'ORGANIZER']).optional(),
  // Nombre de usuario público (@usuario); si no se pide, se genera.
  username: usernameSchema.optional(),
});

export const loginSchema = z.object({
  email: z.string().email('Email inválido'),
  password: z.string().min(1, 'La contraseña es obligatoria'),
});

export const changePasswordSchema = z.object({
  currentPassword: z.string().min(1, 'La contraseña actual es obligatoria'),
  newPassword: z
    .string()
    .min(8, 'La nueva contraseña debe tener al menos 8 caracteres')
    .max(128),
});

export type RegisterInput = z.infer<typeof registerSchema>;
export type LoginInput = z.infer<typeof loginSchema>;
export type ChangePasswordInput = z.infer<typeof changePasswordSchema>;
