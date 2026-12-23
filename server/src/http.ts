import { NextFunction, Request, Response } from 'express';
import { z } from 'zod';
import { InvalidVerificationTransitionError } from './domain/verification/verificationStateMachine.js';

/** An error whose message is safe and useful to show to the person using the app. */
export class AppError extends Error {
  constructor(public readonly status: number, public readonly code: string, message: string) {
    super(message);
  }
}

/** Lets async route handlers throw; the error lands in errorHandler. */
export const handle =
  (fn: (req: Request, res: Response) => Promise<unknown>) => (req: Request, res: Response, next: NextFunction) => {
    fn(req, res).catch(next);
  };

export function errorHandler(err: any, _req: Request, res: Response, _next: NextFunction) {
  if (err instanceof z.ZodError) {
    return res.status(400).json({
      error: { code: 'VALIDATION_ERROR', message: err.errors[0]?.message ?? 'Check the form and try again.', details: err.errors },
    });
  }
  if (err instanceof AppError) {
    return res.status(err.status).json({ error: { code: err.code, message: err.message } });
  }
  if (err instanceof InvalidVerificationTransitionError) {
    return res.status(409).json({
      error: { code: 'INVALID_TRANSITION', message: 'This case has already moved on. Refresh to see its current status.' },
    });
  }
  if (err?.type === 'entity.too.large') {
    return res.status(413).json({ error: { code: 'TOO_LARGE', message: 'Those photos are too large. Use smaller images.' } });
  }
  if (err?.type === 'entity.parse.failed') {
    return res.status(400).json({ error: { code: 'BAD_JSON', message: 'The request could not be read.' } });
  }
  console.error(err);
  res.status(500).json({ error: { code: 'SERVER_ERROR', message: 'Something broke on our side. Try again in a moment.' } });
}
