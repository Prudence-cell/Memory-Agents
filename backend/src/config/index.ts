/**
 * Configuration layer — environment variables ONLY.
 *
 * Validation is performed with Zod. Secrets (API keys, Supabase URL/key) are
 * allowed to be empty so the process can still boot in a degraded / mock mode
 * (a warning is logged). Malformed *values* (e.g. a non-numeric port, an
 * out-of-range decay rate) still throw a clear {@link ValidationError}.
 */

import 'dotenv/config';
import { z } from 'zod';
import type { AppConfig } from '../types/index.js';
import { ValidationError } from '../types/errors.js';

const envSchema = z.object({
  // AI provider
  QWEN_API_KEY: z.string().default(''),
  QWEN_API_BASE_URL: z
    .string()
    .url()
    .default('https://dashscope-intl.aliyuncs.com/compatible-mode/v1'),
  QWEN_MODEL: z.string().min(1).default('qwen-plus'),

  // Supabase
  SUPABASE_URL: z.string().default(''),
  SUPABASE_SERVICE_KEY: z.string().default(''),

  // Server
  PORT: z.coerce.number().int().positive().default(3001),
  NODE_ENV: z
    .enum(['development', 'production', 'test'])
    .default('development'),
  LOG_LEVEL: z
    .enum(['fatal', 'error', 'warn', 'info', 'debug', 'trace', 'silent'])
    .default('info'),

  // Memory tuning
  MEMORY_DECAY_THRESHOLD: z.coerce.number().min(0).max(1).default(0.2),
  MEMORY_DECAY_RATE: z.coerce.number().gt(0).lt(1).default(0.9),
  MEMORY_DECAY_DAYS: z.coerce.number().int().positive().default(7),
  MEMORY_MAX_EPISODES_CONTEXT: z.coerce.number().int().positive().default(10),
  MEMORY_PATTERN_CONFIDENCE_MIN: z.coerce.number().min(0).max(1).default(0.8),
});

let cached: AppConfig | null = null;

function buildConfig(): AppConfig {
  const parsed = envSchema.safeParse(process.env);

  if (!parsed.success) {
    const issues = parsed.error.issues
      .map((i) => `  - ${i.path.join('.') || '(root)'}: ${i.message}`)
      .join('\n');
    throw new ValidationError(
      `Invalid environment configuration:\n${issues}`,
      parsed.error.flatten(),
    );
  }

  const env = parsed.data;

  const config: AppConfig = {
    port: env.PORT,
    nodeEnv: env.NODE_ENV,
    logLevel: env.LOG_LEVEL,
    qwen: {
      apiKey: env.QWEN_API_KEY,
      baseUrl: env.QWEN_API_BASE_URL,
      model: env.QWEN_MODEL,
    },
    supabase: {
      url: env.SUPABASE_URL,
      serviceKey: env.SUPABASE_SERVICE_KEY,
    },
    memory: {
      decayThreshold: env.MEMORY_DECAY_THRESHOLD,
      decayRate: env.MEMORY_DECAY_RATE,
      decayDays: env.MEMORY_DECAY_DAYS,
      maxEpisodesContext: env.MEMORY_MAX_EPISODES_CONTEXT,
      patternConfidenceMin: env.MEMORY_PATTERN_CONFIDENCE_MIN,
    },
  };

  return config;
}

/**
 * Returns the validated application config as a process-wide singleton.
 *
 * @throws {ValidationError} when an env var has a malformed value.
 */
export function getConfig(): AppConfig {
  if (cached === null) {
    cached = buildConfig();
  }
  return cached;
}

/**
 * Returns the list of critical secrets that are missing. Used by the entry
 * point to decide whether to boot in real or degraded mode.
 */
export function missingSecrets(config: AppConfig): string[] {
  const missing: string[] = [];
  if (config.qwen.apiKey.length === 0) missing.push('QWEN_API_KEY');
  if (config.supabase.url.length === 0) missing.push('SUPABASE_URL');
  if (config.supabase.serviceKey.length === 0) {
    missing.push('SUPABASE_SERVICE_KEY');
  }
  return missing;
}

/** Test helper — clears the cached singleton. */
export function resetConfigCache(): void {
  cached = null;
}
