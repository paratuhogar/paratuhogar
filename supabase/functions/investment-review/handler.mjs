// Use the same opaque session and active-account checks as the storefront.
// Never accept an account, a role or an alternate URL from the request.
export async function resolveSession(base, key, authorization, send = fetch) {
  const response = await send(base + '/functions/v1/secure-data', {
    method: 'POST', redirect: 'error', cache: 'no-store',
    headers: { authorization, apikey: key, 'content-type': 'application/json' },
    body: JSON.stringify({ action: 'session' }), signal: AbortSignal.timeout(10000),
  });
  if (response.status === 401 || response.status === 403) return null;
  if (!response.ok) throw Error('Session unavailable');
  const result = await response.json();
  return result.error ? null : result.data;
}

const origins = new Set(['https://paratuhogar.org', 'https://www.paratuhogar.org']);
const uuid = /^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/;

export function createHandler(session, reviewers, documentHTML) {
  const permitted = new Set(reviewers);
  if (permitted.size !== 2 || ![...permitted].every(id => uuid.test(id)) ||
      typeof documentHTML !== 'string' || !documentHTML.trim()) throw Error('Invalid review configuration');
  return async request => {
    const origin = request.headers.get('Origin');
    const headers = {
      'Cache-Control': 'private, no-store, max-age=0',
      'Vary': 'Origin, Authorization',
      'X-Content-Type-Options': 'nosniff',
      'Access-Control-Allow-Headers': 'authorization, apikey, content-type',
      'Access-Control-Allow-Methods': 'POST, OPTIONS',
    };
    const reply = (status, data = {}) => Response.json(data, { status, headers });
    if (origin && !origins.has(origin)) return reply(403);
    if (origin) headers['Access-Control-Allow-Origin'] = origin;
    if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers });
    if (request.method !== 'POST') return reply(405);
    const authorization = request.headers.get('Authorization') || '';
    if (!/^Bearer [0-9a-f]{64}$/.test(authorization)) return reply(401);
    try {
      const verified = await session(authorization);
      const profile = verified?.profile;
      const expires = Date.parse(verified?.expiresAt);
      if (!profile || !Number.isFinite(expires) || expires <= Date.now()) return reply(401);
      if (!permitted.has(profile.id) || profile.rol !== 'superadmin' || profile.parent_id != null ||
          profile.estado !== 'activo' || profile.activo === false) return reply(403);
      const ttl = Math.min(15 * 60 * 1000, expires - Date.now());
      if (ttl <= 0) return reply(401);
      if (new URL(request.url).searchParams.get('check') === '1') return reply(200, { ttl });
      return reply(200, { ttl, documentHTML });
    } catch {
      return reply(503);
    }
  };
}
