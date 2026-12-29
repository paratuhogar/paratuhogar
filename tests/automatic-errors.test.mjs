import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import {validateSubmission} from '../supabase/functions/secure-data/feedback.mjs';

async function fixture(){
 const events={},reports=[],items=new Map();
 const localStorage={getItem:k=>items.get(k)||null,setItem:(k,v)=>items.set(k,String(v)),removeItem:k=>items.delete(k)};
 const root={crypto,URL,AbortSignal,localStorage,navigator:{onLine:false},location:{pathname:'/',origin:'https://shop.test'},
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

test('reports retain only known source positions, sections and browser identifiers',async()=>{
 const {events,reports,root}=await fixture();
 root.navigator.onLine=true;
 const visible={getClientRects:()=>[{}]};
 root.document={querySelector:s=>s==='#sec-catalogo'?visible:null};
 const error=new ReferenceError("Cannot access 'totalPedido' before initialization");
 const event={error,filename:'https://shop.test/?ref=privado#pedido',lineno:300,colno:21};
 events.error(event);
 events.error(event);
 events.error({...event,colno:22});
 root.document={querySelector:s=>s==='#cart-modal'?visible:null};
 events.error(event);
 events.error({...event,error:new ReferenceError('otraClave is not defined')});
 await tick();
 assert.equal(reports.length,4);
 const rows=reports.map(body=>validateSubmission(body,{id:'gestor'}));
 assert.ok(rows.every(row=>row.page==='/index.html'&&row.screenshot===null));
 assert.match(rows[0].workflow,/Sección Catálogo · Identificador totalPedido · index.html:300:21$/);
 assert.match(rows[1].workflow,/index.html:300:22$/);
 assert.match(rows[2].workflow,/Sección Carrito y pedido/);
 assert.match(rows[3].workflow,/Identificador otraClave/);
 assert.doesNotMatch(JSON.stringify(rows),/privado|shop\.test|session|Cannot access|Angel/);
});
test('fallback to first stack frame for Safari, Firefox and Chrome without leaking query strings',async()=>{
 const {events,reports}=await fixture();
 for(const [message,stack] of [
  ["Can't find variable: abrirVista","fn@https://shop.test/js/sala-sales.mjs?v=gestor1:31:15\nprivado"],
  ["can't access lexical declaration 'saldo' before initialization","@https://shop.test/index.html?privado:18:52"],
  ["calcular is not defined","ReferenceError: privado\n    at foo (https://shop.test/js/gestor-panel.js?perfil=privado:4:591)"]
 ])events.unhandledrejection({reason:{name:'ReferenceError',message,stack}});
 await tick();
 assert.equal(reports.length,3);
 assert.match(reports[0].workflow,/Identificador abrirVista · js\/sala-sales.mjs:31:15$/);
 assert.match(reports[1].workflow,/Identificador saldo · index.html:18:52$/);
 assert.match(reports[2].workflow,/Identificador calcular · js\/gestor-panel.js:4:591$/);
 assert.doesNotMatch(JSON.stringify(reports),/privado|shop\.test|perfil|fn@/);
});
test('untrusted values, broken DOM and incomplete locations do not leak or suppress reports',async()=>{
 const {events,reports,root}=await fixture();
 root.document={querySelector:()=>({dataset:{panel:'privado'},getClientRects(){throw Error('privado')}})};
 events.error({error:new ReferenceError('cliente privado is not defined'),filename:'https://other.test/js/secure-data.js',lineno:3,colno:2});
 events.error({error:new TypeError('privado'),filename:'https://shop.test/js/privado.js',lineno:3,colno:2});
 events.error({error:{name:'ReferenceError',message:'cliente12345678 is not defined',get stack(){throw Error('privado')}},filename:'https://shop.test/index.html',lineno:4,colno:6});
 events.error({error:new SyntaxError('privado'),filename:'https://shop.test/js/secure-data.js',lineno:3,colno:0});
 await tick();
 assert.equal(reports.length,4);
 assert.doesNotMatch(JSON.stringify(reports),/privado|other.test|12345678|Identificador|:3:2/);
 assert.match(reports[2].workflow,/index.html:4:6$/);
 assert.match(reports[3].workflow,/js\/secure-data.js:3$/);
});
test('different locations still respect the limit of eight reports per minute',async()=>{
 const {events,reports}=await fixture();
 for(let i=1;i<=12;i++)events.error({error:new ReferenceError('missing is not defined'),filename:'https://shop.test/index.html',lineno:i,colno:1});
 await tick();
 assert.equal(reports.length,8);
});
