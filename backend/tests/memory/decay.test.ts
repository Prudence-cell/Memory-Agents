import { describe, it, expect, vi, beforeEach } from 'vitest';
import { MemoryDecayService } from '../../src/memory/decay/decay.service.js';
import type { PatternsRepository } from '../../src/db/repositories/patterns.repository.js';
import type { SemanticPattern } from '../../src/types/index.js';

const DAY = 24 * 60 * 60 * 1000;

function makePattern(partial: Partial<SemanticPattern> = {}): SemanticPattern {
  const now = new Date().toISOString();
  return {
    id: 'p-1',
    user_id: 'user-1',
    pattern_name: 'preferred_response_length',
    pattern_value: 'short',
    confidence: 0.5,
    activation_count: 1,
    last_updated: now,
    created_at: now,
    embedding: null,
    ...partial,
  };
}

function makeRepo(): PatternsRepository {
  return {
    insert: vi.fn(),
    findByUserId: vi.fn(),
    findByUserIdAboveConfidence: vi.fn(),
    updateConfidence: vi.fn().mockResolvedValue(makePattern()),
    incrementActivation: vi.fn(),
    deleteById: vi.fn().mockResolvedValue(undefined),
    deleteBelowConfidence: vi.fn(),
    upsertByPatternName: vi.fn(),
    findAllUserIds: vi.fn().mockResolvedValue([]),
  };
}

describe('MemoryDecayService', () => {
  let repo: PatternsRepository;
  let service: MemoryDecayService;

  beforeEach(() => {
    repo = makeRepo();
    service = new MemoryDecayService(repo, { threshold: 0.2, rate: 0.9, days: 7 });
  });

  it('decays a stale pattern by the configured rate', async () => {
    const stale = makePattern({
      id: 'stale-1',
      confidence: 0.5,
      last_updated: new Date(Date.now() - 30 * DAY).toISOString(),
    });
    vi.mocked(repo.findByUserId).mockResolvedValue([stale]);

    const result = await service.runDecayForUser('user-1');

    // 0.5 * 0.9 = 0.45, still above threshold → updated, not deleted.
    expect(repo.updateConfidence).toHaveBeenCalledWith('stale-1', 0.45);
    expect(repo.deleteById).not.toHaveBeenCalled();
    expect(result.patternsDecayed).toBe(1);
    expect(result.patternsRemoved).toBe(0);
  });

  it('removes a pattern that decays below the threshold', async () => {
    const dying = makePattern({
      id: 'dying-1',
      confidence: 0.21,
      last_updated: new Date(Date.now() - 30 * DAY).toISOString(),
    });
    vi.mocked(repo.findByUserId).mockResolvedValue([dying]);

    const result = await service.runDecayForUser('user-1');

    // 0.21 * 0.9 = 0.189 < 0.2 → deleted.
    expect(repo.deleteById).toHaveBeenCalledWith('dying-1');
    expect(result.patternsRemoved).toBe(1);
  });

  it('leaves fresh patterns untouched', async () => {
    const fresh = makePattern({ id: 'fresh-1', confidence: 0.5 });
    vi.mocked(repo.findByUserId).mockResolvedValue([fresh]);

    const result = await service.runDecayForUser('user-1');

    expect(repo.updateConfidence).not.toHaveBeenCalled();
    expect(repo.deleteById).not.toHaveBeenCalled();
    expect(result.patternsDecayed).toBe(0);
  });
});
