import { describe, it, expect, vi, beforeEach } from 'vitest';
import { EpisodicService } from '../../src/memory/episodic/episodic.service.js';
import type { EpisodesRepository } from '../../src/db/repositories/episodes.repository.js';
import type { Episode } from '../../src/types/index.js';

function makeEpisode(partial: Partial<Episode> = {}): Episode {
  return {
    id: 'ep-1',
    user_id: 'user-1',
    session_id: 'sess-1',
    timestamp: new Date().toISOString(),
    message: 'hello',
    response: 'hi there',
    metadata: {},
    ...partial,
  };
}

function makeRepo(): EpisodesRepository {
  return {
    insert: vi.fn(),
    findByUserId: vi.fn(),
    findBySessionId: vi.fn(),
    findRecentByUserId: vi.fn(),
    deleteByUserId: vi.fn(),
  };
}

describe('EpisodicService', () => {
  let repo: EpisodesRepository;
  let service: EpisodicService;

  beforeEach(() => {
    repo = makeRepo();
    service = new EpisodicService(repo, 10);
  });

  it('saves an exchange via the repository', async () => {
    const episode = makeEpisode();
    vi.mocked(repo.insert).mockResolvedValue(episode);

    const result = await service.saveExchange({
      userId: 'user-1',
      sessionId: 'sess-1',
      message: 'hello',
      response: 'hi there',
    });

    expect(repo.insert).toHaveBeenCalledOnce();
    expect(result).toEqual(episode);
  });

  it('fetches recent episodes using the configured default limit', async () => {
    vi.mocked(repo.findRecentByUserId).mockResolvedValue([makeEpisode()]);

    await service.getRecentEpisodes('user-1');

    expect(repo.findRecentByUserId).toHaveBeenCalledWith('user-1', 10);
  });

  it('formats episodes into a readable context block', () => {
    const out = service.formatForContext([
      makeEpisode({ message: 'a', response: 'b' }),
      makeEpisode({ message: 'c', response: 'd' }),
    ]);

    expect(out).toContain('User: a');
    expect(out).toContain('Assistant: b');
    expect(out).toContain('User: c');
  });

  it('returns an empty string when there are no episodes to format', () => {
    expect(service.formatForContext([])).toBe('');
  });
});
