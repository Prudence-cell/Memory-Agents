/**
 * Procedural memory contracts.
 */

import type {
  ProceduralAdaptation,
  SemanticPattern,
} from '../../types/index.js';

/**
 * The closed set of behaviour rules the agent knows how to apply.
 * Each maps to a concrete instruction in `formatForContext`.
 */
export enum BehaviorRule {
  RESPONSE_LENGTH = 'response_length',
  RESPONSE_TONE = 'response_tone',
  RESPONSE_LANGUAGE = 'response_language',
  RESPONSE_FORMAT = 'response_format',
  EXPERTISE_LEVEL = 'expertise_level',
  PROACTIVITY = 'proactivity',
}

export interface ProceduralMemoryService {
  /**
   * Derives behaviour adaptations from semantic patterns and persists them.
   * Implemented in Section 6.
   */
  syncFromPatterns(
    userId: string,
    patterns: SemanticPattern[],
  ): Promise<ProceduralAdaptation[]>;
  /** Returns the active adaptations for a user. */
  getActiveAdaptations(userId: string): Promise<ProceduralAdaptation[]>;
  /** Pure: maps adaptations into LLM instructions for the system prompt. */
  formatForContext(adaptations: ProceduralAdaptation[]): string;
  /** Convenience: fetch active adaptations and format them. */
  getContext(userId: string): Promise<string>;
}
