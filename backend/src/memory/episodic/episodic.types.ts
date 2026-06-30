/**
 * Episodic memory contracts.
 */

import type {
  Episode,
  PaginatedResult,
  PaginationParams,
} from '../../types/index.js';

export interface SaveExchangeInput {
  userId: string;
  sessionId: string;
  message: string;
  response: string;
  metadata?: Record<string, unknown>;
}

export interface EpisodicMemoryService {
  /** Persists a single raw message/response exchange. */
  saveExchange(input: SaveExchangeInput): Promise<Episode>;
  /** Returns the most recent N episodes (chronological order). */
  getRecentEpisodes(userId: string, limit?: number): Promise<Episode[]>;
  /** Paginated history for a user. */
  getEpisodes(
    userId: string,
    pagination: PaginationParams,
  ): Promise<PaginatedResult<Episode>>;
  /** Pure: formats episodes into a context block for the system prompt. */
  formatForContext(episodes: Episode[]): string;
  /** Convenience: fetch recent episodes and format them in one call. */
  getContext(userId: string): Promise<string>;
}
