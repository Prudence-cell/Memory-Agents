/**
 * Episodes repository — DB access ONLY. No business logic.
 */

import type { SupabaseClient } from '@supabase/supabase-js';
import type {
  Episode,
  PaginatedResult,
  PaginationParams,
} from '../../types/index.js';
import { DatabaseError } from '../../types/errors.js';

/** Payload for inserting a new episode (DB defaults fill the rest). */
export interface NewEpisode {
  user_id: string;
  session_id: string;
  message: string;
  response: string;
  metadata?: Record<string, unknown>;
}

export interface EpisodesRepository {
  insert(episode: NewEpisode): Promise<Episode>;
  findByUserId(
    userId: string,
    pagination: PaginationParams,
  ): Promise<PaginatedResult<Episode>>;
  findBySessionId(sessionId: string): Promise<Episode[]>;
  findRecentByUserId(userId: string, limit: number): Promise<Episode[]>;
  deleteByUserId(userId: string): Promise<number>;
}

const TABLE = 'episodes';

export class SupabaseEpisodesRepository implements EpisodesRepository {
  constructor(private readonly client: SupabaseClient) {}

  async insert(episode: NewEpisode): Promise<Episode> {
    try {
      const { data, error } = await this.client
        .from(TABLE)
        .insert({
          user_id: episode.user_id,
          session_id: episode.session_id,
          message: episode.message,
          response: episode.response,
          metadata: episode.metadata ?? {},
        })
        .select()
        .single();

      if (error) {
        throw new DatabaseError(`Failed to insert episode: ${error.message}`, error);
      }
      return data as Episode;
    } catch (err) {
      if (err instanceof DatabaseError) throw err;
      throw new DatabaseError('Unexpected error inserting episode.', err);
    }
  }

  async findByUserId(
    userId: string,
    pagination: PaginationParams,
  ): Promise<PaginatedResult<Episode>> {
    try {
      const { limit, offset } = pagination;
      const { data, error, count } = await this.client
        .from(TABLE)
        .select('*', { count: 'exact' })
        .eq('user_id', userId)
        .order('timestamp', { ascending: false })
        .range(offset, offset + limit - 1);

      if (error) {
        throw new DatabaseError(
          `Failed to query episodes for user ${userId}: ${error.message}`,
          error,
        );
      }

      return {
        data: (data ?? []) as Episode[],
        total: count ?? 0,
        limit,
        offset,
      };
    } catch (err) {
      if (err instanceof DatabaseError) throw err;
      throw new DatabaseError('Unexpected error querying episodes.', err);
    }
  }

  async findBySessionId(sessionId: string): Promise<Episode[]> {
    try {
      const { data, error } = await this.client
        .from(TABLE)
        .select('*')
        .eq('session_id', sessionId)
        .order('timestamp', { ascending: true });

      if (error) {
        throw new DatabaseError(
          `Failed to query episodes for session ${sessionId}: ${error.message}`,
          error,
        );
      }
      return (data ?? []) as Episode[];
    } catch (err) {
      if (err instanceof DatabaseError) throw err;
      throw new DatabaseError('Unexpected error querying session episodes.', err);
    }
  }

  async findRecentByUserId(userId: string, limit: number): Promise<Episode[]> {
    try {
      const { data, error } = await this.client
        .from(TABLE)
        .select('*')
        .eq('user_id', userId)
        .order('timestamp', { ascending: false })
        .limit(limit);

      if (error) {
        throw new DatabaseError(
          `Failed to query recent episodes for user ${userId}: ${error.message}`,
          error,
        );
      }
      // Return chronological order (oldest first) for natural prompt reading.
      return ((data ?? []) as Episode[]).reverse();
    } catch (err) {
      if (err instanceof DatabaseError) throw err;
      throw new DatabaseError('Unexpected error querying recent episodes.', err);
    }
  }

  async deleteByUserId(userId: string): Promise<number> {
    try {
      const { data, error } = await this.client
        .from(TABLE)
        .delete()
        .eq('user_id', userId)
        .select('id');

      if (error) {
        throw new DatabaseError(
          `Failed to delete episodes for user ${userId}: ${error.message}`,
          error,
        );
      }
      return (data ?? []).length;
    } catch (err) {
      if (err instanceof DatabaseError) throw err;
      throw new DatabaseError('Unexpected error deleting episodes.', err);
    }
  }
}
