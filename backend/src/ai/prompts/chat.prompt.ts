/**
 * Chat system-prompt builder. Pure function — no side effects.
 *
 * Injects the three memory layers (episodic / semantic / procedural) into a
 * single system prompt that conditions the agent's reply.
 */

const BASE_PROMPT = `You are a helpful AI assistant with a persistent, multi-layered memory of this user.
Use the memory below to personalise your responses. Honour the behavioural
adaptations strictly. If a piece of memory is irrelevant to the current
message, simply ignore it — never mention the memory system to the user.`;

/**
 * Composes the final system prompt from the three formatted context blocks.
 * Empty blocks are omitted so the prompt stays compact.
 */
export function buildChatSystemPrompt(
  episodicContext: string,
  semanticContext: string,
  proceduralContext: string,
): string {
  const sections: string[] = [BASE_PROMPT];

  const procedural = proceduralContext.trim();
  if (procedural.length > 0) {
    sections.push(`## Behavioural adaptations (follow these)\n${procedural}`);
  }

  const semantic = semanticContext.trim();
  if (semantic.length > 0) {
    sections.push(`## What you know about this user\n${semantic}`);
  }

  const episodic = episodicContext.trim();
  if (episodic.length > 0) {
    sections.push(`## Recent conversation history\n${episodic}`);
  }

  return sections.join('\n\n');
}
