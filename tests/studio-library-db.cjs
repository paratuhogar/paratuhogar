const {test}=require('node:test');
const assert=require('node:assert/strict');
const {randomUUID}=require('node:crypto');
const {readFileSync,readdirSync}=require('node:fs');
const {resolve}=require('node:path');
const {startPointsPostgres}=require('./helpers/points-postgres.cjs');
test('library is private, checks the session and rejects stale revisions',async()=>{
 const {createHandler}=await import('../supabase/functions/studio-library/handler.mjs');
 const db=await startPointsPostgres();
 try{
  const dir=resolve(__dirname,'../supabase/migrations');
  for(const suffix of ['_studio_insights.sql','_studio_design_library.sql']){
   await db.query(readFileSync(resolve(dir,readdirSync(dir).find(f=>f.endsWith(suffix))),'utf8'));
  }
  for(const role of ['anon','authenticated']){
   const priv=await db.query("select has_function_privilege($1,'public.studio_library_v1(uuid,bigint,jsonb)','execute') as rpc, has_table_privilege($1,'pth_studio.design_library','select,insert,update,delete') as direct",[role]);
   assert.deepEqual(priv.rows[0],{rpc:false,direct:false});
  }
  const a=randomUUID(),b=randomUUID();
  await db.query("insert into gestores(id,nombre) values($1,'Uno'),($2,'Dos')",[a,b]);
  const handler=createHandler({rpc:async(method,p)=>{
   assert.equal(method,'studio_library_v1');
   const result=await db.service('select public.studio_library_v1($1,$2,$3) as items',[p.p_owner,p.p_revision,p.p_items]);
   return {data:result.rows[0].items};
  }},async auth=>auth==='Bearer token-for-first'?a:auth==='Bearer token-for-second'?b:null);
  const req=async (token='first',account=a,items,revision=0)=>{
   const res=await handler(new Request('https://studio.test/library',{method:'POST',headers:{authorization:'Bearer token-for-'+token},body:JSON.stringify({action:items?'write':'read',account,revision,items})}));
   return {status:res.status,...await res.json()};
  };
  assert.equal((await req('invalid')).status,401);
  assert.equal((await req('first',b)).status,403);
  const library={['t:'+randomUUID()]:{key:'essential.story',name:'Favorito',style:{offsets:{},photoSize:90,banner:'#123456'},at:Date.now()}};
  assert.equal((await req('first',a,{'v:essential.story':{logo:'https://invalid.test/'}})).status,422);
  const writes=await Promise.all([req('first',a,library),req('first',a,library)]);
  assert.deepEqual(writes.map(r=>r.status).sort(),[200,409]);
  assert.deepEqual((await req()).items,library);
  assert.equal((await req('first',b,library)).status,403);
  assert.deepEqual((await req('second',b)).items,{});
  assert.equal((await req('first',a,{},1)).revision,2);
  assert.equal((await req('first',a,library,1)).status,409);
  assert.deepEqual((await req()).items,{});
 }finally{await db.stop()}
});
