/**
 * Database module entry point.
 *
 * Exposes a single {@link createRepositories} factory that wires a Supabase
 * client into the concrete repository implementations, plus barrel re-exports.
 */

import type { SupabaseClient } from '@supabase/supabase-js';
import {
  SupabaseEpisodesRepository,
  SupabasePatternsRepository,
  SupabaseAdaptationsRepository,
  type EpisodesRepository,
  type PatternsRepository,
  type AdaptationsRepository,
} from './repositories/index.js';

export interface Repositories {
  episodes: EpisodesRepository;
  patterns: PatternsRepository;
  adaptations: AdaptationsRepository;
}

/**
 * Builds the full set of repositories from a Supabase client.
 * Pure factory — the same client is shared across repositories.
 */
export function createRepositories(client: SupabaseClient): Repositories {
  return {
    episodes: new SupabaseEpisodesRepository(client),
    patterns: new SupabasePatternsRepository(client),
    adaptations: new SupabaseAdaptationsRepository(client),
  };
}

export * from './repositories/index.js';
export {
  createSupabaseClient,
  initSupabaseClient,
  getSupabaseClient,
  resetSupabaseClient,
} from './client.js';
