/**
 * Pattern-extraction prompt builder. Pure function — no side effects.
 *
 * Produces a prompt that instructs the model to return ONLY a JSON array of
 * `{ name, value, confidence }` objects describing stable user preferences.
 */

import type { SemanticPattern } from '../../types/index.js';

export interface ConversationTurn {
  message: string;
  response: string;
}

/**
 * Builds the extraction prompt.
 *
 * @param conversation  The exchange(s) to analyse. A single turn or many.
 * @param existingPatterns  Patterns already known, so the model can reinforce
 *                          or refine rather than duplicate them.
 */
export function buildExtractionPrompt(
  conversation: ConversationTurn | ConversationTurn[],
  existingPatterns: SemanticPattern[],
): string {
  const turns = Array.isArray(conversation) ? conversation : [conversation];

  const conversationText = turns
    .map((t, i) => `Exchange ${i + 1}:\nUser: ${t.message}\nAssistant: ${t.response}`)
    .join('\n\n');

  const existingText =
    existingPatterns.length > 0
      ? existingPatterns
          .map((p) => `- ${p.pattern_name}: ${p.pattern_value} (confidence ${p.confidence})`)
          .join('\n')
      : '(none yet)';

  return `You analyse a conversation and extract STABLE, reusable facts and
preferences about the user — things worth remembering for future
conversations (communication style, recurring topics, constraints, tone,
language, expertise level, etc.). Ignore one-off or ephemeral details.

Already-known patterns (reinforce or refine; do not duplicate verbatim):
${existingText}

Conversation to analyse:
${conversationText}

Return ONLY a valid JSON array — no prose, no markdown fences. Each element:
{ "name": string, "value": string, "confidence": number between 0 and 1 }

Rules:
- "name" is a short snake_case identifier (e.g. "preferred_response_length").
- "value" is a concise human-readable description.
- "confidence" reflects how strongly the conversation supports the pattern.
- Return [] if nothing stable can be extracted.

JSON:`;
}
