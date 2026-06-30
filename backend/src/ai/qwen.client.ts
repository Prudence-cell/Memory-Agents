/**
 * Qwen AI client (OpenAI-compatible).
 *
 * The Qwen DashScope endpoint speaks the OpenAI Chat Completions protocol, so
 * we use the official `openai` SDK pointed at Qwen's `baseURL`.
 *
 * `chat()` (Section 4) and `extractPatterns()` (Section 5) are implemented.
 */

import OpenAI from 'openai';
import type { ChatCompletionMessageParam } from 'openai/resources/chat/completions';
import { z } from 'zod';
import type {
  AppConfig,
  ChatOptions,
  ExtractedPattern,
  QwenMessage,
} from '../types/index.js';
import { AIClientError } from '../types/errors.js';

/** Default sampling parameters when the caller does not override them. */
const DEFAULT_TEMPERATURE = 0.7;
const DEFAULT_MAX_TOKENS = 1024;

/** Schema the model's extraction output must satisfy. */
const extractedPatternSchema = z.array(
  z.object({
    name: z.string().min(1),
    value: z.string().min(1),
    confidence: z.coerce.number().min(0).max(1),
  }),
);

/**
 * Strips markdown fences and isolates the JSON array, so we tolerate models
 * that wrap their output in ```json ... ``` or add stray prose.
 */
function isolateJsonArray(raw: string): string {
  let s = raw.trim();
  s = s.replace(/^```(?:json)?/i, '').replace(/```$/, '').trim();
  const start = s.indexOf('[');
  const end = s.lastIndexOf(']');
  if (start !== -1 && end !== -1 && end > start) {
    return s.slice(start, end + 1);
  }
  return s;
}

/** Parses + validates the raw model output into structured patterns. */
function parseExtractedPatterns(raw: string): ExtractedPattern[] {
  const candidate = isolateJsonArray(raw);

  let parsed: unknown;
  try {
    parsed = JSON.parse(candidate);
  } catch (err) {
    throw new AIClientError(
      `Qwen extraction did not return valid JSON: ${candidate.slice(0, 200)}`,
      err,
    );
  }

  const result = extractedPatternSchema.safeParse(parsed);
  if (!result.success) {
    throw new AIClientError(
      'Qwen extraction output failed schema validation.',
      result.error.flatten(),
    );
  }
  return result.data;
}

export interface QwenClient {
  /** Runs a chat completion and returns the assistant's text reply. */
  chat(messages: QwenMessage[], options?: ChatOptions): Promise<string>;
  /**
   * Runs an extraction completion and parses the model's JSON output into
   * structured patterns.
   */
  extractPatterns(prompt: string): Promise<ExtractedPattern[]>;
}

export class OpenAICompatibleQwenClient implements QwenClient {
  private readonly client: OpenAI;
  private readonly model: string;

  constructor(config: AppConfig) {
    this.client = new OpenAI({
      apiKey: config.qwen.apiKey,
      baseURL: config.qwen.baseUrl,
    });
    this.model = config.qwen.model;
  }

  async chat(messages: QwenMessage[], options?: ChatOptions): Promise<string> {
    if (messages.length === 0) {
      throw new AIClientError('Cannot run a chat completion with no messages.');
    }

    const payload: ChatCompletionMessageParam[] = messages.map((m) => ({
      role: m.role,
      content: m.content,
    }));

    try {
      const completion = await this.client.chat.completions.create({
        model: options?.model ?? this.model,
        messages: payload,
        temperature: options?.temperature ?? DEFAULT_TEMPERATURE,
        max_tokens: options?.maxTokens ?? DEFAULT_MAX_TOKENS,
      });

      const content = completion.choices[0]?.message?.content;
      if (content == null || content.trim().length === 0) {
        throw new AIClientError('Qwen returned an empty completion.');
      }
      return content;
    } catch (err) {
      if (err instanceof AIClientError) throw err;
      const reason = err instanceof Error ? err.message : 'unknown error';
      throw new AIClientError(`Qwen chat request failed: ${reason}`, err);
    }
  }

  async extractPatterns(prompt: string): Promise<ExtractedPattern[]> {
    // Low temperature for deterministic, well-formed JSON extraction.
    const raw = await this.chat([{ role: 'user', content: prompt }], {
      temperature: 0,
      maxTokens: 800,
    });
    return parseExtractedPatterns(raw);
  }
}

/** Builds the default Qwen client from config. */
export function createQwenClient(config: AppConfig): QwenClient {
  return new OpenAICompatibleQwenClient(config);
}
