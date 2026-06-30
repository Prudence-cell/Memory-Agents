/**
 * Request-validation middlewares (Zod).
 *
 * HTTP-only concern: parses/validates `req.body` and `req.query`, replacing
 * them with the typed, coerced result. On failure it forwards a
 * {@link ValidationError} to the error middleware.
 */

import type { NextFunction, Request, Response } from 'express';
import { z, type ZodTypeAny } from 'zod';
import { ValidationError } from '../../types/errors.js';

export const ChatRequestSchema = z.object({
  user_id: z.string().min(1, 'user_id is required'),
  message: z.string().min(1, 'message is required'),
  session_id: z.string().min(1).optional(),
});
export type ChatRequestBody = z.infer<typeof ChatRequestSchema>;

export const PaginationSchema = z.object({
  limit: z.coerce.number().int().min(1).max(100).default(20),
  offset: z.coerce.number().int().min(0).default(0),
});
export type PaginationQuery = z.infer<typeof PaginationSchema>;

/** Validates and replaces `req.body`. */
export function validateBody<S extends ZodTypeAny>(schema: S) {
  return (req: Request, _res: Response, next: NextFunction): void => {
    const result = schema.safeParse(req.body);
    if (!result.success) {
      next(
        new ValidationError(
          'Invalid request body.',
          result.error.flatten(),
        ),
      );
      return;
    }
    req.body = result.data;
    next();
  };
}

/** Validates `req.query` and stashes the coerced result on `res.locals`. */
export function validateQuery<S extends ZodTypeAny>(schema: S) {
  return (req: Request, res: Response, next: NextFunction): void => {
    const result = schema.safeParse(req.query);
    if (!result.success) {
      next(
        new ValidationError(
          'Invalid query parameters.',
          result.error.flatten(),
        ),
      );
      return;
    }
    // `req.query` is a read-only getter in Express 5; stash on res.locals.
    res.locals.query = result.data;
    next();
  };
}
