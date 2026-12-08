import { z } from 'zod';

export const changeRoleSchema = z.object({
  role: z.enum(['PARTICIPANT', 'ORGANIZER', 'ADMIN'], {
    errorMap: () => ({ message: 'role debe ser PARTICIPANT, ORGANIZER o ADMIN' }),
  }),
});

export type ChangeRoleInput = z.infer<typeof changeRoleSchema>;
