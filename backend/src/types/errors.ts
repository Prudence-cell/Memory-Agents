/**
 * Custom error hierarchy for the Memory Agent backend.
 *
 * Every error carries a stable {@link ErrorCode} and an HTTP `statusCode`,
 * so the global error middleware can translate them without `instanceof`
 * chains leaking into the routes.
 */

export enum ErrorCode {
  DATABASE = 'DATABASE_ERROR',
  AI_CLIENT = 'AI_CLIENT_ERROR',
  VALIDATION = 'VALIDATION_ERROR',
  NOT_FOUND = 'NOT_FOUND',
  INTERNAL = 'INTERNAL_ERROR',
}

/**
 * Base class for all domain errors. Never thrown directly — use a subclass.
 */
export class MemoryAgentError extends Error {
  public readonly code: ErrorCode;
  public readonly statusCode: number;
  public readonly cause?: unknown;

  constructor(
    message: string,
    code: ErrorCode,
    statusCode: number,
    cause?: unknown,
  ) {
    super(message);
    this.name = new.target.name;
    this.code = code;
    this.statusCode = statusCode;
    this.cause = cause;
    // Restore the prototype chain (required when targeting ES5/ES2015 classes).
    Object.setPrototypeOf(this, new.target.prototype);
  }

  /** Serialisable representation safe to send to clients. */
  toJSON(): { error: string; code: ErrorCode; message: string } {
    return { error: this.name, code: this.code, message: this.message };
  }
}

/** A database / persistence layer failure. Maps to HTTP 503. */
export class DatabaseError extends MemoryAgentError {
  constructor(message: string, cause?: unknown) {
    super(message, ErrorCode.DATABASE, 503, cause);
  }
}

/** An AI provider (Qwen) failure. Maps to HTTP 502. */
export class AIClientError extends MemoryAgentError {
  constructor(message: string, cause?: unknown) {
    super(message, ErrorCode.AI_CLIENT, 502, cause);
  }
}

/** Invalid input. Maps to HTTP 400. */
export class ValidationError extends MemoryAgentError {
  public readonly details?: unknown;

  constructor(message: string, details?: unknown) {
    super(message, ErrorCode.VALIDATION, 400, details);
    this.details = details;
  }
}

/** A requested resource does not exist. Maps to HTTP 404. */
export class NotFoundError extends MemoryAgentError {
  constructor(message: string, cause?: unknown) {
    super(message, ErrorCode.NOT_FOUND, 404, cause);
  }
}
