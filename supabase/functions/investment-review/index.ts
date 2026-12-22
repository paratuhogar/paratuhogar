import { createHandler, resolveSession } from './handler.mjs';
// Two account IDs and an inert, standalone review. Deployment input only.
import { reviewers, documentHTML } from './review.private.mjs';

const base = Deno.env.get('SUPABASE_URL')!;
const key = Deno.env.get('SUPABASE_ANON_KEY')!;
Deno.serve(createHandler(
  (authorization: string) => resolveSession(base, key, authorization),
  reviewers,
  documentHTML,
));
