// Native, disposable PostgreSQL. Never connects to Supabase or uses Docker.
const {before, after, test} = require('node:test');
const assert = require('node:assert/strict');
const {randomUUID} = require('node:crypto');
const {readFileSync} = require('node:fs');
const path = require('node:path');
const {startPointsPostgres} = require('./helpers/points-postgres.cjs');
const migration = readFileSync(path.join(__dirname, '../supabase/migrations/20261223231449_rewards_center.sql'), 'utf8');
let db;
async function world() {
 const w={admin:randomUUID(),parent:randomUUID(),child:randomUUID(),product:randomUUID()};
 for(const role of ['admin','parent','child'])await db.query('insert into gestores(id,nombre,rol,parent_id) values($1,$2,$3,$4)',[w[role],role+'-'+w[role],role==='admin'?'admin':'gestor',role==='child'?w.parent:null]);
 await db.query('insert into productos(id,nombre,"tamaño_envio") values($1,\'Equipo\',\'Mediano\')',[w.product]);
 return w;
}
function sale(w, {channel='referral_link',child=false}={}) {
 const id=randomUUID(), row={id,submission_token:'pthn2.1795348800000.p.1.'+randomUUID()+'.actor.payload.providers.signature',proveedor:'REF',cliente:'Cliente sintético',telefono:'55555555',ci:'11111111111',direccion:'Dirección',municipio:'Municipio',producto:'Equipo',total:100,costo_mensajeria:0,comision_total:10,estado:child?'Pendiente Aprobacion':'Pendiente',
  ...(child?{subgestor_id:w.child,subgestor_nombre:'child-'+w.child,parent_gestor_id:w.parent,parent_gestor_nombre:'parent-'+w.parent,comision_subgestor:3}:{gestor:'parent-'+w.parent,origen:'Manual (Panel)'})};
 const capture={pedido_id:id,beneficiary_id:child?w.child:w.parent,lines:[{producto_id:w.product,cantidad:1}]};
 if(channel!==null)capture.sales_channel=channel;
 return {table:child?'pedidos_subgestores':'pedidos',row,capture};
}
const insert=s=>db.service('select public.pth_insert_checkout_points($1,$2,$3) value',[s.table,JSON.stringify([s.row]),JSON.stringify([s.capture])]).then(r=>r.rows[0].value);
const eligible=s=>db.service(`update ${s.table} set estado='Entregado',estado_financiero='Conciliado_Prov' where id=$1`,[s.row.id]);
const wallet=(w,id=w.parent)=>db.service("select public.pth_points_wallet($1,'summary',$2) value",[w.admin,{beneficiaryId:id}]).then(r=>r.rows[0].value);

const run=(id,op,payload={})=>db.service('select public.pth_rewards($1,$2,$3) r',[id,op,{key:randomUUID(),...payload}]).then(r=>r.rows[0].r);
const read=(id,screen='center')=>run(id,'read',{screen});
let today;
before(async()=>{
 db=await startPointsPostgres({cashPayouts:true,referralOnly:true});
 await db.query('update pth_points.config set enabled=true,started_at=clock_timestamp();update pth_points.cash_config set enabled=true');
 await db.query(readFileSync(path.join(__dirname,'../supabase/migrations/20261219105555_studio_insights.sql'),'utf8'));
 await db.query(migration);
 today=(await db.query("select (now() at time zone 'America/Havana')::date::text d")).rows[0].d;
});
after(async()=>{await db?.stop()});
test('default restrictions, permissions, idempotent settings, preserved sale conditions',async()=>{
 const w=await world(),old=sale(w),manual=sale(w,{channel:'manual'});
 await insert(old);await insert(manual);
 assert.equal((await read(w.parent,'badge')).available,0);
 assert.equal((await read(w.parent)).cfg.prize_budget,undefined);
 await assert.rejects(read(w.child,'review'),/Administración/);
 await assert.rejects(run(w.parent,'settings'),/Administración/);
 const cfg={...(await read(w.admin,'admin')).cfg,manual:true,team:true,settlement:false,visit_bonus:3,creative_cap:3,prize_budget:5000,conversion_bonus:4,key:randomUUID()};
 await run(w.admin,'settings',cfg);await run(w.admin,'settings',cfg);
 await assert.rejects(run(w.admin,'settings',{...cfg,key:randomUUID()}),/configuración/);
 const order=sale(w,{channel:'manual'});await insert(order);
 await db.service("update pedidos set estado='Entregado' where gestor=$1",['parent-'+w.parent]);
 assert.equal((await read(w.parent)).available,2);
 const r=await read(w.parent,'results');
 assert.equal(r.orders[old.row.id].state,'pending');assert.equal(r.orders[manual.row.id],undefined);
 assert.equal(r.orders[order.row.id].state,'earned');
 assert.equal((await read(w.child,'results')).orders[order.row.id],undefined);
});
test('subgestor keeps base and team earns double on approval, reverses and restores',async()=>{
 const w=await world(),s=sale(w,{child:true});await insert(s);
 const version=(await db.query('select md5(to_jsonb(s)::text) version from pedidos_subgestores s where id=$1',[s.row.id])).rows[0].version;
 await db.service("select public.pth_review_subgestor($1,'approve',$2,$3)",[w.admin,s.row.id,version]);s.table='pedidos';
 await eligible(s);
 assert.equal((await read(w.child)).available,2);
 assert.equal((await read(w.parent)).team[0].points,4);
 await db.service("update pedidos set estado='Devuelto' where id=$1",[s.row.id]);
 assert.equal((await read(w.parent)).available,0);await eligible(s);
 assert.equal((await read(w.parent)).available,4);
});
test('one award per 200 qualified visits with deduplication and rollover',async()=>{
 const w=await world();
 await db.service("select public.pth_reward_visit($1,lpad(i::text,64,'0')) from generate_series(1,203)i",[w.child]);
 await db.service("select public.pth_reward_visit($1,lpad('1',64,'0'))",[w.child]);
 const d=await read(w.child);assert.equal(d.available,3);assert.equal(d.clicks,203);
});
test('content moderation, consent, attributed bonus, reversals and audit',async()=>{
 const w=await world(),s=sale(w);await insert(s);await eligible(s);
 const sub={title:'Prueba',medium:'video',proof:'https://example.org/corto',consent:true};
 const {id}=await run(w.parent,'submit',sub);await assert.rejects(run(w.child,'submit',sub));
 await run(w.admin,'review',{id,state:'approved'});
 await assert.rejects(run(w.admin,'review',{id,state:'approved'}));
 await run(w.admin,'feature',{id,active:true});
 assert.equal((await read(w.child)).gallery[0].proof,sub.proof);
 const reference=(await db.query('select order_reference from pth_points.captures where order_id=$1',[s.row.id])).rows[0].order_reference;
 await run(w.admin,'conversion',{id,reference,note:'Evidencia verificada'});
 await assert.rejects(run(w.admin,'conversion',{id,reference,note:'Ya pagado'}));
 assert.equal((await read(w.parent)).available,16);
 await db.service("update pedidos set estado='Cancelado' where id=$1",[s.row.id]);
 assert.equal((await read(w.parent)).available,10);
 assert.ok((await read(w.admin,'audit')).rows.length);
});
test('cash and equipment cannot use the same points even in concurrent transactions',async()=>{
 const w=await world(),s=sale(w);s.capture.lines[0].cantidad=2;await insert(s);await eligible(s);
 const {id}=await run(w.admin,'prize',{name:'Plancha',price:3,cost_cents:1500,stock:1,starts:today,ends:today});
 await run(w.parent,'goal',{id});assert.equal((await read(w.parent,'badge')).goal,3);
 const requests=await Promise.allSettled([run(w.parent,'reserve',{id,price:3}),db.service("select public.pth_points_cash($1,'request',$2) r",[w.parent,{usd:1,idempotencyKey:'a'.repeat(64)}])]);
 assert.equal((await read(w.parent)).available,1,JSON.stringify(requests));
 await db.service("update pedidos set estado='Devuelto' where id=$1",[s.row.id]);
 assert.equal((await read(w.parent)).available,0);
 assert.equal((await read(w.parent)).exchanges.filter(x=>x.state==='reserved').length,0);
});
test('stock, quarterly budget, cancellation, delivery and challenges',async()=>{
 const w=await world(),s=sale(w);await insert(s);await eligible(s);
 const args={name:'Tostadora',price:2,cost_cents:6000,stock:1,starts:today,ends:today};
 const bad=await run(w.admin,'prize',args);await assert.rejects(run(w.parent,'reserve',{id:bad.id,price:2}),/presupuesto/);
 const {id}=await run(w.admin,'prize',{...args,cost_cents:2000});
 const x=await run(w.parent,'reserve',{id,price:2});await assert.rejects(run(w.child,'exchange',{id:x.id,state:'cancelled'}));
 await run(w.parent,'exchange',{id:x.id,state:'cancelled'});
 const y=await run(w.parent,'reserve',{id,price:2});
 await assert.rejects(run(w.admin,'stock',{id,previous:1,stock:0}),/reservadas/);
 await run(w.admin,'stock',{id,previous:1,stock:2});
 await assert.rejects(run(w.admin,'stock',{id,previous:1,stock:3}),/inventario/);
 assert.equal((await read(w.parent)).prizes.find(p=>p.id===id).remaining,1);
 await run(w.admin,'exchange',{id:y.id,state:'ready'});await run(w.admin,'exchange',{id:y.id,state:'delivered'});
 assert.equal((await read(w.parent)).available,0);
 const h=await run(w.admin,'challenge',{title:'Primera venta',metric:'first',target:1,starts:today,ends:today,bonus:2,winners:1});
 assert.equal((await read(w.parent)).challenges[0].progress,1);
 await assert.rejects(run(w.parent,'claim',h));
 assert.ok((await read(w.admin,'deliveries')).rows.length);
});

test('last item races are serialized across accounts and the losing seller keeps every point',async()=>{
 const w=await world(),sale1=sale(w),sale2=sale(w,{child:true});
 for(const s of [sale1,sale2]){await insert(s);await eligible(s);}
 const {id}=await run(w.admin,'prize',{name:'Radio',price:2,stock:1,starts:today,ends:today,cost_cents:500});
 const responses=await Promise.allSettled([w.parent,w.child].map(owner=>run(owner,'reserve',{id,price:2})));
 assert.equal(responses.filter(r=>r.status==='fulfilled').length,1);
 const first=await read(w.parent),second=await read(w.child);
 assert.equal(first.available+second.available,6);
 assert.equal(first.prizes.find(x=>x.id===id).remaining,0);
 assert.equal(first.exchanges.length+second.exchanges.length,1);
});
test('completed challenge with one remaining slot can only be claimed once',async()=>{
 const w=await world();
 const yesterday=(await db.query("select ((now() at time zone 'America/Havana')::date-1)::text as d")).rows[0].d;
 for(const id of [w.parent,w.child])await db.query("insert into pth_points.creations(owner,title,medium,proof,points,state,created_at) values($1,'Contenido','historia',$2,10,'approved',now()-interval '1 day')",[id,'https://example.org/'+id]);
 const {id}=await run(w.admin,'challenge',{title:'Historias',metric:'creative',starts:yesterday,ends:yesterday,target:1,winners:1,bonus:5});
 const key=randomUUID();await run(w.child,'claim',{id,key});await run(w.child,'claim',{id,key});
 await assert.rejects(run(w.parent,'claim',{id}));await assert.rejects(run(w.child,'claim',{id}));
 assert.equal((await read(w.child)).available,5);
});
test('Studio conversion needs matching visit and owner, refuses unconsented features and restores on sale recovery',async()=>{
 const w=await world(),s=sale(w);await insert(s);await eligible(s);
 const {id}=await run(w.child,'submit',{title:'Publicación',proof:'https://example.org/'+w.child,medium:'video'});
 await run(w.admin,'review',{id,state:'approved'});
 await assert.rejects(run(w.admin,'feature',{id,active:true}));
 const created=await run(w.parent,'submit',{title:'Demostración',proof:'https://example.org/'+w.parent,medium:'video',studio_slug:'ab123cd',consent:true});
 await run(w.admin,'review',{id:created.id,state:'approved'});
 const reference=(await db.query('select order_reference from pth_points.captures where order_id=$1',[s.row.id])).rows[0].order_reference;
 const bonus={id:created.id,reference,note:'Atribución verificada'};
 await assert.rejects(run(w.admin,'conversion',bonus));
 const visit=randomUUID();
 await db.query("insert into pth_studio.visits(id,owner_id,slug) values($1,$2,'ab123cd')",[visit,w.parent]);
 await db.query("insert into pth_studio.conversions values(sha256(convert_to($1,'UTF8')),$2)",[s.row.submission_token,visit]);
 await run(w.admin,'conversion',bonus);
 assert.equal((await read(w.parent)).available,16);
 await db.service("update pedidos set estado='Cancelado' where id=$1",[s.row.id]);
 assert.equal((await read(w.parent)).available,10);
 await eligible(s);assert.equal((await read(w.parent)).available,16);
});
test('private functions and tables unavailable to untrusted roles',async()=>{
 for(const role of ['anon','authenticated']){
  const permissions=(await db.query("select has_table_privilege($1,'pth_points.creations','select') a, has_function_privilege($1,'public.pth_rewards(uuid,text,jsonb)','execute') b,has_function_privilege($1,'public.pth_reward_visit(text,text)','execute') c",[role])).rows[0];
  assert.deepEqual(permissions,{a:false,b:false,c:false});
 }
});

test('quarter anonymizes peers, goals and revisions notify, forecast counts whole dollars per owner',async()=>{
 const w=await world();
 const {id}=await run(w.admin,'prize',{name:'Cocina',price:2,cost_cents:50,stock:5,starts:today,ends:today});
 const denied=await run(w.admin,'prize',{name:'Plancha sin fondo',price:1,cost_cents:9900,stock:2,starts:today,ends:today});
 await assert.rejects(run(w.child,'goal',denied),/disponibilidad/);
 await run(w.parent,'goal',{id});
 const initial=(await read(w.admin,'admin')).forecast;
 const order=sale(w);await insert(order);await eligible(order);
 const center=await read(w.parent);
 assert.equal(center.quarter.self.points,2);
 assert.equal(center.quarter.self.sales,1);
 assert.equal(center.models[w.product],1);
 assert.equal(center.prizes.find(p=>p.id===denied.id).funded,false);
 assert.equal(center.unread,2);
 assert.doesNotMatch(JSON.stringify((await read(w.child)).quarter),new RegExp(w.parent));
 const forecast=(await read(w.admin,'admin')).forecast;
 assert.equal(forecast.free,initial.free+2);assert.equal(forecast.cash,initial.cash);
 const list=(await read(w.parent,'notices')).rows;
 assert.ok(list.some(n=>n.title.includes('meta')));
 await run(w.child,'seen',{through:list[0].id});
 assert.equal((await read(w.parent,'badge')).unread,2);
 await run(w.parent,'seen',{through:list[0].id});
 assert.equal((await read(w.parent,'badge')).unread,0);
 const reserved=await run(w.parent,'reserve',{id,price:2});
 await run(w.admin,'exchange',{id:reserved.id,state:'ready'});
 assert.equal((await read(w.parent)).quarter.self.points,2);
 assert.equal((await read(w.parent,'my_exchanges')).rows[0].state,'ready');
 assert.match((await read(w.parent,'notices')).rows[0].title,/listo/);
 await db.service("update pedidos set estado='Devuelto' where id=$1",[order.row.id]);
 assert.equal((await read(w.parent)).quarter.self.points,undefined);
});
test('disputes are private, answered once, audited without authorizing credits',async()=>{
 const w=await world();
 const issue={subject:'creative',reference:'ABC-941',note:'Falta la aprobación de mi video'};
 const {id}=await run(w.parent,'dispute',issue);
 await assert.rejects(run(w.parent,'dispute',issue),/abierta/);
 assert.equal((await read(w.child,'disputes')).rows.length,0);
 const response={id,state:'explained',note:'Se requiere el enlace del video'};
 await assert.rejects(run(w.child,'answer',response));
 const queue=await run(w.admin,'read',{screen:'disputes',search:'abc-941',filter:'open'});
 assert.equal(queue.rows[0].owner,w.parent);
 await run(w.admin,'answer',response);
 await assert.rejects(run(w.admin,'answer',response),/atendida/);
 assert.equal((await read(w.parent,'disputes')).rows[0].reply,response.note);
 assert.equal((await read(w.parent,'notices')).rows.length,1);
 assert.equal((await read(w.parent)).available,0);
});
test('all activity screens respect account, search, filter and pagination beyond first page',async()=>{
 const w=await world();
 for(let i=0;i<35;i++)await insert(sale(w));
 const first=await run(w.parent,'read',{screen:'my_pending',filter:'own'});
 assert.equal(first.rows.length,31);
 assert.equal((await run(w.parent,'read',{screen:'my_pending',offset:30})).rows.length,5);
 assert.equal((await read(w.child,'my_pending')).rows.length,0);
 await db.service("update pedidos set estado='Entregado' where gestor=$1",['parent-'+w.parent]);
 assert.equal((await run(w.parent,'read',{screen:'entries',filter:'sale_credit',offset:30})).rows.length,5);
 await db.query("insert into pth_points.creations(owner,title,medium,proof,points) select $1,'Pieza '||i,'idea','Ejemplo '||i,10 from generate_series(1,35)i",[w.parent]);
 assert.equal((await run(w.parent,'read',{screen:'my_creations',search:'pieza 35'})).rows.length,1);
 assert.equal((await run(w.parent,'read',{screen:'my_creations',filter:'approved'})).rows.length,0);
 assert.equal((await run(w.parent,'read',{screen:'my_creations',offset:30})).rows.length,5);
});
