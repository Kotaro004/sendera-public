import { z } from 'zod';

export const createProposalSchema = z.object({
  proposedDateTime: z.string().datetime('proposedDateTime debe ser ISO 8601, por ejemplo 2026-12-20T09:00:00.000Z'),
  note: z.string().max(500, 'El motivo no puede superar los 500 caracteres').optional(),
});

export type CreateProposalInput = z.infer<typeof createProposalSchema>;

export const voteProposalSchema = z.object({
  vote: z.boolean(),
});

export type VoteProposalInput = z.infer<typeof voteProposalSchema>;
