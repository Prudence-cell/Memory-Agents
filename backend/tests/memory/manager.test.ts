import { describe, it, expect, vi } from 'vitest';
import { MemoryManager, type MemoryServices } from '../../src/memory/index.js';
import type { AppConfig, Episode, SemanticPattern } from '../../src/types/index.js';

function makeEpisode(): Episode {
  return {
    id: 'ep-1',
    user_id: 'u1',
    session_id: 's1',
    timestamp: new Date().toISOString(),
    message: 'm',
    response: 'r',
    metadata: {},
  };
}

function makePattern(name: string): SemanticPattern {
  const now = new Date().toISOString();
  return {
    id: name,
    user_id: 'u1',
    pattern_name: name,
    pattern_value: 'v',
    confidence: 1,
    activation_count: 1,
    last_updated: now,
    created_at: now,
    embedding: null,
  };
}

const config = { memory: {} } as unknown as AppConfig;

describe('MemoryManager.saveExchange — background sync', () => {
  it('syncs procedural rules from the FULL pattern set, not just the freshly extracted ones', async () => {
    const fullSet = [makePattern('preferred_language'), makePattern('preferred_response_length')];

    const services: MemoryServices = {
      episodic: {
        saveExchange: vi.fn().mockResolvedValue(makeEpisode()),
        getRecentEpisodes: vi.fn(),
        getEpisodes: vi.fn(),
        formatForContext: vi.fn(),
        getContext: vi.fn(),
      },
      semantic: {
        // A message mentioning no preference extracts nothing new …
        extractAndSave: vi.fn().mockResolvedValue([]),
        // … but the user still has previously-learned patterns.
        getPatterns: vi.fn().mockResolvedValue(fullSet),
        deletePattern: vi.fn(),
        formatForContext: vi.fn(),
        getContext: vi.fn(),
      },
      procedural: {
        syncFromPatterns: vi.fn().mockResolvedValue([]),
        getActiveAdaptations: vi.fn(),
        formatForContext: vi.fn(),
        getContext: vi.fn(),
      },
      decay: { runDecay: vi.fn(), runDecayForUser: vi.fn() },
    };

    const manager = new MemoryManager(services, config);
    await manager.saveExchange('u1', 's1', 'What is the capital of Spain?', 'Madrid.');

    // Background extraction is fire-and-forget; wait for it to settle.
    await vi.waitFor(() => {
      expect(services.procedural.syncFromPatterns).toHaveBeenCalled();
    });

    // The crucial assertion: sync received the full set (2 patterns), even
    // though extractAndSave returned []. This prevents adaptations from being
    // wrongly deactivated by a preference-less message.
    expect(services.procedural.syncFromPatterns).toHaveBeenCalledWith('u1', fullSet);
    expect(services.semantic.getPatterns).toHaveBeenCalledWith('u1');
  });
});
