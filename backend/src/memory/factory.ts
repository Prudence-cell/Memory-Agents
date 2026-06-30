/**
 * Memory module factory.
 *
 * The single composition root for the memory layer. Pass it a Supabase client,
 * a Qwen client and the app config; it wires the repositories and services and
 * returns a ready-to-use {@link MemoryManager}.
 *
 *   import { createMemoryManager } from './memory/factory';
 *   const memory = createMemoryManager(supabaseClient, qwenClient, config);
 *
 * No Express, no global singletons — fully portable.
 */

import type { SupabaseClient } from '@supabase/supabase-js';
import type { AppConfig } from '../types/index.js';
import type { QwenClient } from '../ai/qwen.client.js';
import { createRepositories } from '../db/index.js';
import { EpisodicService } from './episodic/episodic.service.js';
import { SemanticService } from './semantic/semantic.service.js';
import { ProceduralService } from './procedural/procedural.service.js';
import { MemoryDecayService } from './decay/decay.service.js';
import { MemoryManager } from './index.js';

export function createMemoryManager(
  supabaseClient: SupabaseClient,
  qwenClient: QwenClient,
  config: AppConfig,
): MemoryManager {
  const repos = createRepositories(supabaseClient);

  const episodic = new EpisodicService(
    repos.episodes,
    config.memory.maxEpisodesContext,
  );
  const semantic = new SemanticService(
    repos.patterns,
    qwenClient,
    config.memory.patternConfidenceMin,
  );
  const procedural = new ProceduralService(
    repos.adaptations,
    config.memory.patternConfidenceMin,
  );
  const decay = new MemoryDecayService(repos.patterns, {
    threshold: config.memory.decayThreshold,
    rate: config.memory.decayRate,
    days: config.memory.decayDays,
  });

  return new MemoryManager({ episodic, semantic, procedural, decay }, config);
}
