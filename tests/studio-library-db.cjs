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
  const preferences={group:'https://chat.whatsapp.com/GrupoDePrueba',channel:'https://whatsapp.com/channel/CanalDePrueba',
   invite:'both',signature:'Prueba',format:'card',tone:'detail'};
  async function settings(action,extra={},account=a,token='first'){
   const response=await handler(new Request('https://studio.test/library',{method:'POST',
    headers:{authorization:'Bearer token-for-'+token},body:JSON.stringify({action,account,...extra})}));
   assert.equal(response.headers.get('cache-control'),'private, no-store');
   return {status:response.status,...await response.json()};
  }
  assert.equal((await settings('savePreferences',{preferences,revision:2},b)).status,403);
  for(const invalid of [{group:'https://chat.whatsapp.com.example.com/abcde123'},{channel:'https://whatsapp.com@bad.test/channel/abcde123'},
   {channel:'javascript:alert(1)'},{channel:''},{signature:'<img src=x>'},{role:'admin'},{invite:'auto'},{fields:null},{fields:{price:1}},{fields:{role:true}},{fields:[]},{fields:{},role:'admin'}]){
   assert.equal((await settings('savePreferences',{preferences:{...preferences,...invalid},revision:2})).status,422);
  }
  assert.equal((await settings('savePreferences',{preferences,revision:2})).revision,3);
  assert.equal((await settings('preferences',{},b,'second')).preferences,null);
  assert.equal((await settings('quick',{},b)).status,403);
  assert.equal((await settings('savePreferences',{preferences,revision:2})).status,409);
  assert.equal((await req('first',a,{wa:preferences},3)).status,422);
  const value={key:'essential.story',style:{offsets:{},photoSize:100,banner:'#123456'}};
  assert.equal((await settings('savePreset',{key:'preset:card',value,revision:3})).status,422);
  assert.equal((await settings('savePreset',{key:'preset:story',value,revision:3})).revision,4);
  assert.equal((await req('first',a,library,4)).revision,5);
  const quick=await settings('quick');
  assert.deepEqual(quick.items['preset:story'],value);
  assert.deepEqual(quick.preferences,preferences);
  assert.equal(quick.items.wa,undefined);
  assert.equal((await settings('preferences')).items,undefined);
  assert.equal((await settings('savePreferences',{revision:5,preferences:{...preferences,group:'',channel:'',invite:'off'}})).revision,6);
  assert.equal((await settings('quick')).preferences.invite,'off');
  const fields={price:false,description:true,emoji:false,dividers:true,warranty:false,contact:false,link:true};
  assert.equal((await settings('savePreferences',{revision:6,preferences:{...preferences,fields,tone:'auto'}})).revision,7);
  assert.deepEqual((await settings('quick')).preferences.fields,fields);
  assert.equal((await settings('preferences',{},b,'second')).preferences,null);
  assert.equal((await settings('savePreferences',{revision:7,preferences})).revision,8);
  assert.deepEqual((await settings('preferences')).preferences.fields,fields);
 }finally{await db.stop()}
});
