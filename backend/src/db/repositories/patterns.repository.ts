/**
 * Semantic patterns repository — DB access ONLY. No business logic.
 */

import type { SupabaseClient } from '@supabase/supabase-js';
import type { SemanticPattern } from '../../types/index.js';
import { DatabaseError } from '../../types/errors.js';

/** Payload for creating/updating a pattern. */
export interface PatternUpsert {
  user_id: string;
  pattern_name: string;
  pattern_value: string;
  confidence: number;
  embedding?: number[] | null;
}

export interface PatternsRepository {
  insert(pattern: PatternUpsert): Promise<SemanticPattern>;
  findByUserId(userId: string): Promise<SemanticPattern[]>;
  findByUserIdAboveConfidence(
    userId: string,
    minConfidence: number,
  ): Promise<SemanticPattern[]>;
  updateConfidence(id: string, confidence: number): Promise<SemanticPattern>;
  incrementActivation(id: string): Promise<SemanticPattern>;
  deleteById(id: string): Promise<void>;
  deleteBelowConfidence(threshold: number): Promise<number>;
  upsertByPatternName(pattern: PatternUpsert): Promise<SemanticPattern>;
  findAllUserIds(): Promise<string[]>;
}

const TABLE = 'semantic_patterns';

export class SupabasePatternsRepository implements PatternsRepository {
  constructor(private readonly client: SupabaseClient) {}

  async insert(pattern: PatternUpsert): Promise<SemanticPattern> {
    try {
      const { data, error } = await this.client
        .from(TABLE)
        .insert({
          user_id: pattern.user_id,
          pattern_name: pattern.pattern_name,
          pattern_value: pattern.pattern_value,
          confidence: pattern.confidence,
          embedding: pattern.embedding ?? null,
        })
        .select()
        .single();

      if (error) {
        throw new DatabaseError(`Failed to insert pattern: ${error.message}`, error);
      }
      return data as SemanticPattern;
    } catch (err) {
      if (err instanceof DatabaseError) throw err;
      throw new DatabaseError('Unexpected error inserting pattern.', err);
    }
  }

  async findByUserId(userId: string): Promise<SemanticPattern[]> {
    try {
      const { data, error } = await this.client
        .from(TABLE)
        .select('*')
        .eq('user_id', userId)
        .order('confidence', { ascending: false });

      if (error) {
        throw new DatabaseError(
          `Failed to query patterns for user ${userId}: ${error.message}`,
          error,
        );
      }
      return (data ?? []) as SemanticPattern[];
    } catch (err) {
      if (err instanceof DatabaseError) throw err;
      throw new DatabaseError('Unexpected error querying patterns.', err);
    }
  }

  async findByUserIdAboveConfidence(
    userId: string,
    minConfidence: number,
  ): Promise<SemanticPattern[]> {
    try {
      const { data, error } = await this.client
        .from(TABLE)
        .select('*')
        .eq('user_id', userId)
        .gte('confidence', minConfidence)
        .order('confidence', { ascending: false });

      if (error) {
        throw new DatabaseError(
          `Failed to query high-confidence patterns for user ${userId}: ${error.message}`,
          error,
        );
      }
      return (data ?? []) as SemanticPattern[];
    } catch (err) {
      if (err instanceof DatabaseError) throw err;
      throw new DatabaseError('Unexpected error querying patterns.', err);
    }
  }

  async updateConfidence(
    id: string,
    confidence: number,
  ): Promise<SemanticPattern> {
    try {
      const { data, error } = await this.client
        .from(TABLE)
        .update({ confidence, last_updated: new Date().toISOString() })
        .eq('id', id)
        .select()
        .single();

      if (error) {
        throw new DatabaseError(
          `Failed to update confidence for pattern ${id}: ${error.message}`,
          error,
        );
      }
      return data as SemanticPattern;
    } catch (err) {
      if (err instanceof DatabaseError) throw err;
      throw new DatabaseError('Unexpected error updating confidence.', err);
    }
  }

  async incrementActivation(id: string): Promise<SemanticPattern> {
    try {
      // Read-modify-write: fetch current count, then write the increment.
      const { data: current, error: readError } = await this.client
        .from(TABLE)
        .select('activation_count')
        .eq('id', id)
        .single();

      if (readError) {
        throw new DatabaseError(
          `Failed to read pattern ${id}: ${readError.message}`,
          readError,
        );
      }

      const next = ((current as { activation_count: number }).activation_count ?? 0) + 1;

      const { data, error } = await this.client
        .from(TABLE)
        .update({ activation_count: next, last_updated: new Date().toISOString() })
        .eq('id', id)
        .select()
        .single();

      if (error) {
        throw new DatabaseError(
          `Failed to increment activation for pattern ${id}: ${error.message}`,
          error,
        );
      }
      return data as SemanticPattern;
    } catch (err) {
      if (err instanceof DatabaseError) throw err;
      throw new DatabaseError('Unexpected error incrementing activation.', err);
    }
  }

  async deleteById(id: string): Promise<void> {
    try {
      const { error } = await this.client.from(TABLE).delete().eq('id', id);
      if (error) {
        throw new DatabaseError(
          `Failed to delete pattern ${id}: ${error.message}`,
          error,
        );
      }
    } catch (err) {
      if (err instanceof DatabaseError) throw err;
      throw new DatabaseError('Unexpected error deleting pattern.', err);
    }
  }

  async deleteBelowConfidence(threshold: number): Promise<number> {
    try {
      const { data, error } = await this.client
        .from(TABLE)
        .delete()
        .lt('confidence', threshold)
        .select('id');

      if (error) {
        throw new DatabaseError(
          `Failed to delete low-confidence patterns: ${error.message}`,
          error,
        );
      }
      return (data ?? []).length;
    } catch (err) {
      if (err instanceof DatabaseError) throw err;
      throw new DatabaseError('Unexpected error deleting low-confidence patterns.', err);
    }
  }

  async upsertByPatternName(pattern: PatternUpsert): Promise<SemanticPattern> {
    try {
      const { data, error } = await this.client
        .from(TABLE)
        .upsert(
          {
            user_id: pattern.user_id,
            pattern_name: pattern.pattern_name,
            pattern_value: pattern.pattern_value,
            confidence: pattern.confidence,
            embedding: pattern.embedding ?? null,
            last_updated: new Date().toISOString(),
          },
          { onConflict: 'user_id,pattern_name' },
        )
        .select()
        .single();

      if (error) {
        throw new DatabaseError(`Failed to upsert pattern: ${error.message}`, error);
      }
      return data as SemanticPattern;
    } catch (err) {
      if (err instanceof DatabaseError) throw err;
      throw new DatabaseError('Unexpected error upserting pattern.', err);
    }
  }

  async findAllUserIds(): Promise<string[]> {
    try {
      const { data, error } = await this.client.from(TABLE).select('user_id');
      if (error) {
        throw new DatabaseError(
          `Failed to list pattern user ids: ${error.message}`,
          error,
        );
      }
      const ids = ((data ?? []) as Array<{ user_id: string }>).map((r) => r.user_id);
      return [...new Set(ids)];
    } catch (err) {
      if (err instanceof DatabaseError) throw err;
      throw new DatabaseError('Unexpected error listing user ids.', err);
    }
  }
}
