import test,{before,after} from 'node:test';
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {startPointsPostgres} from './helpers/points-postgres.cjs';
import {setupServices,serviceRPC} from './helpers/service-launch.mjs';
import {servicePilot} from '../supabase/functions/secure-data/service-pilot.mjs';

let pg;
const user=rol=>({rol,id:randomUUID(),estado:'activo'});
const owner=user('superadmin'),staff=user('admin'),seller=user('gestor'),other=user('gestor');
const request=async(actor,operation,params={})=>(await servicePilot({rpc:serviceRPC(pg)},{operation,...params},actor)).data;
const sample=()=>({key:randomUUID(),revision:1,launchRevision:1,job:{service:'climate',task:'install',tons:'1',quantity:'1'},
  client:{name:'Prueba',address:'Prueba',municipality:'Playa',phone:'50000000'}});
const launch={revision:1,commissionRevision:1,rateRevision:1};
const rule={type:'percent',value:750};
const denied={status:403},conflict={status:409};
before(async()=>{
  pg=await startPointsPostgres();
  await setupServices(pg);
  for(const actor of [owner,staff,seller,other])
    await pg.query("insert into gestores(id,nombre,rol,password) values($1,$2,$3,'test')",[actor.id,actor.id,actor.rol]);
});
after(async()=>{await pg?.stop()});

test('unpublished services deny orders and hide commission drafts at both boundaries',async()=>{
  for(const role of ['anon','authenticated']){
    const r=await pg.query("select has_function_privilege($1,'public.pth_services(uuid,text,jsonb)','execute') rpc,has_table_privilege($1,'pth_service_pilot.requests','select') direct",[role]);
    assert.deepEqual(r.rows[0],{rpc:false,direct:false});
  }
  for(const actor of [{...seller,parent_id:other.id},{...seller,activo:false},user('logistica')])
    await assert.rejects(request(actor,'queue'),denied);
  for(const op of ['config','publication','publish','pause','progress','list','commissions','state'])
    await assert.rejects(request(seller,op),denied);
  await assert.rejects(request(staff,'publish',launch),denied);
  await assert.rejects(request(owner,'submit',sample()),denied);
  await assert.rejects(request(owner,'publish',launch),{status:422});
  await assert.rejects(request(seller,'submit',sample()),conflict);
  await assert.rejects(pg.service("select public.pth_services($1,'submit',$2)",[seller.id,sample()]),{code:'PT423'});
  await assert.rejects(pg.service("select public.pth_services($1,'publish',$2)",[staff.id,launch]),{code:'42501'});
  const preview=await request(seller,'portal');
  assert.equal(preview.rates.install1,2000);
  assert.deepEqual(preview.published,{});
  assert.ok(!('commissions' in preview));
  assert.equal((await request(staff,'queue')).orders.length,0);
});
test('snapshot survives edits and pause, settlement is private and exactly once',async()=>{
  const changes=await request(staff,'commissions',{revision:1,commissions:{'climate.install':rule}});
  assert.deepEqual((await request(seller,'portal')).published,{});
  await assert.rejects(request(owner,'publish',launch),conflict);
  const live=await request(owner,'publish',{...launch,commissionRevision:changes.commissionRevision});
  assert.deepEqual(live.published,{'climate.install':rule});
  const input=sample();
  await assert.rejects(request(seller,'submit',input),conflict);
  input.launchRevision=live.launchRevision;
  await assert.rejects(request(seller,'submit',{...input,job:{...input.job,task:'remove'}}),conflict);
  await assert.rejects(request(seller,'submit',{...input,rule:{type:'fixed',value:1}}),{status:400});
  const [a,b]=await Promise.all([request(seller,'submit',input),request(seller,'submit',input)]);
  assert.equal(a.id,b.id);
  assert.equal(a.estimate.total,2000);
  assert.equal(a.earned,null);
  assert.deepEqual(a.rule,rule);
  await assert.rejects(request(other,'submit',input),conflict);
  assert.equal((await request(other,'queue')).orders.length,0);
  assert.equal((await request(staff,'queue')).orders.length,1);
  const fixed={type:'fixed',value:123};
  const draft=await request(owner,'commissions',{revision:changes.commissionRevision,commissions:{'climate.install':fixed}});
  assert.deepEqual((await request(seller,'portal')).published['climate.install'],rule);
  const second=await request(owner,'publish',{...launch,revision:live.launchRevision,commissionRevision:draft.commissionRevision});
  const order=await request(other,'submit',{...sample(),launchRevision:second.launchRevision});
  await request(owner,'pause',{revision:second.launchRevision});
  await assert.rejects(request(seller,'submit',{...input,key:randomUUID()}),conflict);
  const step=(item,state,extra={})=>request(staff,'progress',{id:item.id,revision:item.revision,state,...extra});
  const finish=async item=>{
    await assert.rejects(step(item,'done',{collected:3002}),{status:400});
    const quote=await step(item,'quoted',{price:3002});
    const scheduled=await step(quote,'scheduled');
    await assert.rejects(step(scheduled,'done',{collected:3000}),{status:400});
    const done=await step(scheduled,'done',{collected:3002});
    await assert.rejects(step(scheduled,'done',{collected:3002}),conflict);
    return done;
  };
  assert.equal((await finish(order)).earned,123);
  const withdraw=(actor,item)=>request(actor,'withdraw',{id:item.id,revision:item.revision,method:'efectivo_usd'});
  await assert.rejects(withdraw(seller,a),conflict);
  await assert.rejects(step(a,'quoted',{price:1}),/redondea a cero/);
  const done=await finish(a);
  assert.equal(done.earned,225);
  await assert.rejects(withdraw(other,done),conflict);
  const balance=async()=>request(seller,'queue');
  assert.equal((await balance()).available,225);
  // Exercise the Tuesday lock using the actual function body and a different local clock.
  const definition=(await pg.query("select pg_get_functiondef('public.pth_services(uuid,text,jsonb)'::regprocedure) def")).rows[0].def;
  await pg.query(definition.replace('2026-12-09','2026-12-08'));
  try{await assert.rejects(withdraw(seller,done),/martes/);}
  finally{await pg.query(definition);}
  const attempts=await Promise.allSettled([withdraw(seller,done),withdraw(seller,done)]);
  assert.equal(attempts.filter(r=>r.status==='fulfilled').length,1);
  assert.equal((await balance()).available,0);
  const resolve=async status=>{
    const {rows}=await pg.query("select s.id,d.pedido_id,s.importe_usd from solicitudes_cobro s join solicitudes_cobro_detalle d on s.id=d.solicitud_id where s.estado='pendiente' and gestor_id=$1",[seller.id]);
    assert.equal(rows.length,1);
    assert.equal(rows[0].pedido_id,'SRV-'+a.id);
    assert.equal(Number(rows[0].importe_usd),2.25);
    await pg.query("select gestionar_solicitud_cobro_beatriz($1,'test',$2,$3,'Prueba',2.25)",[staff.id,rows[0].id,status]);
  };
  await resolve('rechazado');
  assert.equal((await balance()).available,225);
  await withdraw(seller,(await balance()).orders[0]);
  await resolve('pagado');
  const paid=await balance();
  assert.equal(paid.available,0);
  assert.equal(paid.orders[0].payout,'pagado');
  await assert.rejects(withdraw(seller,paid.orders[0]),conflict);
  assert.equal((await pg.query('select * from pedidos')).rowCount,0);
});
