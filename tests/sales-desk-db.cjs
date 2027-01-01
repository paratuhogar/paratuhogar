const {test}=require('node:test');
const assert=require('node:assert/strict');
const {randomUUID}=require('node:crypto');
const {readFileSync}=require('node:fs');
const {startPointsPostgres}=require('./helpers/points-postgres.cjs');
const api=import('../supabase/functions/sales-hub/handler.mjs');
const [a,b,admin,member,order,other,third,product,quote,pay,waiting]=Array.from({length:11},()=>randomUUID());
const phone='5350000000';
const migration=file=>readFileSync(__dirname+'/../supabase/migrations/'+file+'.sql','utf8');
test('desk gateway authenticates the actor, filters identity fields and requires explicit actions',async()=>{
 const {normalize,createHandler}=await api;
 assert.deepEqual(normalize({op:'desk-save',name:'Test',permission:true,phone:'5000 0000',ci:'ignored',p_actor:b}),{op:'desk-save',name:'Test',phone});
 const status={op:'desk-status',order,expected:'Pendiente',status:'Cancelado'};
 for(const v of [status,{...status,reason:' '},{op:'desk-card',phone:'1234'},{op:'desk-save',phone,name:'Test'},{op:'desk-quote',phone,quote},{op:'desk-follow',phone,due:'2020-01-01'}])assert.throws(()=>normalize(v));
 const calls=[];
 const handler=createHandler({session:async t=>t==='Bearer demo'?a:null,call:async(...data)=>{calls.push(data);return {}}});
 for(const token of ['','Bearer demo']){
  const res=await handler(new Request('https://example.test',{method:'POST',headers:{authorization:token},body:JSON.stringify({op:'desk-card',phone,owner:b})}));
  assert.equal(res.status,token?200:401);
 }
 assert.deepEqual(calls,[[a,{op:'desk-card',phone}]]);
});
test('orders use identifiers first, never substitute ambiguous, unavailable or partial product sets',async()=>{
 const {matchLines,addressOf}=await import('../js/repeat-order.mjs');
 const form=require('../js/checkout-form-shared.js'),catalog=[{id:'p',nombre:'P',precio:10},{id:'q',nombre:'Q',precio:20}];
 const parts=[{product:'2x P [USD] + 1x Q [USD]'},{lines:[{id:'p',qty:3,name:'Antes'}]}];
 assert.deepEqual(matchLines(parts,catalog,()=>true).map(p=>p.qty),[5,1]);
 assert.throws(()=>matchLines(parts,catalog,p=>p.id!=='q'));
 assert.throws(()=>matchLines(parts,[...catalog,{...catalog[1],id:'r'}],()=>true));
 assert.throws(()=>matchLines([{product:'0x P [USD]'}],catalog,()=>true));
 assert.deepEqual(addressOf({municipio:'M',address:'N.º 3, Calle Sol (Centro) [NOTA: anterior]'},form),{municipio:'M',localidad:'Centro',number:'3',address:'Calle Sol',pickup:false});
});
test('PostgreSQL directory, quote ownership, agenda, warranties, repeat, settlements and atomic cancellation',async()=>{
 const db=await startPointsPostgres();
 try{
  await db.query('alter table pedidos add column fecha_entrega timestamptz; create table public.short_links(slug text primary key,gestor text,original_url text);create table public.precios_personalizados(gestor text,producto_id uuid,visible_subgestor boolean)');
  await db.query(readFileSync(__dirname+'/fixtures/desk-dependencies.sql','utf8').split('create function public.pth_op_phone')[1].split('create table public.pedidos_subgestores')[0].replace(/^\(t text\)/,'create function public.pth_op_phone(t text)'));
  for(const name of ['20261219105555_studio_insights','20261220121623_commercial_store','20270101120000_sales_campaigns','20270101133000_sales_desk','20270101175249_sales_client_search'])await db.query(migration(name));
  const {normalize}=await api;
  const call=async(actor,op,payload={})=>(await db.service('select public.pth_sales_desk($1,$2) result',[actor,normalize({op:'desk-'+op,...payload})])).rows[0].result;
  for(const role of ['anon','authenticated'])assert.deepEqual((await db.query("select has_function_privilege($1,'public.pth_sales_desk(uuid,jsonb)','execute') rpc,has_table_privilege($1,'private.client_book','select') book,has_table_privilege($1,'private.order_changes','select') events",[role])).rows[0],{rpc:false,book:false,events:false});
  await db.query("insert into gestores(id,nombre,rol,parent_id) values($1,'Eva','gestor',null),($2,'Otra','gestor',null),($3,'Boss','admin',null),($4,'Ali','subgestor',$1)",[a,b,admin,member]);
  await db.query("insert into productos(id,nombre) values($1,'Equipo')",[product]);
  await db.query("insert into pedidos(id,gestor,cliente,telefono,producto,estado,fecha,total,ci,direccion,submission_token,proveedor,comision_total) values ($1,'Eva','Lola María Núñez','50000000','1x Equipo [USD]','Entregado',now()-interval '2 years',20,'PRIVATE_ID','Sol [NOTA: PRIVATE_NOTE]','sale','A',10),($2,'Eva','Lola',$3,'2x Equipo [USD]','Entregado',now()-interval '2 years',40,'PRIVATE_ID','Sol','sale','B',7)",[order,other,phone]);
  await db.query("insert into pedidos(id,cliente,gestor,telefono,estado) select gen_random_uuid(),'Client','Eva','54'||lpad(n::text,8,'0'),'Pendiente' from generate_series(1,305)n");
  assert.equal((await call(a,'clients')).rows[0].matches,306);
  for(const query of ['Lola','maria','María','MARÍA','nunez','NÚÑEZ']){
   const {rows}=await call(a,'clients',{query});
   assert.equal(rows.length,1,query);
   assert.equal(rows[0].orders,2);
   assert.deepEqual((await call(member,'clients',{query})).rows,[]);
  }
  assert.equal((await call(a,'clients',{query:'+53 5000-0000'})).rows[0].amount,60);
  assert.deepEqual((await call(b,'clients')).rows,[]);
  for(const op of ['history','commission','repeat'])await assert.rejects(call(b,op,{order}),/private/);
  await assert.rejects(call(b,'card',{phone}),/private/);
  await db.query("insert into casos_garantia values($1,'Eva','Revisión',current_date)",[order]);
  await db.query("insert into private.shop_sets(id,owner,title,kind,items) values($1,$2,'Propuesta','quote','[]')",[quote,a]);
  await call(b,'save',{phone,name:'Ana',permission:true});
  await assert.rejects(call(b,'quote',{quote,phone,sent:true}),/private/);
  await call(a,'quote',{phone,quote,sent:true});
  await call(a,'contact',{phone,product});
  await db.query("insert into tarifas_mensajeria(municipio,localidad) values('Lugar','Centro')");
  const address={phone,address:'Calle Uno',house:'1',municipality:'Lugar',locality:'Centro',permission:true};
  const saved=await call(a,'address',address);
  assert.equal(saved.addresses[0].number,'1');
  await assert.rejects(call(b,'remove-address',{phone,id:saved.addresses[0].id}),/private/);
  assert.equal((await call(a,'remove-address',{phone,id:saved.addresses[0].id})).addresses.length,0);
  for(const days of [1,2])await call(a,'follow',{phone,due:new Date(Date.now()+days*86400000).toISOString()});
  const data=await call(a,'card',{phone});
  assert.equal(data.orders.length,2);assert.equal(data.quotes[0].title,'Propuesta');assert.equal(data.products[0],'Equipo');
  assert.equal(data.orders.find(o=>o.id===order).cases[0].status,'Revisión');assert.ok(data.last&&data.due);
  assert.equal((await db.query('select count(*) n from pth_op_cards')).rows[0].n,'1');
  const cart=await call(a,'repeat',{order});assert.equal(cart.orders.length,2);
  assert.doesNotMatch(JSON.stringify([cart,data]),/PRIVATE_|"ci"/);
  await db.query("update pth_op_cards set payload=payload||'{\"optout\":true}'");
  await assert.rejects(call(a,'contact',{phone}),/optout/);
  await db.query("insert into solicitudes_cobro(id,gestor_id,estado,metodo_pago,creado_en) values($1,$2,'procesando','efectivo_usd',now())",[pay,a]);
  await db.query('insert into solicitudes_cobro_detalle values($1,$2,10)',[pay,order]);
  assert.equal((await call(a,'commission',{order})).payment.status,'procesando');
  await db.query("insert into pedidos(id,gestor,subgestor_nombre,cliente,telefono,estado,comision_total,comision_subgestor) values($1,'Eva','Ali','Oli','51111111','Pendiente',18,4)",[third]);
  assert.equal((await call(a,'commission',{order:third})).team,4);
  const c=await call(member,'commission',{order:third});assert.equal(c.amount,4);assert.equal(c.team,null);
  assert.equal((await call(a,'clients',{query:'Oli'})).rows.length,0);
  const cancel={order:third,status:'Cancelado',expected:'Pendiente',reason:'Sin existencias'};
  await assert.rejects(call(b,'status',cancel),/private/);await assert.rejects(call(a,'status',cancel),/private/);
  await assert.rejects(call(member,'status',{...cancel,status:'Entregado'}),/private/);
  await assert.rejects(call(a,'status',{...cancel,order,expected:'Entregado'}),/stale/);
  await assert.rejects(db.query("update pedidos set estado='Cancelado' where id=$1",[third]),/reason_required/);
  const outcomes=await Promise.allSettled([call(member,'status',cancel),call(member,'status',cancel)]);
  assert.equal(outcomes.filter(x=>x.status==='fulfilled').length,1);
  const h=await call(admin,'history',{order:third});assert.equal(h.events.length,1);assert.equal(h.events[0].by,'Ali');
  const stats=(await call(member,'report')).rows[0];assert.equal(stats.stock,1);assert.equal(stats.avoidable,0);
  await db.query("insert into pedidos_subgestores(id,subgestor_id,parent_gestor_id,estado,created_at) values($1,$2,$3,'Pendiente Aprobacion',now())",[waiting,member,a]);
  await call(member,'status',{...cancel,queue:true,order:waiting,reason:'Error comercial'});
  assert.equal((await call(member,'history',{queue:true,order:waiting})).events[0].reason,'Error comercial');
  assert.equal((await call(member,'report')).rows[0].avoidable,1);
  // The earlier migration is still tested above. Exercise the upgrade on populated tables.
  await db.query(`alter table pedidos add column pago_sistema text default 'Pendiente',add column pago_gestor_en timestamptz;
    create table deuda_sistema_detalle(pedido_id uuid,estado text,liquidacion_id uuid,liquidado_en timestamptz);
    create table liquidaciones_sistema_detalle(pedido_id uuid);`);
  await db.query(migration('20270101191814_admin_delivery_correction'));
  const correction={order:other,status:'Cancelado',expected:'Entregado',reason:'Decisión del cliente'};
  const logistics=randomUUID();
  await db.query("insert into gestores(id,nombre,rol) values($1,'Ruta','logistica')",[logistics]);
  for(const person of [a,member,logistics])await assert.rejects(call(person,'status',correction),/private|stale/);
  await assert.rejects(call(admin,'status',{...correction,order}),/stale/); // reserved payment
  await assert.rejects(call(admin,'status',{...correction,expected:'Pendiente'}),/stale/);
  await assert.rejects(call(admin,'status',{...correction,status:'Pendiente'}),/stale/);
  await assert.rejects(db.service('select public.pth_sales_desk($1,$2)',[admin,{...correction,op:'desk-status',reason:''}]),/reason_required/);
  await assert.rejects(db.query("update pedidos set estado='Pendiente' where id=$1",[other]),/motivo/);
  await assert.rejects(db.query("update pedidos set estado='Cancelado' where id=$1",[other]),/reason_required/);
  for(const [field,value] of [['estado_financiero','Conciliado_Prov'],['estado_financiero','Liquidado_Gestor'],
    ['pago_gestor','Pagado'],['pago_subgestor','Pagado'],['pago_sistema','Pagado'],['pago_gestor_en','2026-01-01']]){
    await db.query('update pedidos set '+field+'=$2 where id=$1',[other,value]);
    await assert.rejects(call(admin,'status',correction),/stale/);
    await db.query('update pedidos set '+field+'=$2 where id=$1',[other,field==='pago_gestor_en'?null:'Pendiente']);
  }
  await db.query("insert into deuda_sistema_detalle(pedido_id,estado) values($1,'liquidado')",[other]);
  await assert.rejects(call(admin,'status',correction),/stale/);
  await db.query("update deuda_sistema_detalle set estado='pendiente'");
  await db.query("insert into liquidaciones_sistema_detalle values($1)",[other]);
  await assert.rejects(call(admin,'status',correction),/stale/);
  await db.query("delete from liquidaciones_sistema_detalle where pedido_id=$1",[other]);
  const receipt=randomUUID();
  await db.query("insert into pth_team_receipts(id,items) values($1,$2)",[receipt,JSON.stringify([{id:other}])]);
  await assert.rejects(call(admin,'status',correction),/stale/);
  await db.query("insert into pth_team_reversals values($1)",[receipt]);
  assert.equal((await call(admin,'history',{order:other})).status,'Entregado');
  const results=await Promise.allSettled([call(admin,'status',correction),call(admin,'status',correction)]);
  assert.equal(results.filter(x=>x.status==='fulfilled').length,1);
  const corrected=await call(admin,'history',{order:other});
  assert.equal(corrected.status,'Cancelado');
  assert.equal(corrected.events.length,1);
  const event=corrected.events[0];
  assert.deepEqual([event.from,event.to,event.by,event.reason],['Entregado','Cancelado','Boss',correction.reason]);
  for(const role of ['anon','authenticated'])assert.equal((await db.query("select has_function_privilege($1,'public.pth_sales_desk(uuid,jsonb)','execute') rpc",[role])).rows[0].rpc,false);
  await db.query("update gestores set activo=false where id=$1",[a]);await assert.rejects(call(member,'clients'),/private/);
 }finally{await db.stop()}
});
