/**
 * Memory + health routes — HTTP only. Mounted at `/api`.
 *
 *   GET    /api/memory/episodes/:user_id   ?limit=20&offset=0
 *   GET    /api/memory/patterns/:user_id
 *   GET    /api/memory/adaptations/:user_id
 *   DELETE /api/memory/patterns/:pattern_id
 *   GET    /api/health
 */

import { Router, type Request, type Response, type NextFunction } from 'express';
import type { MemoryManagerInterface } from '../../memory/index.js';
import type { PaginationParams } from '../../types/index.js';
import {
  PaginationSchema,
  validateQuery,
  type PaginationQuery,
} from '../middlewares/validation.middleware.js';

export interface MemoryRouterDeps {
  memory: MemoryManagerInterface;
}

export function createMemoryRouter(deps: MemoryRouterDeps): Router {
  const router = Router();

  router.get('/health', (_req: Request, res: Response): void => {
    res.status(200).json({ status: 'ok', timestamp: new Date().toISOString() });
  });

  router.get(
    '/memory/episodes/:user_id',
    validateQuery(PaginationSchema),
    async (req: Request, res: Response, next: NextFunction): Promise<void> => {
      try {
        const userId = req.params.user_id as string;
        const { limit, offset } = res.locals.query as PaginationQuery;
        const pagination: PaginationParams = { limit, offset };
        const result = await deps.memory.getEpisodes(userId, pagination);
        res.status(200).json(result);
      } catch (err) {
        next(err);
      }
    },
  );

  router.get(
    '/memory/patterns/:user_id',
    async (req: Request, res: Response, next: NextFunction): Promise<void> => {
      try {
        const userId = req.params.user_id as string;
        const patterns = await deps.memory.getPatterns(userId);
        res.status(200).json({ data: patterns });
      } catch (err) {
        next(err);
      }
    },
  );

  router.get(
    '/memory/adaptations/:user_id',
    async (req: Request, res: Response, next: NextFunction): Promise<void> => {
      try {
        const userId = req.params.user_id as string;
        const adaptations = await deps.memory.getAdaptations(userId);
        res.status(200).json({ data: adaptations });
      } catch (err) {
        next(err);
      }
    },
  );

  router.delete(
    '/memory/patterns/:pattern_id',
    async (req: Request, res: Response, next: NextFunction): Promise<void> => {
      try {
        const patternId = req.params.pattern_id as string;
        await deps.memory.deletePattern(patternId);
        res.status(204).send();
      } catch (err) {
        next(err);
      }
    },
  );

  return router;
}
