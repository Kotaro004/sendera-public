import type { NextFunction, Request, Response } from 'express';
import { notFound } from '../../lib/errors';
import * as proposalsService from './proposals.service';

export async function createProposalHandler(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    if (!req.user) {
      throw notFound('No autenticado');
    }
    const proposal = await proposalsService.createProposal(req.params.id, req.user.id, req.body);
    res.status(201).json(proposal);
  } catch (err) {
    next(err);
  }
}

export async function listProposalsHandler(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    if (!req.user) {
      throw notFound('No autenticado');
    }
    const proposals = await proposalsService.listProposals(req.params.id, req.user);
    res.json(proposals);
  } catch (err) {
    next(err);
  }
}

export async function voteProposalHandler(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    if (!req.user) {
      throw notFound('No autenticado');
    }
    const proposal = await proposalsService.voteProposal(
      req.params.id,
      req.params.proposalId,
      req.user.id,
      req.body.vote,
    );
    res.json(proposal);
  } catch (err) {
    next(err);
  }
}

export async function cancelProposalHandler(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    if (!req.user) {
      throw notFound('No autenticado');
    }
    const proposal = await proposalsService.cancelProposal(req.params.id, req.params.proposalId, req.user);
    res.json(proposal);
  } catch (err) {
    next(err);
  }
}
