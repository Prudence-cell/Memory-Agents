/**
 * Chat routes — HTTP only. Delegates to the memory manager and Qwen client.
 *
 *   POST /api/chat   { user_id, message, session_id? }
 */

import { randomUUID } from 'node:crypto';
import { Router, type Request, type Response, type NextFunction } from 'express';
import type { MemoryManagerInterface } from '../../memory/index.js';
import type { QwenClient } from '../../ai/qwen.client.js';
import type { ChatResponse, QwenMessage } from '../../types/index.js';
import {
  ChatRequestSchema,
  validateBody,
  type ChatRequestBody,
} from '../middlewares/validation.middleware.js';

export interface ChatRouterDeps {
  memory: MemoryManagerInterface;
  qwen: QwenClient;
}

export function createChatRouter(deps: ChatRouterDeps): Router {
  const router = Router();

  router.post(
    '/chat',
    validateBody(ChatRequestSchema),
    async (req: Request, res: Response, next: NextFunction): Promise<void> => {
      try {
        const { user_id, message, session_id } = req.body as ChatRequestBody;
        const sessionId = session_id ?? randomUUID();

        const systemPrompt = await deps.memory.buildSystemPrompt(user_id);

        const messages: QwenMessage[] = [
          { role: 'system', content: systemPrompt },
          { role: 'user', content: message },
        ];

        const reply = await deps.qwen.chat(messages);

        await deps.memory.saveExchange(user_id, sessionId, message, reply);

        const payload: ChatResponse = {
          user_id,
          session_id: sessionId,
          response: reply,
        };
        res.status(200).json(payload);
      } catch (err) {
        next(err);
      }
    },
  );

  return router;
}
