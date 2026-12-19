const {test}=require('node:test');
const assert=require('node:assert/strict');
const {randomUUID,createHash}=require('node:crypto');
const fs=require('node:fs');
const path=require('node:path');
const {startPointsPostgres}=require('./helpers/points-postgres.cjs');

test('only verified referral receipts convert, once per checkout, isolated by owner and publication',async()=>{
 const db=await startPointsPostgres();
 try{
  const dir=path.resolve(__dirname,'../supabase/migrations');
  await db.query(fs.readFileSync(path.join(dir,fs.readdirSync(dir).find(f=>f.endsWith('_studio_insights.sql'))),'utf8'));
  const owner=randomUUID(),other=randomUUID(),product=randomUUID(),visit=randomUUID();
  await db.query('update pth_points.config set enabled=true,started_at=clock_timestamp()');
  await db.query("insert into gestores(id,nombre) values($1,'Vendedor'),($2,'Otro')",[owner,other]);
  await db.query("insert into productos(id,nombre,\"tamaño_envio\") values($1,'Equipo','Mediano')",[product]);
  for (const role of ['anon','authenticated']) {
   const q=await db.query("select has_function_privilege($1,'public.studio_stats_v1(uuid)','execute') as read,has_function_privilege($1,'public.studio_event_v1(uuid,text,uuid,text,text[])','execute') as write,has_schema_privilege($1,'pth_studio','usage') as usage",[role]);
   assert.deepEqual(q.rows[0],{read:false,write:false,usage:false});
  }
  const event=(v=visit,proofs=[],name='Equipo',actor=owner,slug='abc1234')=>db.service('select public.studio_event_v1($1,$2,$3,$4,$5)',[actor,slug,v,name,proofs]);
  const stats=async(actor=owner)=>(await db.service('select * from public.studio_stats_v1($1)',[actor])).rows;
  await event();await event();
  assert.equal((await stats())[0].visits,'1');
  assert.deepEqual(await stats(other),[]);
  const id=randomUUID(),token='pthn2.1795348800000.p.1.'+randomUUID()+'.actor.payload.providers.signature';
  const row={id,submission_token:token,proveedor:'REF',cliente:'Prueba',telefono:'55555555',ci:'11111111111',direccion:'Test',municipio:'Test',producto:'Equipo',total:100,costo_mensajeria:0,comision_total:10,estado:'Pendiente',gestor:'Vendedor',origen:'Manual (Panel)'};
  const capture={pedido_id:id,beneficiary_id:owner,sales_channel:'referral_link',lines:[{producto_id:product,cantidad:1}]};
  const receipts=(await db.service('select public.pth_insert_checkout_points($1,$2,$3) value',['pedidos',JSON.stringify([row]),JSON.stringify([capture])])).rows[0].value;
  const proof=v=>[createHash('sha256').update(v+':'+receipts[0].orden_dia).digest('hex')];
  const second=randomUUID(),third=randomUUID();
  await event(second,proof(second),'Otro equipo',owner,'no12345');
  await event(third,proof(third),'Equipo',other,'bad1234');
  await event(visit,['a'.repeat(64)]);
  assert.ok([...(await stats()),...(await stats(other))].every(s=>s.orders==='0'));
  await event(visit,proof(visit));await event(visit,proof(visit));
  const again=randomUUID();await event(again,proof(again));
  const result=(await stats()).find(s=>s.slug==='abc1234');
  assert.equal(result.visits,'2');assert.equal(result.orders,'1');assert.equal(result.conversions,'1');
  assert.equal((await db.query('select count(*) from pth_points.captures')).rows[0].count,'1');
 }finally{await db.stop();}
});
