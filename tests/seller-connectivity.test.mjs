import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import fs from 'node:fs';
import {sessionFixture} from './fixtures/session-infrastructure.mjs';
import {createHandler} from '../supabase/functions/secure-data/handler.mjs';
const source=fs.readFileSync('js/secure-data.js','utf8');
const product='30000000-0000-4000-8000-000000000003';
const actor='10000000-0000-4000-8000-000000000001';
const payload={action:'save_seller_price',product,price:110,share:3,visible:true,expected:[],confirm:false};
const saved={id:product,nuevo_precio:110,comision_subgestor:3,visible_subgestor:true};
for (const lost of [true,false]) test('a lost order response checks the same signed receipt and never submits again, complete='+lost,async()=>{
 const calls=[];
 const root={localStorage:{getItem:()=>null,removeItem(){},setItem(){}},location:{pathname:'/'},AbortSignal,async fetch(url,opt){
   const b=JSON.parse(opt.body);calls.push([b.operation,b.attempt]);
   if(b.operation==='submit')throw Error('connection lost');
   return Response.json({data:{complete:lost,confirmed:lost?[{reference:'A1',proveedor:'A'}]:[]},error:null});
 }};root.window=root;vm.runInNewContext(source,root);
 const result=await root.PTHSecureData.checkout({operation:'submit',attempt:'signed-attempt'});
 assert.deepEqual(calls,[['submit','signed-attempt'],['receipt','signed-attempt']]);
 if(lost)assert.equal(result.data.confirmed[0].reference,'A1');else assert.equal(result.error.code,'ORDER_OUTCOME_UNKNOWN');
});
test('save action uses the verified account only, requires exact receipt and refuses stale edits',async()=>{
 const f=await sessionFixture();const requests=[];
 f.rows.gestores[0].id=actor;f.rows.pth_secure_sessions[0].gestor_id=actor;
 let result={data:saved};
 const db={from:table=>({select(){return this},eq(){return this},gt(){return this},maybeSingle:()=>({data:f.rows[table][0]})}),
   rpc(name,args){requests.push([name,args]);return result}};
 const handler=createHandler({db,checkoutSecret:'only-for-local-test-fixtures-1234'});
 const send=async(body,token=f.token)=>handler(new Request('http://localhost',{method:'POST',body:JSON.stringify(body),headers:{Authorization:'Bearer '+token}}));
 assert.equal((await send(payload,'')).status,401);
 assert.equal((await send({...payload,gestor:'Other'})).status,400);
 assert.equal(requests.length,0);
 assert.deepEqual((await (await send(payload)).json()).data,saved);
 assert.equal(requests[0][0],'pth_save_seller_price');assert.equal(requests[0][1].p_actor,actor);
 result={data:{...saved,nuevo_precio:111}};assert.equal((await send(payload)).status,503);
 result={error:{code:'PPC01'}};assert.equal((await send(payload)).status,409);
});

test('temporary checkout failures expose a diagnostic operation without identifiers or order contents',async t=>{
 const events=[];
 t.mock.method(console,'warn',msg=>events.push(msg));
 const db={from(){throw Error('private-database-error')}};
 const handler=createHandler({db,checkoutSecret:'only-for-local-test-fixtures-1234'});
 const response=await handler(new Request('http://localhost',{method:'POST',
   body:JSON.stringify({action:'checkout',operation:'submit',cliente:'PRIVATE_USER'}),headers:{Authorization:'Bearer '+'a'.repeat(64)}}));
 assert.equal(response.status,503);
 assert.deepEqual(events,['secure-data temporarily unavailable: checkout.submit']);
});
