/**
 * AI module entry point.
 */

export type { QwenClient } from './qwen.client.js';
export {
  OpenAICompatibleQwenClient,
  createQwenClient,
} from './qwen.client.js';

export { buildChatSystemPrompt } from './prompts/chat.prompt.js';
export {
  buildExtractionPrompt,
  type ConversationTurn,
} from './prompts/extraction.prompt.js';
