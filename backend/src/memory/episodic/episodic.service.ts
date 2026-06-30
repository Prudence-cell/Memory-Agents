/**
 * Episodic memory service — stores and retrieves raw exchanges.
 *
 * Fully implemented (the logic is simple): it delegates persistence to the
 * injected repository and owns the pure formatting used for prompt injection.
 */

import type {
  Episode,
  PaginatedResult,
  PaginationParams,
} from '../../types/index.js';
import type { EpisodesRepository } from '../../db/repositories/episodes.repository.js';
import { DatabaseError, MemoryAgentError } from '../../types/errors.js';
import {
  type EpisodicMemoryService,
  type SaveExchangeInput,
} from './episodic.types.js';

export class EpisodicService implements EpisodicMemoryService {
  constructor(
    private readonly episodes: EpisodesRepository,
    private readonly maxEpisodesContext: number,
  ) {}

  async saveExchange(input: SaveExchangeInput): Promise<Episode> {
    try {
      return await this.episodes.insert({
        user_id: input.userId,
        session_id: input.sessionId,
        message: input.message,
        response: input.response,
        metadata: input.metadata ?? {},
      });
    } catch (err) {
      if (err instanceof MemoryAgentError) throw err;
      throw new DatabaseError('Failed to save exchange.', err);
    }
  }

  async getRecentEpisodes(userId: string, limit?: number): Promise<Episode[]> {
    const effectiveLimit = limit ?? this.maxEpisodesContext;
    return this.episodes.findRecentByUserId(userId, effectiveLimit);
  }

  async getEpisodes(
    userId: string,
    pagination: PaginationParams,
  ): Promise<PaginatedResult<Episode>> {
    return this.episodes.findByUserId(userId, pagination);
  }

  formatForContext(episodes: Episode[]): string {
    if (episodes.length === 0) return '';
    return episodes
      .map((e) => `User: ${e.message}\nAssistant: ${e.response}`)
      .join('\n---\n');
  }

  async getContext(userId: string): Promise<string> {
    const recent = await this.getRecentEpisodes(userId);
    return this.formatForContext(recent);
  }
}
