const origins = new Set(['https://paratuhogar.org','https://www.paratuhogar.org','https://paratuhogar.github.io']);
const uuid = /^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/i;

export function createHandler(db, session) {
  return async request => {
    const origin = request.headers.get('origin');
    const headers = {
      'access-control-allow-origin': origins.has(origin) ? origin : 'null',
      'access-control-allow-headers': 'authorization,content-type,apikey',
      'access-control-allow-methods': 'POST,OPTIONS',
      'cache-control': 'private, no-store', vary: 'Origin'
    };
    const reply = (status, data = {}) => Response.json(data, {status, headers});
    if (origin && !origins.has(origin)) return reply(403);
    if (request.method === 'OPTIONS') return new Response(null, {status:204, headers});
    if (request.method !== 'POST') return reply(405);
    const auth = request.headers.get('authorization');
    if (!/^Bearer [a-f0-9]{64}$/i.test(auth || '')) return reply(401);
    if (Number(request.headers.get('content-length')) > 220000) return reply(413);
    const body = await request.json().catch(() => null);
    if (!body || typeof body !== 'object' || Object.keys(body).some(k => !['seen','welcomeSeen'].includes(k))
        || ('welcomeSeen' in body && typeof body.welcomeSeen !== 'boolean') || !Array.isArray(body.seen)
        || body.seen.length > 5000 || body.seen.some(id => typeof id !== 'string' || !uuid.test(id))) return reply(400);
    try {
      const user = await session(auth);
      if (!user || !uuid.test(user.id) || user.estado !== 'activo' || user.activo === false
          || !['gestor','subgestor','admin','superadmin'].includes(String(user.rol).toLowerCase())) return reply(401);
      const {data,error} = await db.rpc('referral_order_notices_v1', {
        p_owner:user.id,p_seen:body.seen,p_welcome_seen:body.welcomeSeen===true
      });
      if (error || !Array.isArray(data?.purchases)) return reply(503);
      return reply(200,{purchases:data.purchases,welcome:data.welcome===true});
    } catch { return reply(503); }
  };
}
