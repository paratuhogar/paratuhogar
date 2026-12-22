import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createHandler, resolveSession } from '../supabase/functions/investment-review/handler.mjs';

const ids = [1, 2, 3].map(n => '00000000-0000-4000-8000-' + String(n).padStart(12, '0'));
const token = 'Bearer ' + 'a'.repeat(64);
const origin = 'https://paratuhogar.org';
const preview = '<h1>ONLY FOR TESTING</h1>';
const session = index => ({
  profile: { id: ids[index], estado: 'activo', rol: 'superadmin', parent_id: null, activo: true },
  expiresAt: new Date(Date.now() + 3600000).toISOString(),
});
function run(data, options = {}) {
  const handler = createHandler(async auth => {
    assert.equal(auth, token);
    if (data instanceof Error) throw data;
    return data;
  }, ids.slice(0,2), preview);
  return handler(new Request('https://fixture/review' + (options.suffix || ''), {
    method: options.method || 'POST', body: options.body,
    headers: { authorization: options.token ?? token, origin: options.origin || origin },
  }));
}
test('the two invited active accounts can open the document and a probe never sends the document', async () => {
  for (const n of [0,1]) {
    const r = await run(session(n));
    assert.equal(r.status, 200);
    assert.match(r.headers.get('cache-control'), /no-store/);
    assert.equal(r.headers.get('access-control-allow-origin'), origin);
    assert.deepEqual(await r.json(), {ttl:900000, documentHTML:preview});
    assert.deepEqual(await (await run(session(n),{suffix:'?check=1'})).json(), {ttl:900000});
  }
  assert.throws(() => createHandler(null,ids,preview));
  assert.throws(() => createHandler(null,[ids[0],ids[0]],preview));
});
test('ordinary admins, unrelated superadmins and disabled or child accounts cannot view or probe', async () => {
  for (const attrs of [{rol:'admin'},{rol:'gestor'},{rol:'mensajero'},{id:ids[2]}, {id:null},
    {activo:false},{estado:'bloqueado'},{parent_id:ids[1]}]) {
    const data = session(0);
    Object.assign(data.profile, attrs);
    for (const suffix of ['', '?check=1']) {
      const r = await run(data, {suffix,body:JSON.stringify(session(1))});
      assert.equal(r.status,403);
      assert.deepEqual(await r.json(), {});
    }
  }
});
test('missing, expired, invalid and unavailable sessions fail closed, including foreign origins', async () => {
  const good = session(0);
  for (const [data, options, status] of [
    [good,{method:'GET'},405],[good,{token:''},401],[good,{token:'Bearer xxx'},401],
    [good,{origin:'https://example.org'},403],[null,{},401],[{...good,expiresAt:null},{},401],
    [{...good,expiresAt:new Date(0).toISOString()},{},401],[new Error('not public'),{},503],
  ]) {
    const r=await run(data,options);
    assert.equal(r.status,status);
    assert.deepEqual(await r.json(),{});
  }
  const preflight = await run(null,{method:'OPTIONS'});
  assert.equal(preflight.status,204);
  assert.match(preflight.headers.get('access-control-allow-headers'),/authorization/);
});
test('the gateway receives only the fixed session operation, never a caller-selected account', async () => {
  const good=session(0);
  const result=await resolveSession('https://fixture','public',token,async(url,init)=>{
    assert.equal(url,'https://fixture/functions/v1/secure-data');
    assert.equal(init.headers.authorization,token);
    assert.equal(init.redirect,'error');
    assert.deepEqual(JSON.parse(init.body),{action:'session'});
    return Response.json({data:good,error:null});
  });
  assert.deepEqual(result,good);
  for(const status of [401,403])assert.equal(await resolveSession('https://fixture','public',token,async()=>new Response('',{status})),null);
  await assert.rejects(resolveSession('https://fixture','public',token,async()=>new Response('',{status:503})));
});
