import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
import {createSellerPush,pushUrgency} from '../supabase/functions/seller-push/handler.mjs';

const origin='https://paratuhogar.org',token='a'.repeat(64);
const env={PTH_PUSH_ENABLED:'true',PTH_PUSH_VAPID_SUBJECT:origin,PTH_PUSH_VAPID_PUBLIC_KEY:'B'.repeat(87),
 PTH_PUSH_VAPID_PRIVATE_KEY:'t'.repeat(43),PTH_PUSH_DISPATCH_SECRET:'z'.repeat(43)};
const batch='11111111-1111-4111-8111-111111111111';
const endpoint='https://fcm.googleapis.com/fcm/send/exampleToken';
const subscription={endpoint,keys:{p256dh:'B'.repeat(87),auth:'c'.repeat(22)}};
const save={op:'save',topics:['referral','empty'],subscription,quiet:true};
function fixture({live=true,enabled=true}={}){
 const calls=[],sent=[];
 const db={rpc:async(name,args)=>{
  calls.push({name,...args});
  if(name==='pth_seller_push_settings'){
   if(args.p_session!==createHash('sha256').update(token).digest('hex'))return {data:{error:401}};
   if(args.p_op==='test')return {data:{endpoint,id:batch}};
   return {data:{saved:true}};
  }
  if(args.p_op==='claim')return {data:[{id:batch,kinds:['referral','Client information','new'],customer:'Private',device:batch,lease:'secret'}]};
  return {data:live};
 }};
 const handler=createSellerPush({env:{...env,PTH_PUSH_ENABLED:String(enabled)},db,
  send:async(job,payload,preflight)=>{
   if(!await preflight())return null;
   sent.push(payload);return 201;
  }});
 const request=(body,headers={})=>handler(new Request(origin,{method:'POST',headers,body:JSON.stringify(body)}));
 const user=body=>request(body,{origin,Authorization:'Bearer '+token});
 return {request,user,sent,calls};
}

test('seller auth, permission switch, dispatch secret, topic and endpoint allowlists',async()=>{
 const {request,user,calls}=fixture();
 assert.equal((await request(save)).status,401);
 assert.equal((await request(save,{origin:'https://example.com'})).status,403);
 assert.equal((await user({op:'dispatch'})).status,401);
 assert.equal((await user({...save,owner_id:batch})).status,400);
 assert.equal((await user({...save,topics:['orders']})).status,400);
 assert.equal((await user({...save,subscription:{...subscription,endpoint:'https://example.com/'}})).status,400);
 assert.equal((await user({op:'history',id:'unknown'})).status,400);
 assert.equal(calls.length,0);
 assert.equal((await request({op:'config'},{authorization:'Bearer '+'b'.repeat(64)})).status,401);
 const state=await user({op:'config'});
 assert.deepEqual(await state.json(),{enabled:true,publicKey:env.PTH_PUSH_VAPID_PUBLIC_KEY});
 assert.equal(state.headers.get('access-control-allow-origin'),origin);
 assert.equal((await user(save)).status,200);
 assert.equal(calls.at(-1).p_input.quiet,true);
 assert.equal(JSON.stringify(calls).includes(token),false);
 const off=fixture({enabled:false});
 assert.equal((await off.user(save)).status,503);
 assert.equal((await off.user({op:'remove',endpoint})).status,200);
});

test('dispatch revalidates immediately before delivery and emits no private fields',async()=>{
 for(const live of [true,false]){
  const {request,user,sent,calls}=fixture({live});
  const res=await request({op:'dispatch'},{'x-pth-push-secret':env.PTH_PUSH_DISPATCH_SECRET});
  assert.deepEqual(await res.json(),{processed:1,sent:Number(live)});
  assert.deepEqual(calls.map(c=>c.p_op),['claim','check','finish']);
  assert.equal(calls.at(-1).p_code,live?201:403);
  assert.equal((await user({op:'test',endpoint})).status,live?200:503);
  assert.deepEqual(sent,live?[{version:2,batch,kinds:['referral','new']},{version:2,kinds:['test']}]:[]);
 }
});
test('only sales, collections and orders have high delivery priority, including mixed digests',()=>{
 for(const kind of ['available','commission','paid','delivered','referral']){
  assert.equal(pushUrgency({kinds:['new',kind]}),'high');
 }
 assert.equal(pushUrgency({kinds:['interest','back','drop','raise','new','empty']}),'normal');
 assert.equal(pushUrgency({kinds:['test']}),'normal');
});
test('both worker listeners coexist, filter sensitive data and reject arbitrary navigation',async()=>{
 const listeners={},notifications=[],opened=[];
 const scope={URL,self:{location:{origin},clients:{openWindow:u=>opened.push(u)},
  addEventListener:(event,fn)=>(listeners[event]??=[]).push(fn),
  registration:{showNotification:(title,n)=>notifications.push({title,...n}),getNotifications:async()=>notifications}}};
 const run=f=>runInNewContext(readFileSync(new URL('../'+f,import.meta.url),'utf8'),scope);
 scope.importScripts=u=>run(u.slice(1).split('?')[0]);
 run('service-worker.js');
 const emit=(name,arg)=>Promise.all(listeners[name].map(fn=>fn({...arg,waitUntil:x=>x})));
 const push=data=>emit('push',{data:{json:()=>data}});
 await push({version:1,kind:'orders'});
 await push({version:2,kinds:['referral'],batch:'//example.com'});
 await push({version:2,batch,kinds:['available','delivered','commission'],amount:'$99',name:'Nombre',url:'https://example.com'});
 assert.equal(notifications.length,2);
 const notification=notifications[1];
 assert.match(notification.body,/Pedido entregado/);assert.match(notification.body,/disponible para cobrar/);
 assert.doesNotMatch(JSON.stringify(notification),/99|Nombre|example/);
 await emit('notificationclick',{notification:{...notification,close(){}}});
 assert.deepEqual(opened,[origin+'/index.html?aviso='+batch]);
 await push({version:2,kinds:['test'],name:'Nombre'});
 const test=notifications.at(-1);
 assert.equal(test.title,'Para Tu Hogar · Notificaciones');
 assert.match(test.body,/cuenta comercial.*Mi perfil → Avisos/);
 assert.equal(test.icon,'/icons/icon-192.png');
 assert.equal(test.badge,'/icons/seller-badge-96.png');
 assert.equal(test.data.sellerBatch,'test');
 await push({version:2,kinds:['new','back','empty','Nombre'],batch});
 const digest=notifications.at(-1);
 assert.equal(digest.title,'Para Tu Hogar · Catálogo');
 assert.match(digest.body,/reposiciones, equipos nuevos y otros cambios/);
 assert.doesNotMatch(digest.body,/Nombre/);
 const next=batch.replace(/^1/,'2');
 await push({version:2,kinds:['drop'],batch:next});
 assert.equal(notifications.at(-1).tag,digest.tag);
 assert.equal(notifications.at(-1).data.sellerBatch,next);
 assert.equal(notifications.at(-1).renotify,false);
 await push({version:2,kinds:['empty','referral','new','available'],batch});
 assert.notEqual(notifications.at(-1).tag,digest.tag);
 assert.match(notifications.at(-1).body,/pedido por tu enlace.*más novedades/);
 assert.equal(notifications.at(-1).title,'Para Tu Hogar · Pedidos');
});

test('delivery push wakes only the visible focused tab, without identifiers or polling',async()=>{
 const calls=[],tasks=[];
 let receive;
 const scope={URL,importScripts:()=>{},self:{location:{origin},registration:{showNotification:async()=>{}},
  addEventListener:(name,fn)=>{if(name==='push')receive=fn},
  clients:{matchAll:async()=>[
   {focused:false,visibilityState:'visible',postMessage:()=>assert.fail('unfocused')},
   {focused:true,visibilityState:'hidden',postMessage:()=>assert.fail('hidden')},
   {focused:true,visibilityState:'visible',postMessage:value=>calls.push(JSON.stringify(value))}]}}};
 runInNewContext(readFileSync(new URL('../service-worker.js',import.meta.url),'utf8'),scope);
 for(const kinds of [['new'],['test'],['paid'],['delivered','commission']]){
  receive({data:{json:()=>({version:2,batch,kinds})},waitUntil:p=>tasks.push(p)});
 }
 await Promise.all(tasks);
 assert.deepEqual(calls,['{"type":"PTH_DELIVERY_CHANGED"}']);
});
