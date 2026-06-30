/**
 * Supabase client factory + singleton.
 *
 * Keeping construction here means repositories never import the Supabase SDK
 * configuration directly — they receive a client instance via DI.
 */

import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { DatabaseError } from '../types/errors.js';
import { childLogger } from '../utils/logger.js';

const log = childLogger('db/client');

/**
 * Builds a new Supabase client. Pure factory — no side effects, no singleton.
 *
 * @throws {DatabaseError} when url/key are missing.
 */
export function createSupabaseClient(
  url: string,
  key: string,
): SupabaseClient {
  if (url.length === 0 || key.length === 0) {
    throw new DatabaseError(
      'Cannot create Supabase client: SUPABASE_URL and SUPABASE_SERVICE_KEY are required.',
    );
  }
  return createClient(url, key, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}

let singleton: SupabaseClient | null = null;

/**
 * Creates the client, performs a lightweight connectivity check and stores it
 * as the process-wide singleton.
 *
 * @throws {DatabaseError} when the connectivity check fails.
 */
export async function initSupabaseClient(
  url: string,
  key: string,
): Promise<SupabaseClient> {
  const client = createSupabaseClient(url, key);

  try {
    // A HEAD count on `episodes` is cheap and verifies both auth and schema.
    const { error } = await client
      .from('episodes')
      .select('id', { count: 'exact', head: true });

    if (error) {
      throw new DatabaseError(
        `Supabase connectivity check failed: ${error.message}`,
        error,
      );
    }
  } catch (err) {
    if (err instanceof DatabaseError) throw err;
    throw new DatabaseError('Unable to reach Supabase.', err);
  }

  singleton = client;
  log.info('Supabase client initialised.');
  return client;
}

/**
 * Returns the initialised singleton client.
 *
 * @throws {DatabaseError} when {@link initSupabaseClient} has not run.
 */
export function getSupabaseClient(): SupabaseClient {
  if (singleton === null) {
    throw new DatabaseError(
      'Supabase client not initialised. Call initSupabaseClient() first.',
    );
  }
  return singleton;
}

/** Test helper — clears the cached singleton. */
export function resetSupabaseClient(): void {
  singleton = null;
}
