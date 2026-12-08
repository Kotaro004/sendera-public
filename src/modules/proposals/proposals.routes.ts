import { Router } from 'express';
import { requireAuth } from '../../middlewares/auth';
import { validateBody } from '../../middlewares/validate';
import { createProposalSchema, voteProposalSchema } from './proposals.schemas';
import {
  cancelProposalHandler,
  createProposalHandler,
  listProposalsHandler,
  voteProposalHandler,
} from './proposals.controller';

export const proposalsRouter = Router();

// Propuestas de cambio de día/hora (v0.7.0). Se montan en /meetups,
// igual que las inscripciones y los comentarios.
proposalsRouter.post(
  '/:id/proposals',
  requireAuth,
  validateBody(createProposalSchema),
  createProposalHandler,
);
proposalsRouter.get('/:id/proposals', requireAuth, listProposalsHandler);
proposalsRouter.post(
  '/:id/proposals/:proposalId/vote',
  requireAuth,
  validateBody(voteProposalSchema),
  voteProposalHandler,
);
proposalsRouter.post('/:id/proposals/:proposalId/cancel', requireAuth, cancelProposalHandler);
