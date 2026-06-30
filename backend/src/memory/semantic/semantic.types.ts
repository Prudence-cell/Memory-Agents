/**
 * Semantic memory contracts.
 */

import type { SemanticPattern } from '../../types/index.js';
import type { ConversationTurn } from '../../ai/prompts/extraction.prompt.js';

export interface SemanticMemoryService {
  /**
   * Extracts patterns from a conversation via the AI client and persists them
   * (upsert by pattern name, reinforcing confidence). Implemented in Section 5.
   */
  extractAndSave(
    userId: string,
    conversation: ConversationTurn | ConversationTurn[],
  ): Promise<SemanticPattern[]>;
  /** Returns every stored pattern for a user. */
  getPatterns(userId: string): Promise<SemanticPattern[]>;
  /** Deletes a single pattern by id. */
  deletePattern(patternId: string): Promise<void>;
  /** Pure: formats patterns into a context block for the system prompt. */
  formatForContext(patterns: SemanticPattern[]): string;
  /** Convenience: fetch high-confidence patterns and format them. */
  getContext(userId: string): Promise<string>;
}
