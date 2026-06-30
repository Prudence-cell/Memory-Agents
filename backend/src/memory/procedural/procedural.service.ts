/**
 * Procedural memory service — turns "what we know" into "how we behave".
 *
 * `getActiveAdaptations`, `formatForContext` and `syncFromPatterns`
 * (Section 6) are implemented.
 */

import type {
  ProceduralAdaptation,
  SemanticPattern,
} from '../../types/index.js';
import type { AdaptationsRepository } from '../../db/repositories/adaptations.repository.js';
import { DatabaseError, MemoryAgentError } from '../../types/errors.js';
import {
  BehaviorRule,
  type ProceduralMemoryService,
} from './procedural.types.js';

/**
 * Maps a semantic pattern onto a behaviour rule by keyword-matching its name
 * (and value). Returns null when the pattern does not map to a known rule.
 */
function mapPatternToRule(
  pattern: SemanticPattern,
): { rule: BehaviorRule; value: string } | null {
  const haystack = `${pattern.pattern_name} ${pattern.pattern_value}`.toLowerCase();
  const value = pattern.pattern_value;

  if (/(length|concise|brief|verbos|short|detailed)/.test(haystack)) {
    return { rule: BehaviorRule.RESPONSE_LENGTH, value };
  }
  if (/(tone|formal|casual|friendly|polite|style)/.test(haystack)) {
    return { rule: BehaviorRule.RESPONSE_TONE, value };
  }
  if (/(language|english|french|français|spanish|locale)/.test(haystack)) {
    return { rule: BehaviorRule.RESPONSE_LANGUAGE, value };
  }
  if (/(format|markdown|bullet|list|code|table)/.test(haystack)) {
    return { rule: BehaviorRule.RESPONSE_FORMAT, value };
  }
  if (/(expert|beginner|technical|level|novice|advanced)/.test(haystack)) {
    return { rule: BehaviorRule.EXPERTISE_LEVEL, value };
  }
  if (/(proactiv|suggest|initiative)/.test(haystack)) {
    return { rule: BehaviorRule.PROACTIVITY, value };
  }
  return null;
}

/** Maps a behaviour rule + value into a concrete LLM instruction. */
function ruleToInstruction(rule: string, value: string): string {
  switch (rule) {
    case BehaviorRule.RESPONSE_LENGTH:
      return `Keep responses ${value}.`;
    case BehaviorRule.RESPONSE_TONE:
      return `Adopt a ${value} tone.`;
    case BehaviorRule.RESPONSE_LANGUAGE:
      return `Respond in ${value}.`;
    case BehaviorRule.RESPONSE_FORMAT:
      return `Prefer the ${value} format when appropriate.`;
    case BehaviorRule.EXPERTISE_LEVEL:
      return `Pitch explanations at a ${value} level.`;
    case BehaviorRule.PROACTIVITY:
      return `Be ${value} in offering suggestions.`;
    default:
      // Unknown rule: fall back to a generic, still-useful instruction.
      return `${rule.replace(/_/g, ' ')}: ${value}.`;
  }
}

export class ProceduralService implements ProceduralMemoryService {
  constructor(
    private readonly adaptations: AdaptationsRepository,
    private readonly patternConfidenceMin: number,
  ) {}

  async syncFromPatterns(
    userId: string,
    patterns: SemanticPattern[],
  ): Promise<ProceduralAdaptation[]> {
    try {
      // Only sufficiently-confident patterns are allowed to drive behaviour.
      // When several patterns map to the same rule, the most confident wins.
      const desired = new Map<string, { value: string; confidence: number }>();
      for (const pattern of patterns) {
        if (pattern.confidence < this.patternConfidenceMin) continue;
        const mapped = mapPatternToRule(pattern);
        if (mapped === null) continue;
        const existing = desired.get(mapped.rule);
        if (existing === undefined || pattern.confidence > existing.confidence) {
          desired.set(mapped.rule, {
            value: mapped.value,
            confidence: pattern.confidence,
          });
        }
      }

      // Upsert every desired rule as active.
      for (const [rule, { value }] of desired) {
        await this.adaptations.upsertByBehaviorRule({
          user_id: userId,
          behavior_rule: rule,
          rule_value: value,
          is_active: true,
        });
      }

      // Deactivate active rules that are no longer supported by any pattern.
      const current = await this.adaptations.findByUserId(userId);
      for (const adaptation of current) {
        if (adaptation.is_active && !desired.has(adaptation.behavior_rule)) {
          await this.adaptations.setActive(adaptation.id, false);
        }
      }

      return await this.adaptations.findActiveByUserId(userId);
    } catch (err) {
      if (err instanceof MemoryAgentError) throw err;
      throw new DatabaseError('Failed to sync procedural adaptations.', err);
    }
  }

  async getActiveAdaptations(userId: string): Promise<ProceduralAdaptation[]> {
    try {
      return await this.adaptations.findActiveByUserId(userId);
    } catch (err) {
      if (err instanceof MemoryAgentError) throw err;
      throw new DatabaseError('Failed to fetch active adaptations.', err);
    }
  }

  formatForContext(adaptations: ProceduralAdaptation[]): string {
    const active = adaptations.filter((a) => a.is_active);
    if (active.length === 0) return '';
    return active
      .map((a) => `- ${ruleToInstruction(a.behavior_rule, a.rule_value)}`)
      .join('\n');
  }

  async getContext(userId: string): Promise<string> {
    const active = await this.getActiveAdaptations(userId);
    return this.formatForContext(active);
  }
}
