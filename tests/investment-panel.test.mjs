import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {PGlite} from '@electric-sql/pglite';
import {editPlan,guestIndex} from '../supabase/functions/investment-review/panel.mjs';
import {investmentService} from '../supabase/functions/investment-review/service.mjs';
import {portfolio} from '../supabase/functions/investment-review/portfolio.mjs';
import {createHandler} from '../supabase/functions/investment-review/handler.mjs';
import {ledger} from '../supabase/functions/investment-review/ledger.mjs';
const base={people:['Persona Uno','Otra Persona'],date:'test',lots:[
  {title:'Compra',shipping:null,funds:[5000,2500],items:[{name:'Ejemplo',title:'Ejemplo',id:'abc',icon:'logo',cost:1200,price:2500,comm:300,units:5,start:'2026-01-01T05:00:00Z'}]},
  {title:'Exclusivo',shipping:null,funds:[0,2000],items:[{name:'Otro',title:'Otro',id:'def',icon:'logo',cost:1200,price:2500,comm:300,units:2,start:'2026-01-01T05:00:00Z'}]}]};
const snap={products:[],orders:[{estado:'Entregado',fecha:'2026-01-05T06:00:00Z',producto:'1x Ejemplo [USD]',comision_total:3,total:30,costo_mensajeria:0}]};
const retail={op:'retail',n:2,date:'2026-01-05',price:2500,comm:100,confirmed:true,lot:0,item:0};
const now=new Date('2026-02-01T08:00:00Z');
const stats=plan=>portfolio(plan,snap.orders,[]).items[0];
test('offline price and web price stay distinct, prevent overselling and void only once',async()=>{
  const {plan}=await editPlan(base,retail,snap,now);
  const item=stats(plan);
  assert.deepEqual([item.sold,item.free,item.physical,item.groups.length,item.deliveredMargin],[3,2,2,2,3900]);
  for(const patch of [{n:3},{n:0},{n:1.5},{date:'2026-02-30'},{price:-10},{confirmed:false},{date:'2025-12-01'}])
    await assert.rejects(editPlan(plan,{...retail,...patch},snap,now));
  await assert.rejects(editPlan(plan,retail,null,now));
  const cancel={op:'void',lot:0,item:0,sale:0,reason:'Duplicado'};
  const result=await editPlan(plan,cancel,snap,now);
  assert.equal(stats(result.plan).free,4);
  assert.equal(stats(result.plan).deliveredMargin,1500);
  await assert.rejects(editPlan(result.plan,cancel,snap,now));
});
test('new lot, contributions, private product, first sale and preservation of old amounts',async()=>{
  const body={op:'product',lot:-1,lotTitle:'Nueva',item:-1,title:'Unidad',cost:1200,price:2500,comm:100,units:4,start:'2026-01-03'};
  const {plan}=await editPlan(base,body,snap,now);
  assert.equal(plan.lots[2].items[0].localOnly,true);
  assert.deepEqual(portfolio(plan,[],[]).lots[2].scenarios.map(s=>s.pool),[0,0,0]);
  const funds={op:'funds',lot:2,title:'Nueva',shipping:null,funds:[300,0],newPerson:'C',amount:4500};
  const updated=(await editPlan(plan,funds,snap,now)).plan;
  assert.deepEqual(updated.lots.map(l=>l.funds),[[5000,2500,0],[0,2000,0],[300,0,4500]]);
  const sold=(await editPlan(updated,{...retail,lot:2},snap,now)).plan;
  assert.equal(portfolio(sold,[],[]).items[2].physical,2);
  await assert.rejects(editPlan(sold,{...body,lot:2,item:0,units:1},snap,now));
  await assert.rejects(editPlan(plan,{...funds,newPerson:'persona uno'},snap,now));
});
test('guest code expires and revokes, does not leak other participants, purchases, admin data or credentials',async()=>{
  let current={plan:base,revision:0};
  const store={load:async()=>current,save:async(revision,plan)=>{current={plan,revision:revision+1}}};
  const api=investmentService(base,{license:''},store,async()=>snap);
  const body={op:'issue',revision:0,person:0};
  const {code}=await api.apply('admin',body,Infinity);
  assert(!JSON.stringify(current).includes(code));
  await assert.rejects(api.apply('admin',body,Infinity),e=>e.status===409);
  const view=await api.guest(code);
  assert.match(view.documentHTML,/Persona Uno/);
  assert.doesNotMatch(view.documentHTML,/Otra Persona|Exclusivo|<script|<form|Bóveda/);
  assert(!JSON.stringify(view).includes(code));
  assert.equal(view.panel,undefined);
  assert.equal(await guestIndex(current.plan,code,new Date(Date.now()+31*86400000)),-1);
  await api.apply('admin',{...body,op:'revoke',revision:1},Infinity);
  assert.equal(await api.guest(code),null);
});
test('an invited guest or unrelated superadmin cannot invoke write actions',async()=>{
  const ids=[1,2,3].map(x=>'00000000-0000-4000-8000-'+String(x).padStart(12,'0'));
  let writes=0;
  const api={apply:async()=>{writes++;return {revision:1};},guest:async()=>({documentHTML:'guest'})};
  const make=i=>createHandler(async()=>({profile:{id:ids[i],estado:'activo',rol:'superadmin'},expiresAt:new Date(Date.now()+60000).toISOString()}),ids.slice(0,2),'test',api);
  const req=(query,body,auth='Bearer '+'a'.repeat(64))=>new Request('https://example.test/?'+query,{method:'POST',headers:{authorization:auth,'content-type':'application/json'},body:JSON.stringify(body)});
  assert.equal((await make(2)(req('panel=1',retail))).status,403);
  assert.equal((await make(1)(req('panel=1',retail,'inv-'+'a'.repeat(32)))).status,401);
  assert.equal((await make(1)(req('consulta=1&panel=1',retail))).status,403);
  assert.equal((await make(1)(req('consulta=1',{code:'inv-'+'f'.repeat(32)},''))).status,200);
  assert.equal(writes,0);
  assert.equal((await make(1)(req('panel=1',retail))).status,200);
  assert.equal(writes,1);
});
test('single revision read, append-only conflict and no public database privileges',async()=>{
  const seen=[];
  const store=ledger('https://example.invalid','private',async(url,options)=>{
    seen.push(options.method);return options.method==='GET'?Response.json([]):new Response(null,{status:409});
  });
  assert.equal((await store.load(base)).revision,0);
  await assert.rejects(store.save(0,base,'x','funds'),e=>e.status===409);
  assert.deepEqual(seen,['GET','POST']);
  const db=new PGlite();
  try{
    await db.exec('create role anon; create role authenticated; create role service_role bypassrls;');
    await db.exec(readFileSync(new URL('../supabase/migrations/20261223132527_investment_panel_revisions.sql',import.meta.url),'utf8'));
    await db.exec(readFileSync(new URL('../supabase/migrations/20261223133504_investment_panel_block_direct_clients.sql',import.meta.url),'utf8'));
    const sql="insert into public.pth_investment_revisions(revision,actor_id,operation,plan) values (1,'00000000-0000-4000-8000-000000000001','funds','{\"lots\":[]}')";
    await db.exec('set role service_role;'+sql);
    await assert.rejects(db.exec(sql),e=>e.code==='23505');
    await assert.rejects(db.exec('delete from public.pth_investment_revisions'),e=>e.code==='42501');
    for(const role of ['anon','authenticated']){
      await db.exec('set role '+role);
      await assert.rejects(db.exec('select * from public.pth_investment_revisions'),e=>e.code==='42501');
    }
  } finally{await db.close();}
});
