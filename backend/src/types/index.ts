/**
 * Shared domain types for the Memory Agent backend.
 *
 * This file contains interfaces and type aliases ONLY — no runtime logic.
 * Error classes live in `./errors.ts`.
 */

// ─── Pagination ───────────────────────────────────────────────────────────

export interface PaginationParams {
  limit: number;
  offset: number;
}

export interface PaginatedResult<T> {
  data: T[];
  total: number;
  limit: number;
  offset: number;
}

// ─── Chat I/O ─────────────────────────────────────────────────────────────

export interface ChatMessage {
  user_id: string;
  message: string;
  session_id?: string;
}

export interface ChatResponse {
  user_id: string;
  session_id: string;
  response: string;
}

// ─── Memory records (mirror the DB schema) ─────────────────────────────────

export interface Episode {
  id: string;
  user_id: string;
  session_id: string;
  timestamp: string;
  message: string;
  response: string;
  metadata: Record<string, unknown>;
}

export interface SemanticPattern {
  id: string;
  user_id: string;
  pattern_name: string;
  pattern_value: string;
  confidence: number;
  activation_count: number;
  last_updated: string;
  created_at: string;
  embedding: number[] | null;
}

export interface ProceduralAdaptation {
  id: string;
  user_id: string;
  behavior_rule: string;
  rule_value: string;
  activation_count: number;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

/**
 * The three formatted context strings injected into a chat system prompt.
 * Each field is a human-readable block ready to be embedded verbatim.
 */
export interface MemoryContext {
  episodic: string;
  semantic: string;
  procedural: string;
}

// ─── AI client contracts ───────────────────────────────────────────────────

export interface QwenMessage {
  role: 'system' | 'user' | 'assistant';
  content: string;
}

export interface ChatOptions {
  model?: string;
  temperature?: number;
  maxTokens?: number;
}

/**
 * A pattern as extracted by the AI from a conversation, before persistence.
 */
export interface ExtractedPattern {
  name: string;
  value: string;
  confidence: number;
}

// ─── Application configuration ──────────────────────────────────────────────

export type NodeEnv = 'development' | 'production' | 'test';

export interface AppConfig {
  port: number;
  nodeEnv: NodeEnv;
  logLevel: string;
  qwen: {
    apiKey: string;
    baseUrl: string;
    model: string;
  };
  supabase: {
    url: string;
    serviceKey: string;
  };
  memory: {
    decayThreshold: number;
    decayRate: number;
    decayDays: number;
    maxEpisodesContext: number;
    patternConfidenceMin: number;
  };
}
