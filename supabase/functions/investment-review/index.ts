import { createHandler, resolveSession } from './handler.mjs';
import { readPortfolio } from './source.mjs';
import { validatePlan } from './portfolio.mjs';
import { ledger } from './ledger.mjs';
import { investmentService } from './service.mjs';
import { reviewers, plan, assets, viewerPositions } from './review.private.mjs';

const base = Deno.env.get('SUPABASE_URL')!;
const key = Deno.env.get('SUPABASE_ANON_KEY')!;
const server = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
validatePlan(plan);
const service = investmentService(plan, assets, ledger(base,server),
  (current: typeof plan) => readPortfolio(base,server,current));
Deno.serve(createHandler(
  (authorization: string) => resolveSession(base, key, authorization),
  reviewers,
  (id: string) => service.open(viewerPositions[reviewers.indexOf(id)]),
  service,
));
