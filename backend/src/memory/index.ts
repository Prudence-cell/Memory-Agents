/**
 * Memory module public surface — the {@link MemoryManager}.
 *
 * IMPORTANT: this module is 100% framework-agnostic. It must never import
 * Express (or any HTTP concern). It can be lifted into any project via
 * {@link createMemoryManager} in `./factory`.
 *
 * Usage:
 *   const memory = createMemoryManager(supabaseClient, qwenClient, config);
 *   await memory.saveExchange(userId, sessionId, message, response);
 *   const prompt = await memory.buildSystemPrompt(userId);
 */

import type {
  AppConfig,
  Episode,
  MemoryContext,
  PaginatedResult,
  PaginationParams,
  ProceduralAdaptation,
  SemanticPattern,
} from '../types/index.js';
import { buildChatSystemPrompt } from '../ai/prompts/chat.prompt.js';
import { childLogger } from '../utils/logger.js';
import type { EpisodicMemoryService } from './episodic/episodic.types.js';
import type { SemanticMemoryService } from './semantic/semantic.types.js';
import type { ProceduralMemoryService } from './procedural/procedural.types.js';
import type { DecayService } from './decay/decay.service.js';

export interface MemoryServices {
  episodic: EpisodicMemoryService;
  semantic: SemanticMemoryService;
  procedural: ProceduralMemoryService;
  decay: DecayService;
}

export interface MemoryManagerInterface {
  saveExchange(
    userId: string,
    sessionId: string,
    message: string,
    response: string,
  ): Promise<Episode>;
  getContextForUser(userId: string): Promise<MemoryContext>;
  buildSystemPrompt(userId: string): Promise<string>;
  getEpisodes(
    userId: string,
    pagination: PaginationParams,
  ): Promise<PaginatedResult<Episode>>;
  getPatterns(userId: string): Promise<SemanticPattern[]>;
  getAdaptations(userId: string): Promise<ProceduralAdaptation[]>;
  deletePattern(patternId: string): Promise<void>;
  readonly decay: DecayService;
}

const log = childLogger('memory/manager');

export class MemoryManager implements MemoryManagerInterface {
  public readonly decay: DecayService;
  private readonly episodic: EpisodicMemoryService;
  private readonly semantic: SemanticMemoryService;
  private readonly procedural: ProceduralMemoryService;

  constructor(
    private readonly services: MemoryServices,
    private readonly config: AppConfig,
  ) {
    this.episodic = services.episodic;
    this.semantic = services.semantic;
    this.procedural = services.procedural;
    this.decay = services.decay;
  }

  /**
   * Persists the exchange (blocking) and kicks off semantic extraction in the
   * background (non-blocking — a failure must never break the chat response).
   */
  async saveExchange(
    userId: string,
    sessionId: string,
    message: string,
    response: string,
  ): Promise<Episode> {
    const episode = await this.episodic.saveExchange({
      userId,
      sessionId,
      message,
      response,
    });

    // Fire-and-forget: extraction + procedural sync happen out of band.
    void this.extractInBackground(userId, message, response);

    return episode;
  }

  private async extractInBackground(
    userId: string,
    message: string,
    response: string,
  ): Promise<void> {
    try {
      await this.semantic.extractAndSave(userId, { message, response });

      // Sync procedural rules against the user's FULL pattern set — not just
      // what this message produced. A message that mentions no preference
      // extracts nothing, and syncing on an empty list would wrongly
      // deactivate every previously-learned behaviour.
      const allPatterns = await this.semantic.getPatterns(userId);
      await this.procedural.syncFromPatterns(userId, allPatterns);
    } catch (err) {
      // Background path: log and swallow so the request that triggered it is
      // never affected.
      log.warn(
        { err, userId },
        'Background pattern extraction failed (non-fatal).',
      );
    }
  }

  /** Gathers the three context layers in parallel. */
  async getContextForUser(userId: string): Promise<MemoryContext> {
    const [episodic, semantic, procedural] = await Promise.all([
      this.episodic.getContext(userId),
      this.semantic.getContext(userId),
      this.procedural.getContext(userId),
    ]);
    return { episodic, semantic, procedural };
  }

  /** Builds the full chat system prompt for a user. */
  async buildSystemPrompt(userId: string): Promise<string> {
    const ctx = await this.getContextForUser(userId);
    return buildChatSystemPrompt(ctx.episodic, ctx.semantic, ctx.procedural);
  }

  getEpisodes(
    userId: string,
    pagination: PaginationParams,
  ): Promise<PaginatedResult<Episode>> {
    return this.episodic.getEpisodes(userId, pagination);
  }

  getPatterns(userId: string): Promise<SemanticPattern[]> {
    return this.semantic.getPatterns(userId);
  }

  getAdaptations(userId: string): Promise<ProceduralAdaptation[]> {
    return this.procedural.getActiveAdaptations(userId);
  }

  deletePattern(patternId: string): Promise<void> {
    return this.semantic.deletePattern(patternId);
  }

  /** Exposes the effective config (read-only) for diagnostics. */
  getConfig(): AppConfig {
    return this.config;
  }
}

export type { EpisodicMemoryService } from './episodic/episodic.types.js';
export type { SemanticMemoryService } from './semantic/semantic.types.js';
export type { ProceduralMemoryService } from './procedural/procedural.types.js';
export { BehaviorRule } from './procedural/procedural.types.js';
export type { DecayService, DecayResult } from './decay/decay.service.js';
export type { SaveExchangeInput } from './episodic/episodic.types.js';
