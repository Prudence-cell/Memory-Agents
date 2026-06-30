/**
 * Semantic memory service — extracts and stores stable user patterns.
 *
 * `getPatterns`, `deletePattern`, `formatForContext` and `extractAndSave`
 * (Section 5) are implemented.
 */

import type { SemanticPattern } from '../../types/index.js';
import type { PatternsRepository } from '../../db/repositories/patterns.repository.js';
import type { QwenClient } from '../../ai/qwen.client.js';
import {
  buildExtractionPrompt,
  type ConversationTurn,
} from '../../ai/prompts/extraction.prompt.js';
import { DatabaseError, MemoryAgentError } from '../../types/errors.js';
import type { SemanticMemoryService } from './semantic.types.js';

function clamp01(n: number): number {
  return Math.max(0, Math.min(1, n));
}

/**
 * Reinforcement rule: a freshly-observed pattern starts at its observed
 * confidence; an already-known pattern is nudged toward 1, proportionally to
 * how strongly it was re-observed. This is the counterweight to time-decay.
 */
function reinforceConfidence(
  previous: number | undefined,
  observed: number,
): number {
  const obs = clamp01(observed);
  if (previous === undefined) return obs;
  return clamp01(previous + (1 - previous) * obs * 0.5);
}

export class SemanticService implements SemanticMemoryService {
  constructor(
    private readonly patterns: PatternsRepository,
    private readonly qwen: QwenClient,
    private readonly patternConfidenceMin: number,
  ) {}

  async extractAndSave(
    userId: string,
    conversation: ConversationTurn | ConversationTurn[],
  ): Promise<SemanticPattern[]> {
    try {
      const existing = await this.patterns.findByUserId(userId);
      const prompt = buildExtractionPrompt(conversation, existing);
      const extracted = await this.qwen.extractPatterns(prompt);

      const previousByName = new Map(
        existing.map((p) => [p.pattern_name, p.confidence]),
      );

      const saved: SemanticPattern[] = [];
      for (const pattern of extracted) {
        const confidence = reinforceConfidence(
          previousByName.get(pattern.name),
          pattern.confidence,
        );
        const persisted = await this.patterns.upsertByPatternName({
          user_id: userId,
          pattern_name: pattern.name,
          pattern_value: pattern.value,
          confidence,
        });
        saved.push(persisted);
      }
      return saved;
    } catch (err) {
      if (err instanceof MemoryAgentError) throw err;
      throw new DatabaseError('Failed to extract and save patterns.', err);
    }
  }

  async getPatterns(userId: string): Promise<SemanticPattern[]> {
    try {
      return await this.patterns.findByUserId(userId);
    } catch (err) {
      if (err instanceof MemoryAgentError) throw err;
      throw new DatabaseError('Failed to fetch patterns.', err);
    }
  }

  async deletePattern(patternId: string): Promise<void> {
    try {
      await this.patterns.deleteById(patternId);
    } catch (err) {
      if (err instanceof MemoryAgentError) throw err;
      throw new DatabaseError('Failed to delete pattern.', err);
    }
  }

  formatForContext(patterns: SemanticPattern[]): string {
    if (patterns.length === 0) return '';
    return patterns
      .map((p) => `- ${p.pattern_value} (confidence: ${p.confidence.toFixed(2)})`)
      .join('\n');
  }

  async getContext(userId: string): Promise<string> {
    const relevant = await this.patterns.findByUserIdAboveConfidence(
      userId,
      this.patternConfidenceMin,
    );
    return this.formatForContext(relevant);
  }
}
