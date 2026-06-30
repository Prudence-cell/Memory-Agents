import { describe, it, expect, vi } from 'vitest';
import express, { type Express } from 'express';
import request from 'supertest';
import { ChatRequestSchema } from '../../src/api/middlewares/validation.middleware.js';
import { createChatRouter } from '../../src/api/routes/chat.routes.js';
import { errorMiddleware } from '../../src/api/middlewares/error.middleware.js';
import { AIClientError } from '../../src/types/errors.js';
import type { MemoryManagerInterface } from '../../src/memory/index.js';
import type { QwenClient } from '../../src/ai/qwen.client.js';
import type { Episode } from '../../src/types/index.js';

describe('POST /api/chat — request validation', () => {
  it('accepts a well-formed chat request', () => {
    const result = ChatRequestSchema.safeParse({
      user_id: 'user-1',
      message: 'hello',
    });
    expect(result.success).toBe(true);
  });

  it('rejects a request missing the message', () => {
    const result = ChatRequestSchema.safeParse({ user_id: 'user-1' });
    expect(result.success).toBe(false);
  });
});

function makeEpisode(): Episode {
  return {
    id: 'ep-1',
    user_id: 'user-1',
    session_id: 'sess-1',
    timestamp: new Date().toISOString(),
    message: 'hello',
    response: 'hi',
    metadata: {},
  };
}

function makeMemory(): MemoryManagerInterface {
  return {
    saveExchange: vi.fn().mockResolvedValue(makeEpisode()),
    getContextForUser: vi.fn(),
    buildSystemPrompt: vi.fn().mockResolvedValue('SYSTEM PROMPT'),
    getEpisodes: vi.fn(),
    getPatterns: vi.fn(),
    getAdaptations: vi.fn(),
    deletePattern: vi.fn(),
    decay: { runDecay: vi.fn(), runDecayForUser: vi.fn() },
  };
}

function makeQwen(reply = 'Tokyo.'): QwenClient {
  return {
    chat: vi.fn().mockResolvedValue(reply),
    extractPatterns: vi.fn(),
  };
}

function buildApp(memory: MemoryManagerInterface, qwen: QwenClient): Express {
  const app = express();
  app.use(express.json());
  app.use('/api', createChatRouter({ memory, qwen }));
  app.use(errorMiddleware);
  return app;
}

describe('POST /api/chat — integration', () => {
  it('returns a ChatResponse with a generated session_id', async () => {
    const memory = makeMemory();
    const qwen = makeQwen('Tokyo.');
    const app = buildApp(memory, qwen);

    const res = await request(app)
      .post('/api/chat')
      .send({ user_id: 'user-1', message: 'capital of Japan?' });

    expect(res.status).toBe(200);
    expect(res.body.user_id).toBe('user-1');
    expect(res.body.response).toBe('Tokyo.');
    expect(typeof res.body.session_id).toBe('string');
    expect(res.body.session_id.length).toBeGreaterThan(0);

    // The system prompt was built from memory and the exchange was persisted.
    expect(memory.buildSystemPrompt).toHaveBeenCalledWith('user-1');
    expect(memory.saveExchange).toHaveBeenCalledOnce();
  });

  it('preserves a provided session_id', async () => {
    const app = buildApp(makeMemory(), makeQwen());

    const res = await request(app)
      .post('/api/chat')
      .send({ user_id: 'user-1', message: 'hi', session_id: 'fixed-session' });

    expect(res.status).toBe(200);
    expect(res.body.session_id).toBe('fixed-session');
  });

  it('rejects an invalid body with 400', async () => {
    const app = buildApp(makeMemory(), makeQwen());

    const res = await request(app)
      .post('/api/chat')
      .send({ user_id: 'user-1' }); // missing message

    expect(res.status).toBe(400);
    expect(res.body.code).toBe('VALIDATION_ERROR');
  });

  it('maps an AI client failure to 502', async () => {
    const memory = makeMemory();
    const qwen = makeQwen();
    vi.mocked(qwen.chat).mockRejectedValue(new AIClientError('Qwen down'));
    const app = buildApp(memory, qwen);

    const res = await request(app)
      .post('/api/chat')
      .send({ user_id: 'user-1', message: 'hi' });

    expect(res.status).toBe(502);
    expect(res.body.code).toBe('AI_CLIENT_ERROR');
    expect(memory.saveExchange).not.toHaveBeenCalled();
  });
});
