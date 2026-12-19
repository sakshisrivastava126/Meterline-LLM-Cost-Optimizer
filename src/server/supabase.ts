import "server-only";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";

/*
 * Server-only Supabase client. `import "server-only"` makes the build fail if a Client Component
 * imports this file, so the secret key can never reach the browser bundle.
 *
 * SUPABASE_SERVICE_ROLE_KEY holds a secret key (sb_secret_…). supabase-js (≥ the installed 2.120)
 * sends sb_publishable_/sb_secret_ keys only in the `apikey` header, never as a Bearer token, which
 * is what Supabase requires for these non-JWT keys. Secret keys act as the service_role, which
 * bypasses RLS: the reports table has RLS on with no policies, so only this client can read or write.
 */

let client: SupabaseClient | null = null;

export class SupabaseNotConfiguredError extends Error {
  constructor() {
    super("Supabase is not configured: set SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY");
  }
}

/** Throws SupabaseNotConfiguredError (naming the variables, never their values) if either is unset. */
export function getSupabase(env: NodeJS.ProcessEnv = process.env): SupabaseClient {
  if (client) return client;
  const url = env.SUPABASE_URL;
  const key = env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) throw new SupabaseNotConfiguredError();
  client = createClient(url, key, {
    // A server has no user session to keep or refresh.
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
  });
  return client;
}
