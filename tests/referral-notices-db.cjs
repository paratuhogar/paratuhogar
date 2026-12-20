const {test}=require('node:test');
const assert=require('node:assert/strict');
const {randomUUID}=require('node:crypto');
const fs=require('node:fs');
const path=require('node:path');
const {startPointsPostgres}=require('./helpers/points-postgres.cjs');

test('verified referral only, grouped by checkout, per-account acknowledgements survive concurrent orders',async()=>{
 const db=await startPointsPostgres();
 try{
  const a=randomUUID(),b=randomUUID(),product=randomUUID();
  await db.query('update pth_points.config set enabled=true,started_at=clock_timestamp()');
  await db.query("insert into gestores(id,nombre) values($1,'Uno'),($2,'Dos')",[a,b]);
  await db.query("insert into productos(id,nombre,\"tamaño_envio\") values($1,'Equipo','Mediano')",[product]);
  const place=async(owner,channel='referral_link',qty=1)=>{
   const token='pthn2.1795348800000.p.1.'+randomUUID()+'.actor.payload.providers.signature';
   const rows=Array.from({length:qty},(_,i)=>({id:randomUUID(),submission_token:token,proveedor:'REF'+i,cliente:'Prueba',
    telefono:'55555555',ci:'11111111111',direccion:'Test',municipio:'Test',producto:'Equipo',total:100,costo_mensajeria:0,
    comision_total:10,estado:'Pendiente',gestor:owner===a?'Uno':'Dos',origen:'Enlace Compartido'}));
   const captures=rows.map(r=>({pedido_id:r.id,beneficiary_id:owner,sales_channel:channel,lines:[{producto_id:product,cantidad:1}]}));
   await db.service('select public.pth_insert_checkout_points($1,$2,$3)',['pedidos',JSON.stringify(rows),JSON.stringify(captures)]);
   return rows.map(r=>r.id);
  };
  await place(a);
  const dir=path.resolve(__dirname,'../supabase/migrations');
  await db.query(fs.readFileSync(path.join(dir,fs.readdirSync(dir).find(f=>f.endsWith('_referral_order_notices.sql'))),'utf8'));
  for (const role of ['anon','authenticated']){
   const r=await db.query("select has_function_privilege($1,'public.referral_order_notices_v1(uuid,uuid[],boolean)','execute') as rpc,has_schema_privilege($1,'pth_order_notices','usage') as private",[role]);
   assert.deepEqual(r.rows[0],{rpc:false,private:false});
  }
  const call=async(owner,seen=[],welcome=false)=>(await db.service('select public.referral_order_notices_v1($1,$2,$3) as notices',[owner,seen,welcome])).rows[0].notices;
  const read=async(owner,seen=[])=>(await call(owner,seen)).purchases;
  assert.equal((await call(a)).welcome,true);
  assert.equal((await call(a,[],true)).welcome,false);
  assert.equal((await call(a)).welcome,false);
  assert.equal((await call(b)).welcome,true);
  await place(a,'manual');await place(a,'direct');
  assert.deepEqual(await read(a),[]);
  const items=await place(a,'referral_link',2),other=await place(b);
  const first=await read(a);assert.equal(first.length,1);assert.deepEqual(first[0].sort(),items.sort());
  assert.deepEqual(await read(b,items),[other]);
  const next=await place(a);
  assert.deepEqual(await read(a,[...items,...other]),[next]);
  assert.deepEqual(await read(a,items),[next]);
  assert.deepEqual(await read(b),[other]);
  await Promise.all([read(a,next),read(a,next)]);
  assert.deepEqual(await read(a),[]);
  const sub=randomUUID();
  await db.query('insert into public.pedidos_subgestores(id,subgestor_id) values($1,$2)',[sub,a]);
  await db.query("insert into pth_points.captures(order_id,original_source,beneficiary_id,request_snapshot,total_points) values($1,'pedidos_subgestores',$2,$3,0)",[sub,a,{sales_channel:'referral_link'}]);
  await db.query('insert into pth_points.earning_state(capture_id) select id from pth_points.captures where order_id=$1',[sub]);
  assert.deepEqual(await read(a),[[sub]]);
  await db.query('delete from public.pedidos_subgestores where id=$1',[sub]);
  assert.deepEqual(await read(a),[]);
 }finally{await db.stop();}
});

test('the notice service checks the session, rejects spoofed accounts and never caches a response',async()=>{
 const {createHandler}=await import('../supabase/functions/order-notices/handler.mjs');
 const owner=randomUUID(),receipt=randomUUID(),seen=[];
 let profile={id:owner,estado:'activo',rol:'gestor'};
 const handler=createHandler({rpc:async(name,args)=>{seen.push({name,args});return {data:{purchases:[[receipt]],welcome:true}};}},async()=>profile);
 const call=(body,auth='Bearer '+'a'.repeat(64),origin='https://paratuhogar.org')=>handler(new Request('https://test.invalid',{method:'POST',headers:{authorization:auth,origin},body:JSON.stringify(body)}));
 assert.equal((await call({seen:[]},'')).status,401);
 assert.equal((await call({seen:[],owner:randomUUID()})).status,400);
 assert.equal((await call({seen:['not-a-receipt']})).status,400);
 assert.equal((await call({seen:[]},undefined,'https://test.invalid')).status,403);
 profile.activo=false;assert.equal((await call({seen:[]})).status,401);
 profile.activo=true;profile.rol='mensajero';assert.equal((await call({seen:[]})).status,401);
 profile.rol='gestor';const response=await call({seen:[receipt]});
 assert.match(response.headers.get('cache-control'),/no-store/);
 assert.deepEqual(await response.json(),{purchases:[[receipt]],welcome:true});
 assert.deepEqual(seen,[{name:'referral_order_notices_v1',args:{p_owner:owner,p_seen:[receipt],p_welcome_seen:false}}]);
});
