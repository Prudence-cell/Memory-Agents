-- ============================================================================
-- Memory Agent — initial schema (001)
-- Episodic / Semantic / Procedural memory tables.
-- ============================================================================

-- On Supabase, extensions live in the dedicated `extensions` schema.
CREATE EXTENSION IF NOT EXISTS vector WITH SCHEMA extensions;
CREATE EXTENSION IF NOT EXISTS "uuid-ossp" WITH SCHEMA extensions;

-- ─── Episodic memory: raw message/response exchanges ────────────────────────
CREATE TABLE IF NOT EXISTS episodes (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id TEXT NOT NULL,
  session_id TEXT NOT NULL,
  timestamp TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  message TEXT NOT NULL,
  response TEXT NOT NULL,
  metadata JSONB NOT NULL DEFAULT '{}'
);
CREATE INDEX IF NOT EXISTS episodes_user_id_idx ON episodes(user_id);
CREATE INDEX IF NOT EXISTS episodes_session_id_idx ON episodes(session_id);
CREATE INDEX IF NOT EXISTS episodes_timestamp_idx ON episodes(timestamp DESC);

-- ─── Semantic memory: extracted patterns ────────────────────────────────────
CREATE TABLE IF NOT EXISTS semantic_patterns (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id TEXT NOT NULL,
  pattern_name TEXT NOT NULL,
  pattern_value TEXT NOT NULL,
  confidence FLOAT NOT NULL DEFAULT 1.0 CHECK (confidence >= 0 AND confidence <= 1),
  activation_count INTEGER NOT NULL DEFAULT 1,
  last_updated TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  embedding extensions.vector(1536),
  UNIQUE(user_id, pattern_name)
);
CREATE INDEX IF NOT EXISTS semantic_patterns_user_id_idx ON semantic_patterns(user_id);
CREATE INDEX IF NOT EXISTS semantic_patterns_confidence_idx ON semantic_patterns(confidence DESC);

-- ─── Procedural memory: behaviour adaptations ───────────────────────────────
CREATE TABLE IF NOT EXISTS procedural_adaptations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id TEXT NOT NULL,
  behavior_rule TEXT NOT NULL,
  rule_value TEXT NOT NULL,
  activation_count INTEGER NOT NULL DEFAULT 0,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE(user_id, behavior_rule)
);
CREATE INDEX IF NOT EXISTS procedural_adaptations_user_id_idx ON procedural_adaptations(user_id);

-- ─── Row Level Security ─────────────────────────────────────────────────────
-- The backend connects with the service_role key, which BYPASSES RLS.
-- Enabling RLS with no permissive policy locks these tables to the service
-- role only: the public Data API (anon / authenticated) gets zero access.
-- This is the intended, secure default for a server-only backend.
ALTER TABLE episodes ENABLE ROW LEVEL SECURITY;
ALTER TABLE semantic_patterns ENABLE ROW LEVEL SECURITY;
ALTER TABLE procedural_adaptations ENABLE ROW LEVEL SECURITY;
