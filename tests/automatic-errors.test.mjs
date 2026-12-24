import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import {validateSubmission} from '../supabase/functions/secure-data/feedback.mjs';

async function fixture(){
 const events={},reports=[],items=new Map();
 const localStorage={getItem:k=>items.get(k)||null,setItem:(k,v)=>items.set(k,String(v)),removeItem:k=>items.delete(k)};
 const root={crypto,AbortSignal,localStorage,navigator:{onLine:false},location:{pathname:'/'},
  addEventListener:(name,fn)=>events[name]=fn,
  fetch:async(_,options)=>{
   const body=JSON.parse(options.body);
   if(body.action==='login')return Response.json({data:{profile:{id:'gestor',nombre:'Angel'},token:'session'}});
   reports.push(body);
   if(!root.navigator.onLine)throw Error('offline');
   return Response.json({data:{id:body.id}});
  }};
 root.window=root;
 vm.runInNewContext(fs.readFileSync(new URL('../js/secure-data.js',import.meta.url),'utf8'),root);
 const api=root.PTHSecureData;
 await api.login('test','test');
 return {api,events,reports,root,localStorage};
}
const tick=()=>new Promise(resolve=>setImmediate(resolve));
test('offline feedback retries the same validated report without client data',async()=>{
 const {api,events,reports,root}=await fixture();
 const report=()=>api.reportCheckoutError({message:'nombre privado',code:'CHECKOUT_UNAVAILABLE',status:503},'Envío del pedido');
 const ref=report();
 assert.equal(report(),ref);
 await tick();
 assert.equal(reports.length,1);
 assert.ok(validateSubmission(reports[0],{id:'gestor'}).title.includes(ref));
 assert.doesNotMatch(JSON.stringify(reports),/privado|session|Angel/);
 root.navigator.onLine=true;
 events.online();
 await tick();
 assert.deepEqual(reports,[reports[0],reports[0]]);
});
test('no replay across accounts, no arbitrary exception text',async()=>{
 const {events,reports,localStorage}=await fixture();
 events.error({error:new TypeError('privado')});
 await tick();
 localStorage.setItem('pth_secure_token','otra');
 events.online();
 await tick();
 assert.equal(reports.length,1);
 assert.doesNotMatch(JSON.stringify(reports),/privado/);
});
test('retry only a failed quote and report recovery, never submit',async()=>{
 const source=fs.readFileSync(new URL('../js/storefront.js',import.meta.url),'utf8');
 const block=source.slice(source.indexOf('    const checkTotal ='),source.indexOf('    if (quote.error) throw quote.error;',source.indexOf('    const checkTotal =')));
 const ops=[],reports=[];
 const window={navigator:{onLine:true},setTimeout:fn=>fn(),PTHSecureData:{
  checkout:({operation})=>ops.push(operation)===1?{error:{code:'CHECKOUT_UNAVAILABLE'}}:{data:{}},
  reportCheckoutError:(...args)=>reports.push(args)
 }};
 await vm.runInNewContext('(async()=>{let checkoutStage;'+block+'})()',{window,request:{},step(){},waitForCheckout:x=>x,assertSubmissionScope(){},inSubmissionScope:()=>true});
 assert.deepEqual(ops,['quote','quote']);
 assert.equal(reports[0][2],true);
});
