/**
 * Migration runner.
 *
 * Executes `src/db/migrations/001_initial.sql` against Supabase.
 *
 * Supabase's JS SDK cannot run arbitrary DDL directly, so this script tries an
 * `exec_sql` RPC (a common helper you can create once in the SQL editor):
 *
 *   create or replace function exec_sql(sql text)
 *   returns void language plpgsql as $$ begin execute sql; end; $$;
 *
 * If the RPC is absent, it prints the SQL and instructions so you can paste it
 * into the Supabase SQL editor. The script never throws on a missing RPC.
 */

import { readFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { getConfig, missingSecrets } from '../src/config/index.js';
import { createSupabaseClient } from '../src/db/client.js';
import { childLogger } from '../src/utils/logger.js';

const log = childLogger('scripts/migrate');

async function main(): Promise<void> {
  const config = getConfig();
  const missing = missingSecrets(config).filter((m) => m.startsWith('SUPABASE'));
  if (missing.length > 0) {
    log.error({ missing }, 'Supabase credentials missing — cannot migrate.');
    process.exitCode = 1;
    return;
  }

  const here = dirname(fileURLToPath(import.meta.url));
  const sqlPath = resolve(here, '../src/db/migrations/001_initial.sql');
  const sql = await readFile(sqlPath, 'utf8');

  const client = createSupabaseClient(
    config.supabase.url,
    config.supabase.serviceKey,
  );

  log.info({ sqlPath }, 'Applying migration 001_initial.sql ...');

  const { error } = await client.rpc('exec_sql', { sql });

  if (error) {
    log.warn(
      { error: error.message },
      'Could not run migration via exec_sql RPC. ' +
        'Create the exec_sql helper (see script header) or paste the SQL below ' +
        'into the Supabase SQL editor.',
    );
    // Surface the SQL so the operator can run it manually.
    // eslint-disable-next-line no-console
    console.log('\n----- 001_initial.sql -----\n' + sql + '\n---------------------------\n');
    process.exitCode = 1;
    return;
  }

  log.info('Migration applied successfully.');
}

main().catch((err) => {
  log.error({ err }, 'Migration failed.');
  process.exitCode = 1;
});
