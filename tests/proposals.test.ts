// Sendera — tests unitarios de los esquemas de propuestas de cambio
// de fecha (v0.7.0). La lógica (quién puede proponer, mayoría,
// resolución) vive en el servicio y se prueba en integración con BD.
import { describe, expect, it } from 'vitest';
import { createProposalSchema, voteProposalSchema } from '../src/modules/proposals/proposals.schemas';

describe('propuestas — validación con zod', () => {
  it('acepta una propuesta válida, con motivo y sin él', () => {
    expect(
      createProposalSchema.safeParse({
        proposedDateTime: '2026-12-20T09:00:00.000Z',
        note: '¿Os va mejor el domingo?',
      }).success,
    ).toBe(true);
    expect(
      createProposalSchema.safeParse({ proposedDateTime: '2026-12-20T09:00:00.000Z' }).success,
    ).toBe(true);
  });

  it('rechaza fecha no ISO y motivo de más de 500 caracteres', () => {
    expect(
      createProposalSchema.safeParse({ proposedDateTime: 'mañana a las 9' }).success,
    ).toBe(false);
    expect(
      createProposalSchema.safeParse({ proposedDateTime: '2026-12-20T09:00:00.000Z', note: 'x'.repeat(501) })
        .success,
    ).toBe(false);
    expect(createProposalSchema.safeParse({}).success).toBe(false);
  });

  it('el voto debe ser booleano', () => {
    expect(voteProposalSchema.safeParse({ vote: true }).success).toBe(true);
    expect(voteProposalSchema.safeParse({ vote: false }).success).toBe(true);
    expect(voteProposalSchema.safeParse({ vote: 'sí' }).success).toBe(false);
    expect(voteProposalSchema.safeParse({}).success).toBe(false);
  });
});
