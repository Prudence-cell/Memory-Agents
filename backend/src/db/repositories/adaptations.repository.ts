/**
 * Procedural adaptations repository — DB access ONLY. No business logic.
 */

import type { SupabaseClient } from '@supabase/supabase-js';
import type { ProceduralAdaptation } from '../../types/index.js';
import { DatabaseError } from '../../types/errors.js';

/** Payload for creating/updating an adaptation. */
export interface AdaptationUpsert {
  user_id: string;
  behavior_rule: string;
  rule_value: string;
  is_active?: boolean;
}

export interface AdaptationsRepository {
  insert(adaptation: AdaptationUpsert): Promise<ProceduralAdaptation>;
  findByUserId(userId: string): Promise<ProceduralAdaptation[]>;
  findActiveByUserId(userId: string): Promise<ProceduralAdaptation[]>;
  upsertByBehaviorRule(
    adaptation: AdaptationUpsert,
  ): Promise<ProceduralAdaptation>;
  incrementActivation(id: string): Promise<ProceduralAdaptation>;
  setActive(id: string, isActive: boolean): Promise<ProceduralAdaptation>;
  deleteByUserId(userId: string): Promise<number>;
}

const TABLE = 'procedural_adaptations';

export class SupabaseAdaptationsRepository implements AdaptationsRepository {
  constructor(private readonly client: SupabaseClient) {}

  async insert(adaptation: AdaptationUpsert): Promise<ProceduralAdaptation> {
    try {
      const { data, error } = await this.client
        .from(TABLE)
        .insert({
          user_id: adaptation.user_id,
          behavior_rule: adaptation.behavior_rule,
          rule_value: adaptation.rule_value,
          is_active: adaptation.is_active ?? true,
        })
        .select()
        .single();

      if (error) {
        throw new DatabaseError(`Failed to insert adaptation: ${error.message}`, error);
      }
      return data as ProceduralAdaptation;
    } catch (err) {
      if (err instanceof DatabaseError) throw err;
      throw new DatabaseError('Unexpected error inserting adaptation.', err);
    }
  }

  async findByUserId(userId: string): Promise<ProceduralAdaptation[]> {
    try {
      const { data, error } = await this.client
        .from(TABLE)
        .select('*')
        .eq('user_id', userId)
        .order('updated_at', { ascending: false });

      if (error) {
        throw new DatabaseError(
          `Failed to query adaptations for user ${userId}: ${error.message}`,
          error,
        );
      }
      return (data ?? []) as ProceduralAdaptation[];
    } catch (err) {
      if (err instanceof DatabaseError) throw err;
      throw new DatabaseError('Unexpected error querying adaptations.', err);
    }
  }

  async findActiveByUserId(userId: string): Promise<ProceduralAdaptation[]> {
    try {
      const { data, error } = await this.client
        .from(TABLE)
        .select('*')
        .eq('user_id', userId)
        .eq('is_active', true)
        .order('updated_at', { ascending: false });

      if (error) {
        throw new DatabaseError(
          `Failed to query active adaptations for user ${userId}: ${error.message}`,
          error,
        );
      }
      return (data ?? []) as ProceduralAdaptation[];
    } catch (err) {
      if (err instanceof DatabaseError) throw err;
      throw new DatabaseError('Unexpected error querying active adaptations.', err);
    }
  }

  async upsertByBehaviorRule(
    adaptation: AdaptationUpsert,
  ): Promise<ProceduralAdaptation> {
    try {
      const { data, error } = await this.client
        .from(TABLE)
        .upsert(
          {
            user_id: adaptation.user_id,
            behavior_rule: adaptation.behavior_rule,
            rule_value: adaptation.rule_value,
            is_active: adaptation.is_active ?? true,
            updated_at: new Date().toISOString(),
          },
          { onConflict: 'user_id,behavior_rule' },
        )
        .select()
        .single();

      if (error) {
        throw new DatabaseError(`Failed to upsert adaptation: ${error.message}`, error);
      }
      return data as ProceduralAdaptation;
    } catch (err) {
      if (err instanceof DatabaseError) throw err;
      throw new DatabaseError('Unexpected error upserting adaptation.', err);
    }
  }

  async incrementActivation(id: string): Promise<ProceduralAdaptation> {
    try {
      const { data: current, error: readError } = await this.client
        .from(TABLE)
        .select('activation_count')
        .eq('id', id)
        .single();

      if (readError) {
        throw new DatabaseError(
          `Failed to read adaptation ${id}: ${readError.message}`,
          readError,
        );
      }

      const next =
        ((current as { activation_count: number }).activation_count ?? 0) + 1;

      const { data, error } = await this.client
        .from(TABLE)
        .update({ activation_count: next, updated_at: new Date().toISOString() })
        .eq('id', id)
        .select()
        .single();

      if (error) {
        throw new DatabaseError(
          `Failed to increment activation for adaptation ${id}: ${error.message}`,
          error,
        );
      }
      return data as ProceduralAdaptation;
    } catch (err) {
      if (err instanceof DatabaseError) throw err;
      throw new DatabaseError('Unexpected error incrementing activation.', err);
    }
  }

  async setActive(id: string, isActive: boolean): Promise<ProceduralAdaptation> {
    try {
      const { data, error } = await this.client
        .from(TABLE)
        .update({ is_active: isActive, updated_at: new Date().toISOString() })
        .eq('id', id)
        .select()
        .single();

      if (error) {
        throw new DatabaseError(
          `Failed to set active=${isActive} for adaptation ${id}: ${error.message}`,
          error,
        );
      }
      return data as ProceduralAdaptation;
    } catch (err) {
      if (err instanceof DatabaseError) throw err;
      throw new DatabaseError('Unexpected error updating adaptation state.', err);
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
          `Failed to delete adaptations for user ${userId}: ${error.message}`,
          error,
        );
      }
      return (data ?? []).length;
    } catch (err) {
      if (err instanceof DatabaseError) throw err;
      throw new DatabaseError('Unexpected error deleting adaptations.', err);
    }
  }
}
