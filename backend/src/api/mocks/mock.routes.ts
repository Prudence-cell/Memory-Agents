/**
 * Mock routes — realistic fake data for frontend development.
 *
 * Mounted at `/api/mock` and ONLY when NODE_ENV !== 'production'. Mirrors the
 * real endpoints so the frontend can be built without a configured Supabase /
 * Qwen backend.
 */

import { randomUUID } from 'node:crypto';
import { Router, type Request, type Response } from 'express';
import type {
  ChatResponse,
  Episode,
  ProceduralAdaptation,
  SemanticPattern,
} from '../../types/index.js';

function mockEpisodes(userId: string): Episode[] {
  const now = Date.now();
  return [
    {
      id: randomUUID(),
      user_id: userId,
      session_id: 'sess-demo-1',
      timestamp: new Date(now - 1000 * 60 * 60).toISOString(),
      message: 'Can you explain what vector embeddings are?',
      response:
        'Sure — embeddings turn text into numeric vectors so similar meanings sit close together in space.',
      metadata: { mock: true },
    },
    {
      id: randomUUID(),
      user_id: userId,
      session_id: 'sess-demo-1',
      timestamp: new Date(now - 1000 * 60 * 30).toISOString(),
      message: 'Keep it shorter next time please.',
      response: 'Got it — I will be more concise.',
      metadata: { mock: true },
    },
  ];
}

function mockPatterns(userId: string): SemanticPattern[] {
  const now = new Date().toISOString();
  return [
    {
      id: randomUUID(),
      user_id: userId,
      pattern_name: 'preferred_response_length',
      pattern_value: 'short and concise',
      confidence: 0.92,
      activation_count: 5,
      last_updated: now,
      created_at: now,
      embedding: null,
    },
    {
      id: randomUUID(),
      user_id: userId,
      pattern_name: 'topic_interest',
      pattern_value: 'machine learning and embeddings',
      confidence: 0.81,
      activation_count: 3,
      last_updated: now,
      created_at: now,
      embedding: null,
    },
  ];
}

function mockAdaptations(userId: string): ProceduralAdaptation[] {
  const now = new Date().toISOString();
  return [
    {
      id: randomUUID(),
      user_id: userId,
      behavior_rule: 'response_length',
      rule_value: 'short and concise',
      activation_count: 5,
      is_active: true,
      created_at: now,
      updated_at: now,
    },
  ];
}

export function createMockRouter(): Router {
  const router = Router();

  router.post('/chat', (req: Request, res: Response): void => {
    const body = req.body as { user_id?: string; session_id?: string };
    const payload: ChatResponse = {
      user_id: body.user_id ?? 'mock-user',
      session_id: body.session_id ?? randomUUID(),
      response:
        '[mock] This is a simulated assistant reply. Configure Qwen + Supabase to get real answers.',
    };
    res.status(200).json(payload);
  });

  router.get('/health', (_req: Request, res: Response): void => {
    res.status(200).json({ status: 'ok', mode: 'mock' });
  });

  router.get('/memory/episodes/:user_id', (req: Request, res: Response): void => {
    const data = mockEpisodes(req.params.user_id as string);
    res.status(200).json({ data, total: data.length, limit: 20, offset: 0 });
  });

  router.get('/memory/patterns/:user_id', (req: Request, res: Response): void => {
    res.status(200).json({ data: mockPatterns(req.params.user_id as string) });
  });

  router.get('/memory/adaptations/:user_id', (req: Request, res: Response): void => {
    res
      .status(200)
      .json({ data: mockAdaptations(req.params.user_id as string) });
  });

  router.delete('/memory/patterns/:pattern_id', (_req: Request, res: Response): void => {
    res.status(204).send();
  });

  return router;
}
