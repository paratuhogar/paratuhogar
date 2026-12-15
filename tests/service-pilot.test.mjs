import test, {before, after} from 'node:test';
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {readFile} from 'node:fs/promises';
import {fixture} from './fixtures/new-checkout.mjs';
import {createHandler} from '../supabase/functions/secure-data/handler.mjs';
import {startPointsPostgres} from './helpers/points-postgres.cjs';

const id=randomUUID(), token='a'.repeat(64);
const client={name:'Cliente de prueba',phone:'50000000',municipality:'Playa',address:'Calle de prueba'};
const split={service:'climate',task:'both',tons:'1.5',quantity:'1',floor:'2'};
const solar={service:'solar',task:'install',panels:'4',cable:'20',power:'8.5',inverters:'1'};
let pg, gateway;
async function setup(rol='admin',parent_id=null){
  const f=await fixture();
  Object.assign(f.rows.gestores[0],{id,rol,parent_id});
  f.rows.pth_secure_sessions[0].gestor_id=id;
  const db={...f.db,rpc:async(name,args)=>{
    assert.equal(name,'pth_service_pilot');
    const {p_actor_id,p_operation,p_body}=args;
    try{
      const r=await pg.service('select public.pth_service_pilot($1,$2,$3) result',[p_actor_id,p_operation,p_body]);
      return {data:r.rows[0].result,error:null};
    }catch(error){return {data:null,error};}
  }};
  const handler=createHandler({db});
  return async (operation,params={},key=token)=>{
    const r=await handler(new Request('https://example.test',{method:'POST',
      headers:key?{Authorization:'Bearer '+key}:{},body:JSON.stringify({action:'service_pilot',operation,...params})}));
    return {status:r.status,...await r.json()};
  };
}
before(async()=>{
  pg=await startPointsPostgres();
  await pg.query(await readFile(new URL('../supabase/migrations/20261213212150_service_orders_pilot.sql',import.meta.url),'utf8'));
  await pg.query("insert into gestores(id,nombre,rol) values ($1,'Administración Demo','superadmin')",[id]);
  gateway=await setup();
});
after(async()=>{await pg?.stop()});
async function ok(operation,params){
  const result=await gateway(operation,params);
  assert.equal(result.status,200,JSON.stringify(result.error));
  return result.data;
}
const order=(job,revision=1)=>({client,job,revision,key:randomUUID()});

test('no anonymous, staff, child admin, courier or logistics access, even on direct writes',async()=>{
  assert.equal((await gateway('list',{},null)).status,401);
  assert.equal((await gateway('list',{},'b'.repeat(64))).status,401);
  for(const role of ['gestor','logistica','mensajero','subgestor','unknown']){
    const send=await setup(role);
    for(const op of ['list','create','state','rates','commissions','config'])assert.equal((await send(op)).status,403);
  }
  assert.equal((await (await setup('admin','same-name-other'))('list')).status,403);
});
test('all three active administrator roles see pilot rates and no real orders',async()=>{
  for(const role of ['admin','administrador','superadmin']){
    const send=await setup(role);
    assert.equal((await send('config')).data?.rates.panel,3500);
    assert.deepEqual((await send('list')).data?.orders,[]);
  }
});
test('database denies public reads and the RPC also checks the administrator',async()=>{
  for(const role of ['anon','authenticated']){
    const result=await pg.query("select has_function_privilege($1,'public.pth_service_pilot(uuid,text,jsonb)','execute') as access,has_table_privilege($1,'pth_service_pilot.orders','select') as direct",[role]);
    assert.deepEqual(result.rows[0],{access:false,direct:false});
  }
  const other=randomUUID();
  await pg.query("insert into gestores(id,nombre,rol) values ($1,'Logística','logistica')",[other]);
  await assert.rejects(pg.service("select public.pth_service_pilot($1,'list','{}')",[other]),{code:'42501'});
  await pg.query("update gestores set activo=false where id=$1",[id]);
  try{assert.equal((await gateway('config')).status,403)}finally{await pg.query("update gestores set activo=true where id=$1",[id]);}
});
test('the server computes each climate tariff in cents, including quantity and combined visits',async()=>{
  for(const [tons,install,remove] of [['1',2000,1000],['1.5',3000,1500],['2',4000,2000]]){
    for(const [task,amount] of [['install',install],['remove',remove],['both',install+remove],['maintenance',install],['diagnosis',500],['repair',null]]){
      const result=await ok('create',order({...split,task,tons,quantity:'2'}));
      assert.equal(result.estimate.total,amount===null?null:amount*2);
      assert.equal(result.author,'Administración Demo');
    }
  }
});
test('solar ranges stay visible and only additional inverters incur the supplement',async()=>{
  for(const [power,total] of [['3',30000],['5',15000],['6',15000],['8.5',35000],['10',35000],['11',15000],['12',15000],['13',40000],['',15000]]){
    const result=await ok('create',order({...solar,power}));
    assert.equal(result.estimate.total,total);
    assert.ok(result.estimate.pending.length);
    assert.equal(result.estimate.lines.length,3);
    if(total===15000)assert.equal(result.estimate.lines.at(-1).amount,null);
  }
  assert.equal((await ok('create',order({...solar,inverters:'2'}))).estimate.total,40000);
  for(const [count,total] of [['1',29000],['2',34000],['3',39000]]){
    const {estimate}=await ok('create',order({...solar,cable:'',power:'3',inverters:count}));
    assert.equal(estimate.total,total);
    assert.equal(estimate.lines[1].amount,15000);
    if(count!=='1')assert.equal(estimate.lines[2].amount,5000*(Number(count)-1));
  }
  assert.equal((await ok('create',order({...solar,cable:'0.29'}))).estimate.total,34015,'round half a cent up');
  assert.equal((await ok('create',order({service:'solar',task:'install'}))).estimate.total,null);
  assert.equal((await ok('create',order({service:'solar',task:'maintenance',recurring:'yes'}))).estimate.total,5000);
  for(const task of ['survey','review'])assert.equal((await ok('create',order({service:'solar',task}))).estimate.total,null);
});
test('freight requires both addresses and goods and never borrows product shipping prices',async()=>{
  const job={service:'delivery',task:'freight',origin:'Origen',goods:'Bulto',weight:'11.5',distance:'4'};
  const saved=await ok('create',order(job));
  assert.equal(saved.estimate.total,null);
  assert.equal(saved.job.weight,'11.5');
  for(const field of ['goods','origin'])assert.equal((await gateway('create',order({...job,[field]:''}))).status,400);
});
test('cannot inject a seller, price, old order or invalid data',async()=>{
  const valid=order(split);
  for(const body of [{...valid,author:'Otro'},{...valid,total:1},{...valid,client:{...client,phone:'xx'}},
    {...valid,client:{...client,date:'2027-02-30'}},order({...split,quantity:'-1'}),order({...split,tons:'3'}),
    order({...solar,cable:'2e2'}),order({...solar,panels:'1.5'}),order({...solar,panels:'1000000000000'}),
    order({...split,task:'unknown'}),order({...split,other:'bad'}),order({service:'__proto__'})])
    assert.equal((await gateway('create',body)).status,400,JSON.stringify(body));
  assert.equal((await gateway('query',{table:'pedidos'})).status,400);
});
test('duplicate submissions return one order, changes are versioned, seller and quote remain intact',async()=>{
  const body=order(split);
  const [first,again]=await Promise.all([ok('create',body),ok('create',body)]);
  assert.equal(first.id,again.id);
  assert.equal((await gateway('create',{...body,job:{...split,quantity:'3'}})).status,409);
  assert.equal((await gateway('state',{id:first.id,revision:1,state:'done'})).status,400);
  const step={id:first.id,revision:1,state:'review'};
  const reviewed=await ok('state',step);
  assert.equal(reviewed.state,'review');
  assert.equal((await gateway('state',step)).status,409);
  assert.equal((await gateway('state',{...step,revision:2,state:'quoted'})).status,400);
  const quoted=await ok('state',{...step,revision:2,state:'quoted',price:5400});
  assert.equal(quoted.price,5400);
  assert.equal(quoted.estimate.total,4500);
  let row=quoted;
  for(const state of ['scheduled','done'])row=await ok('state',{id:first.id,revision:row.revision,state});
  assert.equal(row.price,5400);
  assert.equal((await gateway('state',{...step,revision:row.revision,state:'cancelled'})).status,400);
});
test('rate conflicts require a fresh review, old order remains visible and unchanged',async()=>{
  const original=await ok('config');
  const saved=await ok('create',order(solar));
  for(const panel of [0,-1,1.01,1e12,'3500'])assert.equal((await gateway('rates',{revision:1,rates:{...original.rates,panel}})).status,400);
  const change={revision:1,rates:{...original.rates,panel:4000}};
  assert.equal((await ok('rates',change)).revision,2);
  assert.equal((await gateway('rates',change)).status,409);
  assert.equal((await gateway('create',order(solar))).status,409);
  assert.equal((await ok('create',order(solar,2))).estimate.total,37000);
  const list=await ok('list');
  assert.equal(list.orders.find(row=>row.id===saved.id).estimate.total,35000);
  assert.equal((await pg.query('select count(*) from pedidos')).rows[0].count,'0');
});

test('commission settings default to empty, stay separate from orders and can be cleared',async()=>{
  const config=await ok('config');
  assert.deepEqual(config.commissions,{});
  const revision=config.commissionRevision;
  const save=commissions=>gateway('commissions',{revision,commissions});
  for(const bad of [null,[],{madeUp:{}},{'solar.fake':{type:'fixed',value:55}},...[
    null,{type:'fixed',value:0},{type:'percent',value:10001},{type:'fixed',value:0.5},
    {type:'invalid',value:120},{type:'percent',value:'30'},{type:'fixed',value:200,enabled:true}
  ].map(v=>({'solar.install':v}))])assert.equal((await save(bad)).status,400);
  const rules={'solar.install':{type:'percent',value:143},'climate.both':{type:'fixed',value:123}};
  const written=await ok('commissions',{revision,commissions:rules});
  assert.deepEqual(written.commissions,rules);
  assert.equal((await save({})).status,409);
  const fresh=await ok('config');
  assert.deepEqual(fresh.commissions,rules);
  assert.equal(fresh.revision,config.revision);
  let item=await ok('create',order(split,config.revision));
  assert.equal(item.estimate.total,4500);
  item=await ok('state',{id:item.id,state:'quoted',revision:item.revision,price:4500});
  for(const state of ['scheduled','done'])item=await ok('state',{id:item.id,revision:item.revision,state});
  assert.doesNotMatch(JSON.stringify(item),/commission|comisi[oó]n/i);
  assert.equal((await pg.query('select count(*) from pedidos')).rows[0].count,'0');
  await ok('commissions',{revision:written.commissionRevision,commissions:{}});
  assert.deepEqual((await ok('config')).commissions,{});
});

test('optional rates start empty and clearing them restores manual quotes',async()=>{
  const cfg=await ok('config');
  const optional={repair:321,survey:101,review:202,delivery:310,kg:20,km:15};
  for(const key of Object.keys(optional))assert.equal(cfg.rates[key],undefined);
  for(const value of [-1,0,'5',0.1])assert.equal((await gateway('rates',{revision:cfg.revision,rates:{...cfg.rates,repair:value}})).status,400);
  const {revision}=await ok('rates',{revision:cfg.revision,rates:{...cfg.rates,...optional}});
  const freight={service:'delivery',task:'freight',origin:'Origen',goods:'Caja',weight:'2.5',distance:'4'};
  for(const [job,total] of [[{...split,task:'repair',quantity:'2'},642],[{...solar,task:'survey',cable:undefined},101],[{service:'solar',task:'review'},202],[freight,420]]){
    assert.equal((await ok('create',order(job,revision))).estimate.total,total);
  }
  const restored=await ok('rates',{revision,rates:cfg.rates});
  assert.equal((await ok('create',order(freight,restored.revision))).estimate.total,null);
});

test('solar supplement and missing power bands can be set in administration',async()=>{
  const {rates,revision}=await ok('config');
  const changed=await ok('rates',{revision,rates:{...rates,inverterExtra:3700,band5to6:17500,band10to12:22000}});
  for(const [power,base] of [['5',17500],['6',17500],['10.1',22000],['12',22000],['12.5',25000]]){
    const result=await ok('create',order({service:'solar',task:'install',inverters:'3',power},changed.revision));
    assert.equal(result.estimate.total,base+7400);
    assert.equal(result.estimate.lines[0].amount,base);
  }
});

test('refrigeration has its own maintenance price and no split capacity',async()=>{
  const job={service:'climate',task:'maintenance',equipment:'fridge',applianceModel:'Modelo X',quantity:'2'};
  const config=await ok('config');
  assert.equal((await ok('create',order(job,config.revision))).estimate.total,null);
  const {revision}=await ok('rates',{revision:config.revision,rates:{...config.rates,coldMaintenance:1450}});
  for(const equipment of ['freezer','fridge','chest','other']){
    const saved=await ok('create',order({...job,equipment},revision));
    assert.equal(saved.estimate.total,2900);
    assert.equal(saved.job.applianceModel,'Modelo X');
    assert.equal((await ok('create',order({...job,equipment,task:'diagnosis'},revision))).estimate.total,config.rates.diagnosis*2);
  }
  for(const bad of [{equipment:'fake'},{tons:'1'},{task:'install'},{equipment:'split'}])
    assert.equal((await gateway('create',order({...job,...bad},revision))).status,400);
});

test('battery prices use the capacity of each unit and days are derived only on the server',async()=>{
  const cfg=await ok('config');
  const save=extra=>gateway('rates',{revision:cfg.revision,rates:{...cfg.rates,...extra}});
  for(const invalid of [{batteryMax1:500},{batteryPrice1:1900},{batteryMax1:600,batteryPrice1:1200,batteryMax2:500,batteryPrice2:1500},
    {batteryMax1:100001,batteryPrice1:100},{invertersPerDay:0},{panelsPerDay:0.5},{batteriesPerDay:1001}]){
    assert.equal((await save(invalid)).status,400);
  }
  const {data:config}=await save({batteryMax1:512,batteryPrice1:2000,batteryMax2:1600,batteryPrice2:3400,
    panelsPerDay:9,invertersPerDay:1,batteriesPerDay:2});
  const job={...solar,panels:'18',power:'3',batteries:'2',capacity:'5.12',cable:'0'};
  const quote=async patch=>(await ok('create',order({...job,...patch},config.revision))).estimate;
  const result=await quote({});
  assert.deepEqual(result.schedule,{panelDays:2,equipmentDays:1,days:3});
  assert.equal(result.lines.at(-1).amount,4000);
  assert.equal((await quote({capacity:'5.13'})).lines.at(-1).amount,6800);
  assert.equal((await quote({capacity:'16'})).lines.at(-1).amount,6800);
  assert.equal((await quote({capacity:'16.01'})).lines.at(-1).amount,null);
  assert.equal((await quote({capacity:''})).lines.at(-1).amount,null);
  assert.equal((await quote({panels:'19',inverters:'2',batteries:'3'})).schedule.days,5);
  assert.equal((await quote({batteries:'5'})).schedule.days,5);
  for(const invalid of [{days:'3'},{capacity:'-1'},{batteries:'0'},{batteries:'0.5'},{capacity:'5.123'}])
    assert.equal((await gateway('create',order({...job,...invalid},config.revision))).status,400);
});
