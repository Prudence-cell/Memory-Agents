/**
 * Scheduled decay job.
 *
 * Runs every day at 02:00. A failure is logged but never crashes the process.
 */

import cron, { type ScheduledTask } from 'node-cron';
import type { DecayService } from '../memory/index.js';
import { childLogger } from '../utils/logger.js';

const log = childLogger('jobs/decay');

/** Cron expression: 02:00 every day. */
export const DECAY_SCHEDULE = '0 2 * * *';

/**
 * Schedules the daily decay run.
 *
 * @returns the scheduled task (so callers can stop it in tests / shutdown).
 */
export function startDecayJob(decayService: DecayService): ScheduledTask {
  log.info({ schedule: DECAY_SCHEDULE }, 'Decay job scheduled.');

  const task = cron.schedule(DECAY_SCHEDULE, () => {
    void runDecaySafely(decayService);
  });

  return task;
}

async function runDecaySafely(decayService: DecayService): Promise<void> {
  try {
    log.info('Starting scheduled decay run.');
    const result = await decayService.runDecay();
    log.info({ result }, 'Decay run complete.');
  } catch (err) {
    // Never let a job error take down the app.
    log.error({ err }, 'Decay run failed (job continues on next schedule).');
  }
}
