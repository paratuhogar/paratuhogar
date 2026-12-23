const {test}=require('node:test');
const assert=require('node:assert/strict');
const {advanced,dayOf,linesOf,indexOrders,summarize,recommend,timeline}=require('../js/gestor-results.js');

const today=dayOf('2026-12-23');
const catalog=['A','B','C'].map((nombre,i)=>({nombre,disponible:i!==2?'SI':'NO'}));
const opts={available:p=>p.disponible==='SI',reserved:new Set(['4']),paid:p=>p.pago_gestor==='Pagado'};
const sale={estado:'Entregado',producto:'A',fecha:'2026-12-23',total:10,comision_total:1};
const report=(rows,days=30,products=catalog)=>summarize(indexOrders(rows.map((r,id)=>({...sale,id:String(id),...r}))),days,today,products,opts);

test('Cuba calendar dates include today, separate the previous period and handle DST',()=>{
 assert.equal(dayOf('2026-12-23T04:59:59Z'),today-1);
 assert.equal(dayOf('2026-12-23T05:00:00Z'),today);
 assert.equal(dayOf('2026-07-20T03:59:59Z'),dayOf('2026-07-19'));
 assert.equal(dayOf('2026-07-20T04:00:00Z'),dayOf('2026-07-20'));
 assert.equal(dayOf('2026-03-09')-dayOf('2026-03-08'),1);
 assert.equal(dayOf('2026-02-31'),null);
 const rows=['2026-12-24','2026-12-23','2026-11-24T05:00:00Z','2026-11-24T04:59:59Z','2026-10-25','2026-10-24',null,'no date'].map(fecha=>({fecha}));
 const r=report(rows);
 assert.equal(r.now.delivered,2);
 assert.equal(r.undated,2);
 assert.equal(r.prev.delivered,2);
 assert.equal(r.list[0].prev.delivered,2);
 assert.equal(report(rows,0).now.delivered,7);
 for(const days of [0,7,30,90]){
  const s=report(rows,days),bins=timeline(s);
  assert.ok(bins.length<=7);
  assert.equal(bins.reduce((n,b)=>n+b.delivered,0),s.now.delivered-(days?0:2));
  assert.equal(bins.at(-1).to,today);
 }
});

test('checkout labels preserve models, merge duplicate lines and count mixed baskets only once',()=>{
 assert.deepEqual(linesOf('2x A + Pro [USD] + 3x A + Pro [USD]'),[{key:'a + pro',name:'A + Pro',qty:5}]);
 assert.deepEqual(linesOf('A + kit'),[{key:'a + kit',name:'A + kit',qty:1}]);
 assert.equal(linesOf('2x A + 1x B').length,2);
 assert.deepEqual(linesOf('0x A [USD]'),[]);
 const r=report([{producto:'1x A [USD] + 2x B [USD]',comision_total:'12.45'},{producto:'2x A [USD] + 1x A [USD]',comision_total:0.1},{producto:'b',estado:'En camino'},{producto:null,comision_total:0.2}]);
 const a=r.list.find(p=>p.key==='a'),b=r.list.find(p=>p.key==='b');
 assert.equal(a.now.orders,2);
 assert.equal(a.now.units,4);
 assert.equal(b.now.units,2);
 assert.equal(b.requested,3);
 assert.equal(b.now.commission,0);
 assert.equal(a.now.commission,10);
 assert.equal(r.mixedAmount,1245);
 assert.equal(r.unknownAmount,20);
 assert.equal(r.now.commission,r.mixedAmount+r.unknownAmount+a.now.commission);
 assert.equal(r.now.orders,4);
 assert.equal(r.now.units,6);
});

test('rejected, cancelled, paid, reserved and active orders do not inflate each other',()=>{
 const r=report([{estado:'Rechazado'},{estado:'Cancelado'},{estado:'Pendiente',comision_total:'1.30'},{pago_gestor:'Pagado',comision_total:2},{comision_total:'3.01'},{comision_total:.35}]);
 assert.equal(r.now.orders,4);
 assert.equal(r.now.delivered,3);
 assert.equal(r.now.lost,2);
 assert.equal(r.list[0].now.lost,2);
 assert.equal(r.potential,130);
 assert.equal(r.settled,200);
 assert.equal(r.held,301);
 assert.equal(r.now.commission-r.settled-r.held,35);
 assert.equal(r.now.value,3000);
 assert.equal(recommend(report([{estado:'Pendiente'}]).list),undefined);
});

test('repeat purchases use delivered checkouts, not provider splits, names or international suffixes',()=>{
 const r=report([{telefono:'55112233',submission_token:'checkout-A'},{telefono:'+53 55 11 22 33',submission_token:'checkout-A'},{telefono:'55112233',estado:'Pendiente'},{telefono:'+1 305 55112233'},{cliente:'Ana'},{cliente:'Ana'},{telefono:'55000000'},{telefono:'005355000000'}]);
 assert.equal(r.buyers,3);
 assert.deepEqual(r.repeats.map(b=>b.phone),['5355000000']);
 assert.equal(r.repeats[0].purchases.size,2);
});

test('the recommendation rejects missing, ambiguous, sold-out and high-dropout products',()=>{
 const rows=[{producto:'C'},{producto:'C'},{producto:'A'},{producto:'B'},{producto:'B',estado:'Cancelado'},{producto:'B',estado:'Rechazado'},{producto:'D'},{producto:'D'}];
 assert.equal(recommend(report(rows).list).name,'A');
 assert.equal(recommend(report(rows,30,[...catalog,catalog[0]]).list),undefined);
 assert.equal(recommend(report([]).list),undefined);
 assert.equal(recommend(report([{producto:'15x A [USD]'},{producto:'B'},{producto:'B'}]).list).name,'B');
});

test('source labels distinguish manual and direct orders from links and incomplete metadata',()=>{
 const rows=[{id:'linked'},{origen:'Enlace Compartido'},{origen:'Manual (Panel)'},{origen:'Directo/Web'},{}];
 assert.deepEqual(indexOrders(rows,()=>1,new Set(['linked'])).map(item=>item.source),['Mi enlace','Mi enlace','Manual','Web','Sin identificar']);
});

test('advanced insights use delivery lines, not just the first product, and keep peak time restricted',()=>{
 const rows=[{...sale,fecha:new Date().toISOString(),producto:'2x A [USD] + 1x B [USD]'},{...sale,estado:'Rechazado',fecha:new Date().toISOString()},{...sale,fecha:null}];
 assert.deepEqual(advanced(rows,3).top,[{name:'A',count:1},{name:'B',count:1}]);
 assert.equal(advanced(rows,3).peak,'Sin datos');
 assert.match(advanced(rows,4).peak,/^\d\d:00$/);
 assert.deepEqual(advanced([],4),{top:[],peak:'Sin datos'});
});
