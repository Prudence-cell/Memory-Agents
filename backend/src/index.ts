/**
 * Application entry point.
 *
 * Wiring order:
 *   config → Supabase → Qwen → repositories → MemoryManager
 *   → routes → mocks (dev) → error handler (last) → cron → listen
 *
 * Resilience: the server boots even with no `.env` configured. Missing secrets
 * downgrade the app to "mock mode" (mock routes + health only) with a warning,
 * rather than crashing.
 */

import cors from 'cors';
import express, { type Express } from 'express';
import { getConfig, missingSecrets } from './config/index.js';
import { initSupabaseClient } from './db/client.js';
import { createQwenClient } from './ai/index.js';
import { createMemoryManager } from './memory/factory.js';
import { createChatRouter } from './api/routes/chat.routes.js';
import { createMemoryRouter } from './api/routes/memory.routes.js';
import { createMockRouter } from './api/mocks/mock.routes.js';
import { errorMiddleware } from './api/middlewares/error.middleware.js';
import { startDecayJob } from './jobs/decay.job.js';
import { childLogger } from './utils/logger.js';
import type { AppConfig } from './types/index.js';

const log = childLogger('bootstrap');
async function bootstrap(): Promise<void> {
  // 1. Config (never throws on missing secrets — only on malformed values).
  let config: AppConfig;
  try {
    config = getConfig();
  } catch (err) {
    log.error({ err }, 'Invalid configuration — aborting.');
    throw err;
  }

  const missing = missingSecrets(config);
  const degraded = missing.length > 0;
  if (degraded) {
    log.warn(
      { missing },
      'Missing secrets — booting in MOCK/degraded mode. Real routes disabled.',
    );
  }

  const app: Express = express();
  app.use(express.json({ limit: '1mb' }));
  app.use(cors({ origin: 'http://localhost:3000' })); // ← ajoute cette ligne
  // 2. Real routes — only when fully configured.
  if (!degraded) {
    try {
      const supabase = await initSupabaseClient(
        config.supabase.url,
        config.supabase.serviceKey,
      );
      const qwen = createQwenClient(config);
      const memory = createMemoryManager(supabase, qwen, config);

      app.use('/api', createChatRouter({ memory, qwen }));
      app.use('/api', createMemoryRouter({ memory }));

      // 4. Daily decay cron.
      startDecayJob(memory.decay);
      log.info('Real memory backend mounted.');
    } catch (err) {
      log.error(
        { err },
        'Failed to initialise real backend — falling back to health/mock only.',
      );
    }
  }

  // 3. Mock routes — active outside production.
  if (config.nodeEnv !== 'production') {
    app.use('/api/mock', createMockRouter());
    // Always expose a health endpoint, even in degraded mode.
    app.get('/api/health', (_req, res) => {
      res.status(200).json({ status: 'ok', degraded });
    });
    log.info('Mock routes mounted at /api/mock.');
  }

  // 5. Error handler — mounted LAST.
  app.use(errorMiddleware);

  // 6. Listen.
  app.listen(config.port, () => {
    log.info(
      { port: config.port, env: config.nodeEnv, degraded },
      'Memory Agent backend listening.',
    );
  });
}

bootstrap().catch((err) => {
  log.error({ err }, 'Fatal bootstrap error.');
  process.exitCode = 1;
});
