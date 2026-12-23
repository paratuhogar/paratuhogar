import test from 'node:test';
import assert from 'node:assert/strict';
import {portfolio,validatePlan} from '../supabase/functions/investment-review/portfolio.mjs';
import {renderReview,renderGuest} from '../supabase/functions/investment-review/render.mjs';
import {readPortfolio} from '../supabase/functions/investment-review/source.mjs';
import {createHandler} from '../supabase/functions/investment-review/handler.mjs';

const start='2026-01-01T00:00:00Z';
const plan={people:['<A>','B'], date:'test', lots:[{title:'Test',funds:[3000,3000],shipping:0,
  items:[{name:'Equipo de prueba',title:'Equipo',icon:'sample',id:'x',units:5,cost:1200,price:3000,comm:300,
    wholesale:{price:1800,comm:100},start}]}]};
const order=(n,price,other={})=>({producto:n+'x Equipo de prueba [USD]',fecha:start,estado:'Entregado',
  estado_financiero:'Pendiente',total:n*price+4, costo_mensajeria:4,comision_total:3*n,...other});
const catalog=[{id:'x',precio:25,comision:3,nombre:'Equipo de prueba'}];
const run=(orders,products=catalog)=>portfolio(plan,orders,products);
test('admin and guest apply the same distribution terms to the whole purchase',()=>{
  const copy=structuredClone(plan);
  const lot=copy.lots[0];
  lot.shipping=1234;
  const other={...lot.items[0],id:'y',name:'Otro producto',localOnly:true,units:1};
  lot.items.push(other);
  const live={orders:[order(5,25)],products:catalog};
  for(const render of [renderReview,renderGuest]){
    const html=render(copy,{license:''},0,live);
    assert.match(html,/Condiciones de inversión/);
    assert.match(html,/más del 20 %/);
    assert.match(html,/mayoría de votos/);
    assert.match(html,/no te excluye del último corte/);
    assert.doesNotMatch(html,/partes iguales|se pierde el último|6,17 USD/);
    assert.match(html,/Corte cada 30 días.*5 de 6/);
    assert.match(render(copy,{license:''},0,null),/Corte por confirmar/);
    other.offline=[{date:'2026-01-01',price:2200,comm:0,n:1}];
    assert.match(render(copy,{license:''},0,live),/Corte a los 15 días.*6 de 6/);
    const reserved={...live,orders:[order(5,25,{estado:'Pendiente'})]};
    assert.match(render(copy,{license:''},0,reserved),/Corte cada 30 días.*1 de 6/);
    assert.match(render(copy,{license:''},0,{...live,orders:[...live.orders,order(1,25)]}),/Corte por confirmar/);
    other.offline[0].voided=true;
    assert.match(render(copy,{license:''},0,live),/Corte cada 30 días.*5 de 6/);
  }
});
test('preserves 30 then 25, delivery charge, different commissions and future prices',()=>{
  const sales=[order(2,30),order(1,25,{comision_total:5})];
  const p=run(sales).items[0];
  assert.deepEqual(p.groups.map(g=>[g.n,g.revenue/g.n,g.margin]),[[2,3000,3000],[1,2500,800]]);
  assert.equal(p.deliveredMargin,3800);
  assert.deepEqual(p.scenarios.map(s=>s.margin),[5800,5300,4800]);
  const changed=run(sales,[{...catalog[0],precio:20}]).items[0];
  assert.equal(changed.deliveredMargin,3800);
  assert.equal(changed.scenarios[0].margin,4800);
  assert.equal(run(sales).people[0].profits[0],2320);
  assert.equal(run(sales).people[0].used,3000);
});
test('locks the pending order separately, ignores old orders, flags mixed baskets and overflows',()=>{
  const p=run([order(1,35,{fecha:'2025-12-31T23:59:59Z'}),order(1,25,{estado:'Cancelado'}),
    order(2,30,{estado:'Recogida Almacén'}),order(1,20,{producto:'1x Otro [USD] + 1x Equipo de prueba [USD]'}),
    order(1,20,{total:null}),order(4,25)]).items[0];
  assert.deepEqual([p.sold,p.pending,p.canceled,p.review,p.free],[0,2,1,6,3]);
  assert.equal(p.scenarios[0].margin,6000);
  assert.equal(p.deliveredMargin,0);
  assert.equal(p.closed,false);
});
test('archive needs every unit delivered and reconciled, can reopen, no negative payout',()=>{
  const full=order(5,9,{estado_financiero:'Conciliado_Prov'});
  const data=run([full]);
  assert.equal(data.items[0].closed,true);
  assert.equal(data.items[0].scenarios[0].margin,-3000);
  assert.deepEqual(data.profits,[0,0,0]);
  assert.equal(run([order(5,25)]).items[0].closed,false);
  assert.equal(run([full,order(1,10)]).items[0].closed,false);
  assert.equal(run([order(4,25,{estado_financiero:'Liquidado_Gestor'})]).items[0].closed,false);
  assert.throws(()=>validatePlan({...plan,lots:plan.lots.concat(structuredClone(plan.lots))}));
});
test('private HTML escapes names, distinguishes viewer and fallback, and does not embed sales rows',()=>{
  const snapshot={orders:[order(2,30,{cliente:'PRIVATE_FIELD'})],products:catalog};
  const html=renderReview(plan,{license:''},0,snapshot);
  assert.match(html,/&lt;A&gt; · Tú/);
  assert.match(html,/2 × 30 USD/);
  const one=renderReview(plan,{license:''},0,{orders:[order(1,25),order(1,25,{estado:'Cancelado'})],products:catalog});
  assert.match(one,/1 entregada · 0 en curso/);
  assert.match(one,/1 cancelada y excluida/);
  assert.doesNotMatch(html,/PRIVATE_FIELD|<script|<form|<A>|<iframe|https?:\/\//i);
  const fallback=renderReview(plan,{license:''},null,null);
  assert.match(fallback,/No se pudieron leer/);
  assert.match(fallback,/No figuras/);
  assert.doesNotMatch(fallback,/Historial por precio|0 entregadas/);
});
test('only two bounded GETs with financial columns and fail closed on truncated results',async()=>{
  const urls=[];
  const send=async(url,init)=>{
    assert.equal(init.method,'GET');assert.equal(init.redirect,'error');
    urls.push(url);
    return Response.json(url.pathname.endsWith('productos')?catalog:[order(1,25)]);
  };
  const result=await readPortfolio('https://fixture.invalid','test',plan,send);
  assert.equal(result.orders.length,1);
  assert.equal(urls.length,2);
  assert.equal(urls[1].searchParams.get('limit'),'500');
  assert.match(urls[1].searchParams.get('fecha'),/^gte/);
  assert.doesNotMatch(urls[1].searchParams.get('select'),/cliente|telefono|gestor|direccion|ci,|\*/);
  await assert.rejects(readPortfolio('https://fixture.invalid','test',plan,async u=>Response.json(u.pathname.endsWith('productos')?catalog:Array(500).fill({}))));
});
test('no data queries for anonymous, restricted, expired or check-only callers',async()=>{
  const ids=[1,2,3].map(i=>'00000000-0000-4000-8000-'+String(i).padStart(12,'0'));
  let reads=0;
  const make=(n,expired=false)=>createHandler(async()=>({profile:{id:ids[n],rol:'superadmin',estado:'activo'},expiresAt:new Date(Date.now()+(expired?-10000:10000)).toISOString()}),ids.slice(0,2),async id=>{reads++;assert.equal(id,ids[0]);return 'ok'});
  const req=(query='',token=true)=>new Request('https://fixture.invalid/'+query,{method:'POST',headers:token?{authorization:'Bearer '+'a'.repeat(64)}:{}});
  assert.equal((await make(0)(req('',false))).status,401);
  assert.equal((await make(2)(req())).status,403);
  assert.equal((await make(1,true)(req())).status,401);
  assert.equal((await make(0)(req('?check=1'))).status,200);
  assert.equal(reads,0);
  assert.equal((await make(0)(req())).status,200);
  assert.equal(reads,1);
});
