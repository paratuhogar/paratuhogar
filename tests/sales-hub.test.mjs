import test from 'node:test';
import assert from 'node:assert/strict';
import {shopDb,people} from './fixtures/shop-db.cjs';
import {createHandler,normalize} from '../supabase/functions/sales-hub/handler.mjs';
import {offerMessages} from '../js/sales-messages.mjs';

test('a budget collection uses current inventory and never exposes internal pricing',()=>{
 const items=Array.from({length:24},(_,id)=>({id,qty:1}));
 const s={kind:'collection',items,title:'Equipos por menos de $100'};
 const url='https://paratuhogar.org/?s=demo234';
 const products=items.map(({id})=>({nombre:'Equipo '+id,disponible:'SI',precio:id+15,comision:987,garantia:id?'15 días':'0 días'}));
 const share=()=>offerMessages(s,id=>products[id],url);
 const {short,detailed,link}=share();
 assert.equal(link,url);
 assert.match(short,/\*24 equipos por menos de \$100\*/);
 assert.match(short,/Desde \$15 USD/);
 assert.ok(short.length<320);
 assert.equal(detailed.split('• ').length-1,24);
 assert.match(detailed,/Sin garantía/);
 for(const msg of [short,detailed]){
  assert.ok(msg.includes(url)&&msg.includes('Paga al recibir'));
  assert.doesNotMatch(msg,/987|comisión|gestor|garantía 0/i);
 }
 products[0].disponible='NO';
 products[1].precio=100;
 assert.doesNotMatch(share().short,/por menos de|\$15 USD/);
 assert.match(share().short,/23 equipos disponibles · Desde \$17 USD/);
 assert.match(share().detailed,/Equipo 0 · Sin disponibilidad/);
 s.items=items.slice(0,1);
 assert.doesNotMatch(share().short,/Infinity|NaN|Desde|por menos de/);
 products[0].disponible='SI';
 assert.match(share().short,/1 equipo por menos de \$100/);
});

test('quotes recompute quantities, keep delivery separate and omit unconfirmed totals',()=>{
 const s={kind:'quote',items:[{id:'a',qty:2}],title:'*Para mi cocina*'};
 const product={nombre:'Olla',precio:'32.5',disponible:'SI',garantia:'1 mes'};
 const share=shipping=>offerMessages(s,()=>product,'https://paratuhogar.org/?s=demo456',shipping);
 assert.match(share(5).detailed,/2 × Olla · \$65 USD · Garantía 1 mes/);
 assert.match(share(5).short,/Total estimado: \$70 USD/);
 assert.match(share(0).detailed,/sin costo adicional/);
 assert.match(share().detailed,/Mensajería por confirmar/);
 assert.doesNotMatch(share().detailed,/Total estimado|\*\*/);
 product.precio=null;
 assert.doesNotMatch(share(5).short,/Total estimado|\$0 USD/);
 product.disponible='NO';
 assert.doesNotMatch(share(5).detailed,/Total estimado|\$65 USD/);
});
const [a,b,admin]=people.map(x=>x.id);
const review={op:'review',kind:'product',order:'orden-0',product:'pA',alias:'L.',quote:'Me ayudaron a medir la zona.',permission:true,main:false,share:false};
test('private seller settings, delivered ownership, independent scopes, changes, revocation',async t=>{
 const {call,db,close}=await shopDb();t.after(close);
 for(const actor of [null,b])await assert.rejects(call(actor,review));
 await assert.rejects(call(a,{...review,order:'orden-3',product:'pB'}),/delivery/);
 await assert.rejects(call(a,{...review,product:'pB'}),/delivery/);
 await assert.rejects(call(a,{...review,permission:false}),/consent/);
 const {id}=await call(a,{...review,share:true});
 const shop=owner=>call(null,{op:'shop',owner});
 assert.equal((await shop(a)).reviews.length,0);
 assert.equal((await call(b,{op:'mine'})).reviews.length,0);
 await assert.rejects(call(b,{op:'moderate',id,status:'approved'}));
 await assert.rejects(call(a,{op:'admin'}));
 await call(admin,{op:'moderate',id,status:'approved'});
 assert.equal((await call(a,{op:'mine'})).reviews[0].share,true);
 assert.equal((await shop(a)).reviews.length,1);
 assert.equal((await shop(b)).reviews.length,0);
 assert.equal((await shop(null)).reviews.length,0);
 assert.deepEqual(Object.keys((await shop(a)).reviews[0]).sort(),['alias','id','photo','product','quote']);
 await assert.rejects(call(b,{op:'withdraw',id}));
 await assert.rejects(db.exec("update pedidos set estado='Cancelado' where id='orden-0'"),/reason_required/);
 await db.exec("update pedidos set estado='Pendiente' where id='orden-0'");
 await call(admin,{op:'desk-status',order:'orden-0',expected:'Pendiente',status:'Cancelado',reason:'Sin existencias'});
 assert.equal((await call(a,{op:'mine'})).reviews[0].share,false);
 assert.equal((await shop(a)).reviews.length,0);
 await call(a,{op:'withdraw',id});
 const config={color:'verde',theme:'lista',intro:'Hola',picks:['pB'],categories:[],group:'',channel:''};
 await call(a,{op:'save',settings:config});
 assert.deepEqual((await shop(a)).settings,config);
 assert.equal((await shop(b)).settings,null);
 for(const role of ['anon','authenticated']){
  await db.exec('set role '+role);
  await assert.rejects(db.query('select * from private.shop_reviews'),/permission denied/);
  await assert.rejects(call(null,{op:'shop'}),/permission denied/);
  await db.exec('reset role');
 }
});
test('a team member can use only their deliveries and loses visibility if the parent is suspended',async t=>{
 const {call,db,close}=await shopDb();t.after(close);
 await db.query("update gestores set rol='subgestor',parent_id=$1 where id=$2",[a,b]);
 await db.query('update pedidos set subgestor_nombre=$1 where id=$2',[people[1].nombre,review.order]);
 await assert.rejects(call(a,review),/delivery/);
 const {id}=await call(b,review);
 await call(admin,{op:'moderate',id,status:'approved'});
 assert.equal((await call(null,{op:'shop',owner:b})).reviews.length,1);
 await db.query('update gestores set activo=false where id=$1',[a]);
 await assert.rejects(call(b,{op:'mine'}),/invalid_account/);
 await assert.rejects(call(null,{op:'shop',owner:b}),/invalid_store/);
});
test('store sets never accept a price or another seller. Leads are opt-in, scoped and erased on close',async t=>{
 const {call,db,close}=await shopDb();t.after(close);
 const set=normalize({op:'set',title:'Cocina',kind:'quote',owner:b,items:[{id:'pA',qty:2,price:1,commission:77}]});
 assert.deepEqual(set.items,[{id:'pA',qty:2}]);assert.ok(!set.owner);
 const {id}=await call(a,set);
 assert.equal((await call(null,{op:'shop',id,owner:b})).set,null);
 assert.equal((await call(null,{op:'shop',id,owner:a})).set.items[0].qty,2);
 await call(b,{op:'drop',id});assert.equal((await call(a,{op:'mine'})).sets.length,1);
 await call(a,{op:'drop',id});assert.equal((await call(a,{op:'mine'})).sets.length,0);
 const lead={op:'interest',owner:a,request:'Una nevera',phone:'5350000000',bucket:'a'};
 await assert.rejects(call(null,lead),/consent/);
 for(let i=0;i<2;i++)await call(null,{...lead,permission:true});
 const rows=(await call(a,{op:'mine'})).requests;
 assert.equal(rows.length,1);assert.equal((await call(b,{op:'mine'})).requests.length,0);
 await call(b,{op:'done',id:rows[0].id});assert.equal((await call(a,{op:'mine'})).requests.length,1);
 await call(a,{op:'done',id:rows[0].id});assert.equal((await call(a,{op:'mine'})).requests.length,0);
 await call(null,{op:'event',owner:a,bucket:'e',event:'view',product:'pA'});
 assert.equal((await call(a,{op:'mine'})).metrics[0].n,1);
 await assert.rejects(call(a,{op:'reason',order:'orden-3',reason:'Otro'}));
 await call(admin,{op:'reason',order:'orden-3',reason:'Demora'});
 assert.equal((await call(admin,{op:'admin'})).reasons.Demora,1);
 assert.equal((await db.query('select count(*) cnt from pedidos')).rows[0].cnt,5);
});
test('request validation and private image authorization',async t=>{
 const {call,close}=await shopDb();t.after(close);
 const objects=new Map(),handler=createHandler({session:async s=>({a,b,admin})[s],call,images:{write:async(k,v)=>objects.set(k,v),read:async k=>objects.get(k),remove:async k=>objects.delete(k)}});
 const post=(data,token)=>handler(new Request('https://example.test',{method:'POST',headers:token?{Authorization:token}:{},body:JSON.stringify(data)}));
 assert.equal((await post({op:'mine',owner:a})).status,401);
 for(const bad of [{quote:'Teléfono 50000001'},{alias:'<img>'},{permission:false},{file:'data:image/svg+xml;base64,abc'}])assert.equal((await post({...review,...bad},'a')).status,400);
 const file='data:image/jpeg;base64,'+Buffer.from([255,216,255,...Array(120).fill(0),255,217]).toString('base64');
 const response=await post({...review,main:true,file},'a');assert.equal(response.status,200);
 const {data:{id}}=await response.json();
 assert.equal((await post({op:'image',id})).status,403);
 assert.equal((await post({op:'image',id},'b')).status,403);
 assert.equal((await post({op:'image',id},'admin')).status,200);
 assert.equal((await post({op:'moderate',id,status:'approved'},'admin')).status,200);
 assert.equal((await post({op:'image',id})).status,200);
 assert.equal((await post({op:'withdraw',id},'a')).status,200);assert.equal(objects.size,0);
 assert.equal((await post({op:'image',id})).status,403);
});
test('media adapter uses isolated JPEG keys and enforces size and removal',async()=>{
 const {bucket,privatePhotos,maxBytes}=await import('../supabase/functions/sales-hub/media.mjs');
 const objects=new Map();
 const images=privatePhotos({from(name){
  assert.equal(name,bucket);
  return {
   async upload(key,bytes,options){
    assert.deepEqual(options,{contentType:'image/jpeg',upsert:false,cacheControl:'0'});
    objects.set(key,new Blob([bytes]));return {};
   },
   async download(key){return {data:objects.get(key)}},
   async remove(keys){for(const key of keys)objects.delete(key);return {}}
  }
 }});
 await assert.rejects(images.write(a,new Uint8Array(maxBytes+1)));
 await assert.rejects(images.write('../otro',new Uint8Array(8)));
 await images.write(a,new Uint8Array(1024));
 assert.ok(objects.has(a+'.jpg'));
 assert.equal((await images.read(a)).size,1024);
 await images.remove(a);
 await assert.rejects(images.read(a));
});

test('daily goals and reminders are private, delivery counts need a real matching order, status discloses no buyer data', async()=>{
 const {db,call,close}=await shopDb();
 try{
  const [a,b]=people;
  const goals=await call(a.id,{op:'goals',week:120,month:350});
  assert.equal(goals.goals.week,120);assert.equal((await call(b.id,{op:'daily'})).goals,null);
  const {id}=await call(a.id,{op:'set',title:'Lavado',kind:'collection',items:[{id:'pA',qty:1}]});
  const quote=await call(a.id,{op:'set',title:'Consulta',kind:'quote',items:[{id:'pB',qty:1}]});
  assert.equal((await call(a.id,{op:'follow',id:quote.id,due:'2026-12-20'})).due[quote.id],'2026-12-20');
  await assert.rejects(call(b.id,{op:'follow',id:quote.id,due:null}));
  await assert.rejects(call(null,{op:'daily'}));
  const proof='pthn2.1797800000000.p.1'+('.'+'1'.repeat(64)).repeat(5);
  const ticket=normalize({op:'ticket',proof,id});
  assert.throws(()=>normalize({op:'ticket',proof:'12345'}));
  const send=payload=>call(null,{...payload,bucket:'test-gateway'});
  assert.deepEqual(await send(ticket),{});
  const orderId='12345678-0000-4000-8000-123456789abc';
  await db.query("insert into pedidos(id,estado,fecha,gestor,origen,producto,submission_token) values($1,'Pendiente',now(),$2,'Enlace Compartido','1x Lavadora LG 9 kg [USD]',$3)",[orderId,a.nombre,proof]);
  const receipt=await send(ticket);
  assert.ok(receipt.id);assert.deepEqual(await send(ticket),receipt);
  const status=()=>send({op:'status',id:receipt.id});
  assert.deepEqual(await status(),{states:['Pedido recibido']});
  assert.deepEqual((await call(a.id,{op:'daily'})).wins,{});
  await db.query("update pedidos set estado='Entregado' where id=$1",[orderId]);
  assert.deepEqual(await status(),{states:['Entregado']});
  assert.equal((await call(a.id,{op:'daily'})).wins[id],1);
  assert.deepEqual((await call(b.id,{op:'daily'})).wins,{});
  await db.exec("update private.shop_tracking set issued=now()-interval '61 days'");
  assert.deepEqual(await status(),{});
 }finally{await close()}
});

test('optional delivery area belongs to a quote and cannot introduce fees or private fields',async t=>{
 const {call,db,close}=await shopDb();t.after(close);
 const zone={municipio:'Centro Habana',localidad:'Centro'};
 const payload={op:'set',title:'Cocina',kind:'quote',items:[{id:'pA',qty:1}],delivery_zone:{...zone,phone:'5350000000',shipping:999}};
 assert.throws(()=>normalize({...payload,kind:'collection'}));
 const input=normalize(payload);
 assert.deepEqual(input.delivery_zone,zone);
 await assert.rejects(call(a,{...input,delivery_zone:{...zone,localidad:'X'}}),/invalid_zone/);
 await db.query("update gestores set rol='subgestor',parent_id=$1 where id=$2",[a,b]);
 const {id}=await call(b,input);
 assert.equal((await call(null,{op:'shop',owner:a,id})).set,null);
 assert.deepEqual((await call(null,{op:'shop',owner:b,id})).set.delivery_zone,zone);
 assert.deepEqual((await call(b,{op:'mine'})).sets[0].delivery_zone,zone);
});
