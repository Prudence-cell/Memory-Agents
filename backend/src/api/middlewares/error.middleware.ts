/**
 * Global error-handling middleware.
 *
 * Must be mounted LAST. Translates the domain error hierarchy into HTTP status
 * codes. Stack traces are never leaked in production.
 */

import type { NextFunction, Request, Response } from 'express';
import {
  AIClientError,
  DatabaseError,
  MemoryAgentError,
  NotFoundError,
  ValidationError,
} from '../../types/errors.js';
import { childLogger } from '../../utils/logger.js';

const log = childLogger('api/error');

interface ErrorBody {
  error: string;
  code: string;
  message: string;
  details?: unknown;
  stack?: string;
}

export function errorMiddleware(
  err: unknown,
  _req: Request,
  res: Response,
  // `next` must be declared for Express to recognise this as an error handler.
  _next: NextFunction,
): void {
  const isProduction = process.env.NODE_ENV === 'production';

  let statusCode = 500;
  let body: ErrorBody = {
    error: 'InternalServerError',
    code: 'INTERNAL_ERROR',
    message: 'An unexpected error occurred.',
  };

  if (err instanceof MemoryAgentError) {
    statusCode = err.statusCode;
    body = { error: err.name, code: err.code, message: err.message };
    if (err instanceof ValidationError && err.details !== undefined) {
      body.details = err.details;
    }
  } else if (err instanceof Error) {
    body.message = isProduction ? 'An unexpected error occurred.' : err.message;
  }

  // Explicit mapping guarantees the documented contract even if a subclass's
  // own statusCode were ever changed.
  if (err instanceof DatabaseError) statusCode = 503;
  else if (err instanceof AIClientError) statusCode = 502;
  else if (err instanceof ValidationError) statusCode = 400;
  else if (err instanceof NotFoundError) statusCode = 404;

  if (statusCode >= 500) {
    log.error({ err }, 'Request failed with server error.');
  } else {
    log.warn({ code: body.code, message: body.message }, 'Request rejected.');
  }

  if (!isProduction && err instanceof Error) {
    body.stack = err.stack;
  }

  res.status(statusCode).json(body);
}
