import { describe, it, expect, vi } from 'vitest';
import { SemanticService } from '../../src/memory/semantic/semantic.service.js';
import type { PatternsRepository } from '../../src/db/repositories/patterns.repository.js';
import type { QwenClient } from '../../src/ai/qwen.client.js';

function makeRepo(): PatternsRepository {
  return {
    insert: vi.fn(),
    findByUserId: vi.fn().mockResolvedValue([]),
    findByUserIdAboveConfidence: vi.fn().mockResolvedValue([]),
    updateConfidence: vi.fn(),
    incrementActivation: vi.fn(),
    deleteById: vi.fn(),
    deleteBelowConfidence: vi.fn(),
    upsertByPatternName: vi.fn(),
    findAllUserIds: vi.fn(),
  };
}

function makeQwen(): QwenClient {
  return { chat: vi.fn(), extractPatterns: vi.fn() };
}

describe('SemanticService', () => {
  it('returns patterns from the repository', async () => {
    const repo = makeRepo();
    const service = new SemanticService(repo, makeQwen(), 0.8);

    await service.getPatterns('user-1');

    expect(repo.findByUserId).toHaveBeenCalledWith('user-1');
  });

  it('formats patterns into a context block', () => {
    const service = new SemanticService(makeRepo(), makeQwen(), 0.8);
    // formatForContext is pure; an empty list yields an empty block.
    expect(service.formatForContext([])).toBe('');
  });

  it('extractAndSave calls the Qwen client and upserts each pattern', async () => {
    const repo = makeRepo();
    const qwen = makeQwen();
    vi.mocked(qwen.extractPatterns).mockResolvedValue([
      { name: 'preferred_response_length', value: 'short', confidence: 0.9 },
    ]);
    vi.mocked(repo.upsertByPatternName).mockResolvedValue({
      id: 'p-1',
      user_id: 'user-1',
      pattern_name: 'preferred_response_length',
      pattern_value: 'short',
      confidence: 0.9,
      activation_count: 1,
      last_updated: new Date().toISOString(),
      created_at: new Date().toISOString(),
      embedding: null,
    });

    const service = new SemanticService(repo, qwen, 0.8);
    const saved = await service.extractAndSave('user-1', {
      message: 'be concise',
      response: 'ok',
    });

    expect(qwen.extractPatterns).toHaveBeenCalledOnce();
    expect(repo.upsertByPatternName).toHaveBeenCalledOnce();
    expect(saved).toHaveLength(1);
  });
});
