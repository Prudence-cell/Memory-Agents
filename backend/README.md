# Memory Agent — Backend

A modular backend that gives an AI agent **persistent, multi-layered memory**.

| Layer          | Role                                                                 |
| -------------- | ------------------------------------------------------------------- |
| **Episodic**   | Stores every raw message/response exchange.                         |
| **Semantic**   | Extracts stable patterns via Qwen (e.g. "prefers short answers").   |
| **Procedural** | Turns patterns into concrete behaviour rules for the agent.         |
| **Decay**      | Intelligent forgetting — stale patterns lose confidence over time.  |

## Stack

Express 4 · TypeScript 5 (strict) · Supabase + pgvector · OpenAI SDK (Qwen via `baseURL`) · Zod · pino · node-cron · Vitest.

---

## Run locally

```bash
cd backend
cp .env.example .env        # fill in QWEN_API_KEY, SUPABASE_URL, SUPABASE_SERVICE_KEY
npm install
npm run migrate             # applies src/db/migrations/001_initial.sql
npm run dev                 # http://localhost:3001
```

The server **boots even without a configured `.env`** — it logs a warning and
runs in *mock mode* (mock routes + `/api/health` only). This is intentional so
the frontend can be developed independently.

### Scripts

| Script              | Description                            |
| ------------------- | -------------------------------------- |
| `npm run dev`       | Watch mode (tsx).                      |
| `npm run build`     | Compile to `dist/`.                    |
| `npm start`         | Run the compiled server.              |
| `npm run typecheck` | `tsc --noEmit` — strict, zero `any`.  |
| `npm run migrate`   | Apply the SQL migration.              |
| `npm test`          | Run the Vitest suite.                 |

---

## API reference

| Method   | Path                                  | Body / Query                          |
| -------- | ------------------------------------- | ------------------------------------- |
| `POST`   | `/api/chat`                           | `{ user_id, message, session_id? }`   |
| `GET`    | `/api/memory/episodes/:user_id`       | `?limit=20&offset=0`                  |
| `GET`    | `/api/memory/patterns/:user_id`       | —                                     |
| `GET`    | `/api/memory/adaptations/:user_id`    | —                                     |
| `DELETE` | `/api/memory/patterns/:pattern_id`    | —                                     |
| `GET`    | `/api/health`                         | —                                     |

In non-production, the same routes are mirrored under `/api/mock/*` with
realistic fake data.

---

## Using the memory module elsewhere

`src/memory/` is **100% independent of Express** — it imports no HTTP code and
can be dropped into any TypeScript project. Wire it with the factory:

```ts
import { createMemoryManager } from './memory/factory';

const memory = createMemoryManager(supabaseClient, qwenClient, config);

// Persist an exchange (episode saved synchronously; pattern extraction runs
// in the background and can never break your request path).
await memory.saveExchange(userId, sessionId, message, response);

// Build a personalised system prompt from all three memory layers.
const systemPrompt = await memory.buildSystemPrompt(userId);

// Inspect memory.
const episodes    = await memory.getEpisodes(userId, { limit: 20, offset: 0 });
const patterns    = await memory.getPatterns(userId);
const adaptations = await memory.getAdaptations(userId);
```

`createMemoryManager` needs three things:

1. a **Supabase client** (`@supabase/supabase-js`),
2. a **`QwenClient`** (or any object implementing the `QwenClient` interface),
3. an **`AppConfig`** (see `src/types/index.ts`).

---

## Architecture principles

- **Strict separation** — `repository` (DB only) · `service` (logic only) ·
  `routes` (HTTP only) · `config` (env only).
- **Dependency injection** — services receive collaborators via their
  constructor; no global Supabase/Qwen imports inside a service.
- **Typed errors** — `DatabaseError` (503), `AIClientError` (502),
  `ValidationError` (400), `NotFoundError` (404); never silent.
- **Strict TypeScript** — `strict: true`, zero `any`, explicit signatures.

### Implementation status

All four memory layers are now fully implemented:

| Section | Capability                                            | Status |
| ------- | ----------------------------------------------------- | ------ |
| 4       | `OpenAICompatibleQwenClient.chat` (real Qwen calls)   | ✅ done |
| 5       | `extractPatterns` + `SemanticService.extractAndSave`  | ✅ done |
| 6       | `ProceduralService.syncFromPatterns`                  | ✅ done |
| 7       | `MemoryDecayService.runDecay` / `runDecayForUser`     | ✅ done |

Not yet wired: **vector embeddings** — the `embedding VECTOR(1536)` column
exists but is left `NULL`; semantic memory currently works on `confidence` +
`pattern_name`. Add an embedding call in `SemanticService.extractAndSave` to
enable similarity search later.

---

## Docker

```bash
docker build -t memory-agent-backend ./backend
docker run -p 3001:3001 --env-file backend/.env memory-agent-backend
```
