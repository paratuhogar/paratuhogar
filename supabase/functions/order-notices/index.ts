import { createClient } from 'npm:@supabase/supabase-js@2.57.4';
import { createHandler } from './handler.mjs';

const base = Deno.env.get('SUPABASE_URL')!;
const db = createClient(base, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, {
  auth: { persistSession: false, autoRefreshToken: false }
});

// Like Studio, validate the shop's opaque session with the existing gateway.
async function session(authorization: string) {
  const response = await fetch(base + '/functions/v1/secure-data', {
    method: 'POST', redirect: 'error', signal: AbortSignal.timeout(8000),
    headers: { authorization, apikey: Deno.env.get('SUPABASE_ANON_KEY')!, 'content-type': 'application/json' },
    body: JSON.stringify({ action: 'session' })
  });
  if (!response.ok) return null;
  const result = await response.json();
  return result.error ? null : result.data?.profile;
}
Deno.serve(createHandler(db, session));
