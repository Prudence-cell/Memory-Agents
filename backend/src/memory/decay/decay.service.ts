/**
 * Decay service — intelligent forgetting.
 *
 * Periodically lowers the confidence of patterns that have not been reinforced
 * recently and removes those that fall below the threshold.
 *
 * Implemented (Section 7): stale patterns lose confidence (× rate) and any
 * pattern that falls below the threshold is removed.
 */

import type { PatternsRepository } from '../../db/repositories/patterns.repository.js';
import { DatabaseError, MemoryAgentError } from '../../types/errors.js';

const MS_PER_DAY = 24 * 60 * 60 * 1000;

function clamp01(n: number): number {
  return Math.max(0, Math.min(1, n));
}

/** Outcome of a decay run, for logging and monitoring. */
export interface DecayResult {
  usersProcessed: number;
  patternsDecayed: number;
  patternsRemoved: number;
  ranAt: string;
}

export interface DecayConfig {
  threshold: number;
  rate: number;
  days: number;
}

export interface DecayService {
  /** Runs decay across every user. */
  runDecay(): Promise<DecayResult>;
  /** Runs decay for a single user. */
  runDecayForUser(userId: string): Promise<DecayResult>;
}

export class MemoryDecayService implements DecayService {
  constructor(
    private readonly patterns: PatternsRepository,
    private readonly config: DecayConfig,
  ) {}

  async runDecay(): Promise<DecayResult> {
    try {
      const userIds = await this.patterns.findAllUserIds();

      let usersProcessed = 0;
      let patternsDecayed = 0;
      let patternsRemoved = 0;

      for (const userId of userIds) {
        const result = await this.runDecayForUser(userId);
        usersProcessed += 1;
        patternsDecayed += result.patternsDecayed;
        patternsRemoved += result.patternsRemoved;
      }

      return {
        usersProcessed,
        patternsDecayed,
        patternsRemoved,
        ranAt: new Date().toISOString(),
      };
    } catch (err) {
      if (err instanceof MemoryAgentError) throw err;
      throw new DatabaseError('Global decay run failed.', err);
    }
  }

  async runDecayForUser(userId: string): Promise<DecayResult> {
    try {
      const patterns = await this.patterns.findByUserId(userId);
      const cutoff = Date.now() - this.config.days * MS_PER_DAY;

      let patternsDecayed = 0;
      let patternsRemoved = 0;

      for (const pattern of patterns) {
        const isStale = new Date(pattern.last_updated).getTime() < cutoff;
        let confidence = pattern.confidence;

        if (isStale) {
          confidence = clamp01(pattern.confidence * this.config.rate);
          patternsDecayed += 1;
        }

        if (confidence < this.config.threshold) {
          // Forget it entirely once it drops below the floor.
          await this.patterns.deleteById(pattern.id);
          patternsRemoved += 1;
        } else if (isStale) {
          await this.patterns.updateConfidence(pattern.id, confidence);
        }
      }

      return {
        usersProcessed: 1,
        patternsDecayed,
        patternsRemoved,
        ranAt: new Date().toISOString(),
      };
    } catch (err) {
      if (err instanceof MemoryAgentError) throw err;
      throw new DatabaseError(`Decay run failed for user ${userId}.`, err);
    }
  }
}
