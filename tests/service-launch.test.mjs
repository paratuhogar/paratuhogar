import test,{before,after} from 'node:test';
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {startPointsPostgres} from './helpers/points-postgres.cjs';
import {setupServices,serviceRPC} from './helpers/service-launch.mjs';
import {servicePilot} from '../supabase/functions/secure-data/service-pilot.mjs';

let pg;
const user=rol=>({rol,id:randomUUID(),estado:'activo'});
const owner=user('superadmin'),staff=user('admin'),seller=user('gestor'),other=user('gestor');
const climateZone={municipio:'Playa',localidad:'Atabey',precio_mediano:5};
const request=async(actor,operation,params={})=>(await servicePilot({rpc:serviceRPC(pg),
  from:()=>({select:()=>({order:async()=>({data:[climateZone]})})})},{operation,...params},actor)).data;
const sample=()=>({key:randomUUID(),revision:1,launchRevision:1,job:{service:'climate',task:'install',tons:'1',quantity:'1'},
  client:{name:'Prueba',address:'Prueba',municipality:'Playa',locality:'Atabey',phone:'50000000'}});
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
  await assert.rejects(request(owner,'submit',sample()),conflict);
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
  assert.equal(a.estimate.total,2500);
  assert.equal(a.estimate.lines.find(l=>l.kind==='travel').amount,500);
  for(const locality of ['', 'Miramar'])await assert.rejects(request(seller,'submit',{...input,key:randomUUID(),client:{...input.client,locality}}),{status:400});
  await assert.rejects(request(seller,'submit',{...input,key:randomUUID(),expectedTotal:2000}),conflict);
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

test('admins sell as themselves, while customer receipts never earn or expose a commission',async()=>{
  const otherOrders=await request(other,'queue');
  const job='climate.install';
  const draft=await request(owner,'config');
  const policy={type:'percent',value:5000};
  const saved=await request(owner,'commissions',{revision:draft.commissionRevision,commissions:{[job]:policy}});
  const prior=await request(owner,'publication');
  await request(owner,'publish',{revision:prior.launchRevision,commissionRevision:saved.commissionRevision,rateRevision:draft.revision});
  const catalog=await request(null,'public_catalog');
  assert.deepEqual(catalog.published,{[job]:true});
  assert.equal(catalog.zones[0].daily,500);
  assert.deepEqual(catalog.rates,{install1:2000,'install1.5':3000,install2:4000});
  const data={...sample(),launchRevision:catalog.launchRevision};
  data.job.quantity='2';
  for(const op of ['queue','mine','portal','config','withdraw','progress','submit','publish'])
    await assert.rejects(request(null,op,data),{status:401});
  await assert.rejects(request(null,'direct',{...data,job:{...data.job,task:'both'}}),conflict);
  for(const extra of [{rule:policy},{actor_id:staff.id},{originHash:'fake'},{estimate:{total:7}},{source:'seller'}])
    await assert.rejects(request(null,'direct',{...data,...extra}),{status:400});
  const sale=await request(owner,'submit',data);
  assert.deepEqual(sale.rule,policy);
  assert.equal(sale.author,owner.id);
  assert.equal(sale.estimate.total,4500);
  await assert.rejects(request(null,'direct',data),conflict);
  await assert.rejects(request(staff,'submit',data),conflict);
  const direct={...data,key:randomUUID()};
  const [receipt,retry]=await Promise.all([request(null,'direct',direct),request(null,'direct',direct)]);
  assert.deepEqual(receipt,retry);
  assert.deepEqual(Object.keys(receipt).sort(),['created_at','estimate','id','source','state']);
  assert.equal(receipt.source,'customer');
  assert.equal(receipt.estimate.total,4500);
  assert.doesNotMatch(JSON.stringify(receipt.estimate),/travel|transporte|traslado/i);
  assert.equal(receipt.estimate.lines.reduce((n,l)=>n+l.amount,0),4500);
  assert.equal(receipt.estimate.lines.length,1);
  await assert.rejects(request(null,'direct',{...direct,key:randomUUID(),expectedTotal:4000}),conflict);
  await assert.rejects(request(null,'direct',{...direct,client:{...direct.client,name:'Otra persona'}}),conflict);
  await assert.rejects(request(seller,'submit',direct),conflict);
  const all=(await request(staff,'queue')).orders;
  const customer=all.find(o=>o.id===receipt.id);
  assert.equal(customer.rule,null);
  assert.equal(customer.author,'Cliente directo');
  assert.ok(!('origin_hash' in customer));
  assert.deepEqual((await request(owner,'mine')).orders.map(o=>o.id),[sale.id]);
  assert.equal((await request(staff,'mine')).orders.length,0);
  assert.deepEqual(await request(other,'queue'),otherOrders);
  const close=async row=>{
    const update=(state,fields)=>request(staff,'progress',{id:row.id,revision:row.revision,state,...fields});
    row=await update('quoted',{price:5000});
    row=await update('scheduled');
    return update('done',{collected:5000});
  };
  const directDone=await close(customer);
  assert.equal(directDone.earned,null);
  assert.ok(directDone.collected_at);
  const completed=await close(sale);
  assert.equal(completed.earned,2500);
  assert.equal((await request(owner,'mine')).available,2500);
  const collect=(actor,row)=>request(actor,'withdraw',{id:row.id,revision:row.revision,method:'efectivo_usd'});
  await assert.rejects(collect(staff,completed),conflict);
  await assert.rejects(collect(owner,directDone),conflict);
  assert.ok((await collect(owner,completed)).requested);
  assert.equal((await request(owner,'mine')).available,0);
  await assert.rejects(collect(owner,completed),conflict);
  for(let i=0;i<4;i++)await request(null,'direct',{...direct,key:randomUUID()});
  await assert.rejects(request(null,'direct',{...direct,key:randomUUID(),client:{...direct.client,phone:'+53 5000-0000'}}),{status:429});
  assert.equal((await request(null,'direct',direct)).id,receipt.id);
  await request(owner,'pause',{revision:catalog.launchRevision});
  assert.deepEqual((await request(null,'public_catalog')).rates,{});
  await assert.rejects(request(null,'direct',{...direct,key:randomUUID()}),conflict);
  await assert.rejects(request(owner,'submit',{...data,key:randomUUID()}),conflict);
});

test('published solar uses medium delivery by locality on the server and returns an inclusive public quote',async()=>{
  const config=await request(owner,'config');
  const rules=await request(owner,'commissions',{revision:config.commissionRevision,commissions:{'solar.install':rule}});
  const before=await request(owner,'publication');
  const live=await request(owner,'publish',{revision:before.launchRevision,commissionRevision:rules.commissionRevision,rateRevision:config.revision});
  const zone=(municipio,localidad,precio_mediano)=>({municipio,localidad,precio_mediano});
  const prices=[zone('Diez de Octubre','Lawton','6'),zone('Diez de Octubre','Mónaco',6),zone('Playa','Atabey',5),zone('Playa','Miramar',9)];
  const db={rpc:serviceRPC(pg),from(table){
    assert.equal(table,'tarifas_mensajeria');
    return {select(columns){assert.equal(columns,'municipio,localidad,precio_mediano');return {order:async()=>({data:prices})}}};
  }};
  const call=async(actor,operation,data={})=>(await servicePilot(db,{operation,...data},actor)).data;
  const catalog=await call(null,'public_catalog');
  assert.equal(catalog.zones.length,4);
  assert.ok(!('coldMaintenance' in catalog.rates));
  const input={...sample(),revision:config.revision,launchRevision:live.launchRevision,
    job:{service:'solar',task:'install',panels:'18',power:'3',inverters:'1',batteries:'1',capacity:'5.12'},
    client:{...sample().client,phone:'50000001',municipality:'10 de octubre',locality:'lawton'},expectedTotal:79800};
  const direct=await call(null,'direct',input);
  for(const panels of ['', '0']){
    const inverter=await call(seller,'submit',{...input,key:randomUUID(),expectedTotal:config.rates.small+600,
      job:{service:'solar',task:'install',panels,inverters:'1',power:'3',batteries:'0'}});
    assert.equal(inverter.estimate.schedule.days,1);
    assert.equal(inverter.estimate.lines.find(l=>l.kind==='travel').amount,600);
    assert.equal(inverter.estimate.pending.includes('Cantidad de paneles'),!panels);
    const battery=await call(seller,'submit',{...input,key:randomUUID(),expectedTotal:undefined,
      job:{service:'solar',task:'install',panels,inverters:'0',batteries:'1',capacity:'5',cable:'5'}});
    assert.equal(battery.estimate.schedule.days,1);
    assert.equal(battery.estimate.lines.find(l=>l.kind==='travel').amount,600);
    assert.doesNotMatch(JSON.stringify(battery.estimate),/inversor|paneles/i);
  }
  assert.equal(direct.estimate.schedule.days,3);
  assert.equal(direct.estimate.total,79800);
  assert.equal(direct.estimate.lines.reduce((n,l)=>n+(l.amount??0),0),79800);
  assert.doesNotMatch(JSON.stringify(direct),/transporte|travel|comisi[oó]n/i);
  const internal=(await request(owner,'queue')).orders.find(r=>r.id===direct.id);
  assert.equal(internal.estimate.lines.find(l=>l.kind==='travel').amount,1800);
  assert.equal(internal.estimate.total,direct.estimate.total);
  const submit=(client,expectedTotal)=>call(seller,'submit',{...input,key:randomUUID(),client:{...input.client,...client},expectedTotal});
  const playa=await submit({municipality:'Playa',locality:'miramar'},80700);
  assert.equal(playa.estimate.lines.at(-1).amount,2700);
  assert.equal(playa.client.locality,'Miramar');
  assert.equal(internal.client.municipality,'Diez de Octubre');
  assert.equal(internal.client.locality,'Lawton');
  assert.equal(internal.client.date,undefined);
  for(const invalid of [{municipality:'Playa'}, {municipality:'Otro'}, {locality:''}, {locality:'Miramar'}, {date:'2027-01-05'}])
    await assert.rejects(submit(invalid,79800),{status:400});
  await assert.rejects(call(null,'direct',{...input,key:randomUUID(),client:{...input.client,locality:'Atabey'}}),{status:400});
  prices[0].precio_mediano=prices[1].precio_mediano=5;
  await assert.rejects(submit({},79800),conflict);
  assert.equal((await submit({},79500)).estimate.lines.at(-1).amount,1500);
  assert.equal((await request(owner,'queue')).orders.find(r=>r.id===direct.id).estimate.total,79800);
  await request(owner,'pause',{revision:live.launchRevision});
});
