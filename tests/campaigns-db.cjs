const {test}=require('node:test');
const assert=require('node:assert/strict');
const {randomUUID,createHash}=require('node:crypto');
const {readFileSync}=require('node:fs');
const {startPointsPostgres}=require('./helpers/points-postgres.cjs');
const api=import('../supabase/functions/sales-hub/handler.mjs');
const owner=randomUUID(),child=randomUUID(),admin=randomUUID(),product=randomUUID();
const input={op:'campaign-create',title:' Enero  en casa ',channel:'estado',items:[{id:product,name:'Café & té'}]};

test('rebuilds links for the verified session, rejecting foreign URLs and unknown channels',async()=>{
 const {normalize,createHandler}=await api;
 const {destination}=await import('../js/campaigns.mjs');
 const item={id:product,nombre:'Café & té'};
 const pick=url=>destination(url,[item],async()=>({url:'https://paratuhogar.org/?ref=foreign&search=Caf%C3%A9+%26+t%C3%A9'}),()=>'/producto/cafe/');
 assert.equal(await pick('https://paratuhogar.org/producto/cafe?ref=foreign'),item);
 assert.equal(await pick('https://paratuhogar.org/?s=abc1234'),item);
 for(const url of ['https://paratuhogar.org.invalid/producto/cafe','https://other@paratuhogar.org/producto/cafe','javascript:alert(1)','https://paratuhogar.org/?search=Otro'])await assert.rejects(pick(url));
 for(const invalid of [{channel:'marketplace'},{title:' '},{title:'55555555'},{items:Array(101).fill(item)},{items:[null,null]},{op:'campaign-stats',days:99}])assert.throws(()=>normalize({...input,...invalid}));
 const seen=[];
 const handler=createHandler({session:async t=>t==='Bearer local'?owner:null,call:async(...a)=>{seen.push(a);return {slugs:['abc1234']}}});
 const post=(auth,body)=>handler(new Request('https://example.test',{method:'POST',headers:{authorization:auth,'content-type':'application/json'},body:JSON.stringify(body)}));
 assert.equal((await post('',input)).status,401);
 assert.equal((await post('',{op:'campaign-stats',days:7})).status,401);
 assert.equal((await post('Bearer local',{...input,owner:child,p_actor:child,items:[{...input.items[0],encoded:'evil&ref=bad'}]})).status,200);
 assert.deepEqual(seen,[[owner,{...input,title:'Enero en casa',items:[{...input.items[0],encoded:'Caf%C3%A9+%26+t%C3%A9'}]}]]);
});

test('one checkout per campaign, actual delivered shares only, private by account and period',async()=>{
 const {normalize}=await api,db=await startPointsPostgres();
 try{
  await db.query('create table public.short_links(slug text primary key,gestor text,original_url text);create table public.precios_personalizados(gestor text,producto_id uuid,visible_subgestor boolean)');
  for(const name of ['20261219105555_studio_insights','20261220121623_commercial_store','20270101120000_sales_campaigns'])
   await db.query(readFileSync(__dirname+'/../supabase/migrations/'+name+'.sql','utf8'));
  for(const role of ['anon','authenticated'])assert.deepEqual((await db.query("select has_function_privilege($1,'public.pth_campaign(uuid,jsonb)','execute') as rpc,has_table_privilege($1,'pth_studio.campaign_links','select') as read",[role])).rows[0],{rpc:false,read:false});
  await db.query('update pth_points.config set enabled=true,started_at=clock_timestamp()');
  await db.query("insert into gestores(id,nombre,rol,parent_id) values($1,'Ana','gestor',null),($2,'Eva','subgestor',$1),($3,'A','admin',null)",[owner,child,admin]);
  await db.query('insert into productos(id,nombre,"tamaño_envio") values($1,$2,$3)',[product,input.items[0].name,'Mediano']);
  const call=async(actor,args)=>(await db.service('select public.pth_campaign($1,$2) result',[actor,normalize(args)])).rows[0].result;
  const stats=async(actor,days=30)=>(await call(actor,{op:'campaign-stats',days})).rows;
  const [store]=(await call(owner,{...input,items:[null],channel:'telegram'})).slugs;
  await db.query("insert into precios_personalizados values('Ana',$1,false)",[product]);
  await assert.rejects(call(child,input),/product/);
  await db.query('delete from precios_personalizados');
  for(const actor of [owner,child]){
   const team=actor===child;
   assert.deepEqual(await stats(actor),team?[]:[{title:'Enero en casa',channel:'telegram',slug:store,product:null,visits:0,orders:0,delivered:0,gain:0}]);
   const [slug]=(await call(actor,input)).slugs;
   const dest=(await db.query('select original_url from short_links where slug=$1',[slug])).rows[0].original_url;
   assert.equal(dest,'https://paratuhogar.org/?ref='+actor+'&search=Caf%C3%A9+%26+t%C3%A9&ms='+slug);
   const visit=randomUUID();
   const event=(proofs=[])=>db.service('select public.studio_event_v1($1,$2,$3,$4,$5)',[actor,slug,visit,input.items[0].name,proofs]);
   await event();await event();
   const token='pthn2.1795348800000.p.1.'+randomUUID()+'.actor.payload.providers.signature';
   const rows=['A','B'].map(proveedor=>({id:randomUUID(),submission_token:token,proveedor,cliente:'Test',telefono:'55555555',ci:'11111111111',direccion:'Test',municipio:'Test',producto:'Café & té',total:100,costo_mensajeria:0,comision_total:10,estado:team?'Pendiente Aprobacion':'Pendiente',
    ...(team?{subgestor_id:child,subgestor_nombre:'Eva',parent_gestor_id:owner,parent_gestor_nombre:'Ana',comision_subgestor:3}:{gestor:'Ana',origen:'Manual (Panel)'})}));
   const captures=rows.map(o=>({pedido_id:o.id,beneficiary_id:actor,sales_channel:'referral_link',lines:[{producto_id:product,cantidad:1}]}));
   const receipts=(await db.service('select public.pth_insert_checkout_points($1,$2,$3) value',[team?'pedidos_subgestores':'pedidos',JSON.stringify(rows),JSON.stringify(captures)])).rows[0].value;
   assert.equal(receipts.length,2);
   const proofs=receipts.map(r=>createHash('sha256').update(visit+':'+r.orden_dia).digest('hex'));
   await event(proofs);await event(proofs);
   const check=async(delivered,gain)=>{
    const data=(await stats(actor)).filter(r=>r.channel==='estado');
    assert.deepEqual(data,[{title:'Enero en casa',channel:'estado',slug,product:'Café & té',visits:1,orders:1,delivered,gain}]);
   };
   await check(0,0);
   if(team)for(const row of rows){
    const version=(await db.query('select md5(to_jsonb(s)::text) version from pedidos_subgestores s where id=$1',[row.id])).rows[0].version;
    await db.service("select public.pth_review_subgestor($1,'approve',$2,$3)",[admin,row.id,version]);
   }
   await db.query("update pedidos set estado='Entregado' where submission_token=$1",[token]);
   await check(1,team?6:20);
   await db.query("update pedidos set estado='Cancelado' where id=$1",[rows[0].id]);
   await check(1,team?3:10);
  }
  assert.equal((await stats(owner))[0].gain,10);
  await db.query("update pth_studio.campaign_links set created_at=now()-interval '10 days';update pth_studio.visits set created_at=now()-interval '9 days'");
  assert.deepEqual(await stats(child,7),[]);assert.equal((await stats(child,90))[0].gain,3);
  await db.query('update gestores set activo=false where id=$1',[owner]);
  await assert.rejects(stats(child),/private/);await assert.rejects(call(owner,input),/private/);
 }finally{await db.stop()}
});
