/**
 * Barrel exports for the repository layer.
 */

export type {
  EpisodesRepository,
  NewEpisode,
} from './episodes.repository.js';
export { SupabaseEpisodesRepository } from './episodes.repository.js';

export type {
  PatternsRepository,
  PatternUpsert,
} from './patterns.repository.js';
export { SupabasePatternsRepository } from './patterns.repository.js';

export type {
  AdaptationsRepository,
  AdaptationUpsert,
} from './adaptations.repository.js';
export { SupabaseAdaptationsRepository } from './adaptations.repository.js';
