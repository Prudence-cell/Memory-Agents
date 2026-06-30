/**
 * Centralised pino logger.
 *
 * In development it uses `pino-pretty` for readable output; in production it
 * emits structured JSON. The level is read lazily from the environment so this
 * module has no hard dependency on the config singleton.
 */

import { pino, type Logger } from 'pino';

const level = process.env.LOG_LEVEL ?? 'info';
const isProduction = process.env.NODE_ENV === 'production';

export const logger: Logger = pino(
  isProduction
    ? { level }
    : {
        level,
        transport: {
          target: 'pino-pretty',
          options: { colorize: true, translateTime: 'SYS:standard' },
        },
      },
);

/** Returns a child logger tagged with a module name. */
export function childLogger(module: string): Logger {
  return logger.child({ module });
}
