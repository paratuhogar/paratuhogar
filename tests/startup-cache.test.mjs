import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
const root=new URL('../',import.meta.url);
const source=fs.readFileSync(new URL('service-worker.js',root),'utf8');
function fixture(network,clock=setTimeout){const events={},entries=new Map(),opened=[],deleted=[];let offline=false;
 const cache={addAll:async urls=>{for(const request of urls){const u=new URL(request.url).pathname+new URL(request.url).search;assert.ok(fs.existsSync(new URL(new URL(u,'https://paratuhogar.org').pathname.slice(1),root)),u+' exists');entries.set(u,new Response(u.endsWith('.html')?fs.readFileSync(new URL(u.slice(1),root),'utf8'):u,{headers:{'content-type':u.endsWith('.html')?'text/html':u.includes('.css')?'text/css':u.includes('.js')?'application/javascript':'image/png'}}));}},put:async(k,v)=>entries.set(typeof k==='string'?k:new URL(k.url).pathname+new URL(k.url).search,v),match:async k=>entries.get(typeof k==='string'?k:new URL(k.url).pathname+new URL(k.url).search)?.clone()};
 const ctx={importScripts:()=>{},URL,Request,Response,setTimeout:clock,clearTimeout,console,self:{location:{origin:'https://paratuhogar.org'},addEventListener:(n,f)=>events[n]=f,clients:{claim:async()=>{}},skipWaiting(){}},caches:{open:async name=>{opened.push(name);return cache;},keys:async()=>['pth-public-static-2026-10-02-lowdata1','pth-public-static-2026-10-02-lowdata2','pth-public-static-2026-10-02-fasttools1','pth-public-static-2026-10-02-fasttools2','pth-public-static-2026-10-02-quickstory1','pth-public-static-2026-10-02-review1','pth-public-images-v1','unrelated-cache'],delete:async name=>{deleted.push(name);return true;},match:cache.match},fetch:network||(async()=>{if(offline)throw Error('offline');return new Response('current public shell');})};
 vm.runInNewContext(source,ctx);return {events,entries,opened,deleted,offline(){offline=true;}};
}
test('readiness acknowledges only a fully persisted application shell and rejects eviction',async()=>{
 const f=fixture();let installing;f.events.install({waitUntil:p=>installing=p});await installing;
 const check=async()=>{let work,result;f.events.message({data:{type:'PTH_CHECK_OFFLINE_SHELL'},ports:[{postMessage:value=>result=value}],waitUntil:p=>work=p});await work;return result;};
 assert.equal((await check()).ready,true);f.entries.delete('/js/offline-checkout-copy.js?v=20261230-offline1');assert.equal((await check()).ready,false);
});
test('normal public template and local SDK reopen without private response or product image precaching',async()=>{const f=fixture();let install;f.events.install({waitUntil:p=>install=p});await install;
 for(const resource of ['/offline-catalog.html','/offline.html','/js/low-connectivity.js?v=20261230-offline1','/js/offline-catalog.js?v=20261002-lowdata2','/css/offline-catalog.css?v=20261002-lowdata1','/js/product-images.js?v=20261219-caja1'])assert.ok(f.entries.has(resource));
 for(const resource of ['/index.html','/css/sala.css?v=tvrojo1','/js/storefront-support.min.js?v=20261229-posventa1','/js/vendor/supabase-2.57.4.js','/js/storefront.min.js?v=20261230-offline1','/js/pending-checkout-storefront.min.js?v=20261230-offline1','/css/storefront-support.css?v=20261128-perf2','/js/checkout-form-shared.js?v=20261230-offline1','/js/offline-checkout-copy.js?v=20261230-offline1'])assert.ok(f.entries.has(resource));
 const core = fs.readFileSync(new URL('js/storefront.min.js',root),'utf8');
 assert.ok(core.includes('PTHSala')&&core.includes('sala-viewer.mjs'),'TV selector is in the offline core with the viewer loaded on demand');
 assert.equal(f.entries.has('/js/sala.js'),false);
 const support = fs.readFileSync(new URL('js/storefront-support.min.js',root),'utf8');
 for (const api of ['PTHQuestionnaire','PTHRegistrationSteps','PTHCheckoutConfirmation','PTHOfflineStorefrontAdapter'])
   assert.ok(support.includes(api),api+' remains bundled in the offline shell');
 assert.equal([...f.entries.keys()].some(u=>/img_productos|functions\/v1|feedback\.html|notifications\.html|servicios\.html|service-(?:ui|page|model)|pedidos|secure_sessions/.test(u)),false);
 assert.ok(f.entries.has('/offline-order.html'));
 assert.ok(f.entries.has('/js/secure-data.min.js?v=20261230-offline1'),'static gateway adapter only; API responses are never cached');
});
test('cached root remains available offline; private routes get only offline fallback',async()=>{const f=fixture();let p;f.events.install({waitUntil:x=>p=x});await p;f.offline();
 for(const [url,expected] of [['/','/index.html'],['/?ref=cuenta','/index.html'],['/index.html','/index.html'],['/producto/modelo/','/index.html'],['/offline-catalog.html','/offline-catalog.html'],['/offline-catalog.html?catalog_q=panel','/offline-catalog.html'],['/offline-order.html','/offline-order.html'],['/offline-order.html?x=1','/offline-order.html'],['/feedback.html','/offline.html'],['/notifications.html','/offline.html'],['/servicios.html','/offline.html'],['/catalog-maker.html','/offline.html']]){let response;f.events.fetch({request:{method:'GET',mode:'navigate',url:'https://paratuhogar.org'+url},respondWith:x=>response=x});assert.equal(await (await response).text(),fs.readFileSync(new URL(expected.slice(1),root),'utf8'));}
});
test('service worker never intercepts protected API or POST responses',()=>{const f=fixture();for(const req of [{method:'POST',url:'https://paratuhogar.org/'},{method:'GET',url:'https://ljqwaovevfatkiigirhf.supabase.co/functions/v1/secure-data'}])f.events.fetch({request:req,respondWith:()=>assert.fail('must not cache protected response')});});
test('the public wallet display is available offline but its private operations are never cached',async()=>{
 const f=fixture();let install;f.events.install({waitUntil:p=>install=p});await install;
 for(const path of ['/js/points-wallet.js?v=20261224-cabecera1','/css/points-wallet.css?v=20261122-workui1'])assert.ok(f.entries.has(path),'public wallet display in the shell');
 f.events.fetch({request:{method:'POST',url:'https://ljqwaovevfatkiigirhf.supabase.co/functions/v1/secure-data',body:JSON.stringify({action:'points_wallet',operation:'summary'})},respondWith:()=>assert.fail('private wallet must bypass cache')});
});
test('catalogue upgrade installs the new reader and removes only previous static caches',async()=>{
 const f=fixture();let p;f.events.install({waitUntil:value=>p=value});await p;
 assert.deepEqual(f.opened,['pth-public-static-2026-12-30-offline1']);
 assert.ok(f.entries.has('/css/storefront-support.css?v=20261128-perf2'));
 assert.ok(source.includes("'/js/gestor-panel.js?v=20261229-tvrojo1'"));
 assert.ok(f.entries.has('/js/gestor-ranking.js?v=20261222-academia4'));
 assert.ok(f.entries.has('/js/offline-catalog.js?v=20261002-lowdata2'));
 assert.equal(f.entries.has('/js/offline-catalog.js?v=20261002-lowdata1'),false);
 f.events.activate({waitUntil:value=>p=value});await p;
 assert.deepEqual(f.deleted,['pth-public-static-2026-10-02-lowdata1','pth-public-static-2026-10-02-lowdata2','pth-public-static-2026-10-02-fasttools1','pth-public-static-2026-10-02-fasttools2','pth-public-static-2026-10-02-quickstory1','pth-public-static-2026-10-02-review1']);
});
test('reader, storefront and notification registrars agree on the release worker version',()=>{
 const read=file=>fs.readFileSync(new URL(file,root),'utf8');
 assert.match(read('offline-catalog.html'),/offline-catalog\.js\?v=20261002-lowdata2/);
 assert.match(read('index.html'),/pwa\.js\?v=20261230-offline1/);
 assert.match(read('js/pwa.js'),/SW_VERSION = '20261006-ready1'/);
 assert.match(read('js/admin-push-registration.mjs'),/service-worker\.js\?v=20261006-ready1/);
 assert.match(read('js/admin-push-page.mjs'),/admin-push-registration\.mjs\?v=20261006-ready1/);
 assert.match(read('notifications.html'),/admin-push-page\.mjs\?v=20261006-ready1/);
 assert.match(source,/\/js\/pwa\.js\?v=20261230-offline1/);
});
test('the storefront accepts the installed complete worker and still rejects an evicted asset',async()=>{
 const f=fixture();let install;f.events.install({waitUntil:p=>install=p});await install;
 const page=fs.readFileSync(new URL('js/pending-checkout-storefront.js',root),'utf8');
 const start=page.indexOf('  function requestOfflineShell('),end=page.indexOf('  async function checkReadiness(',start);
 class Channel{constructor(){const one=this.port1={onmessage:null,close(){}};this.port2={postMessage:data=>one.onmessage?.({data})};}}
 const worker={postMessage(data,ports){f.events.message({data,ports,waitUntil:()=>{}});}};
 const context={shellVersion:page.match(/const shellVersion = '([^']+)'/)[1],MessageChannel:Channel,setTimeout,clearTimeout,navigator:{serviceWorker:{ready:Promise.resolve({waiting:null}),controller:worker}}};
 vm.runInNewContext(page.slice(start,end),context);
 assert.equal((await context.requestOfflineShell()).ready,true,'a complete current worker must not be rejected because the screen expects an older cache');
 f.entries.delete('/offline.html');assert.equal((await context.requestOfflineShell()).ready,false,'readiness must still verify every persisted required asset');
});

test('the consolidated display stylesheet is required for offline readiness', async () => {
 const f = fixture();
 let installing;
 f.events.install({waitUntil: promise => installing = promise});
 await installing;
 const stylesheet = '/css/storefront-support.css?v=20261128-perf2';
 assert.ok(f.entries.has(stylesheet), 'the shell must cache the consolidated styles');
 f.entries.delete(stylesheet);
 let work, result;
 f.events.message({
  data: {type: 'PTH_CHECK_OFFLINE_SHELL'},
  ports: [{postMessage: value => result = value}],
  waitUntil: promise => work = promise
 });
 await work;
 assert.equal(result.ready, false, 'evicted display styles must invalidate readiness');
});

test('constrained visits reuse only a compatible generic home, with live navigation on reload or mismatch',async()=>{
 const f=fixture();let installing;f.events.install({waitUntil:p=>installing=p});await installing;
 async function open(path,cache='default',headers={'Save-Data':'on'}){
   let response;
   f.events.fetch({request:{method:'GET',mode:'navigate',url:'https://paratuhogar.org'+path,headers:new Headers(headers),cache},respondWith:p=>response=p});
   return (await response).text();
 }
 assert.equal(await open('/?ref=seller'),fs.readFileSync(new URL('index.html',root),'utf8'));
 assert.equal(await open('/','reload'),'current public shell');
 assert.equal(await open('/','default',{}),'current public shell');
 assert.equal(await open('/servicios.html'),'current public shell');
 assert.equal(await open('/','default',{'Save-Data':'on',authorization:'Bearer synthetic'}),'current public shell');
 f.entries.set('/index.html',new Response('<html>mismatch</html>'));
 assert.equal(await open('/index.html'),'current public shell');
});
test('use a checked public template only for temporary navigation failures or a stalled home',async()=>{
 let status=503;
 const f=fixture(async()=>status?new Response('server',{status}):new Promise(()=>{}),fn=>setTimeout(fn,1));
 let work;f.events.install({waitUntil:value=>work=value});await work;
 const open=(path='/',headers={})=>{
   let response;
   f.events.fetch({request:{method:'GET',mode:'navigate',headers:new Headers(headers),url:'https://paratuhogar.org'+path},respondWith:p=>response=p});
   return response;
 };
 for(status of [500,502,503,504,0]){
   assert.match(await (await open('/producto/equipo/')).text(),/pth-offline-shell-version/);
 }
 for(status of [401,403,404,429])assert.equal((await open()).status,status);
 status=503;
 assert.equal(open('/functions/v1/secure-data'),undefined);
 for(const path of ['/admin','/private'])assert.equal((await open(path)).status,503);
 assert.equal((await open('/',{authorization:'Bearer test'})).status,503);
 f.entries.set('/index.html',new Response('<html>expired</html>',{headers:{'content-type':'text/html'}}));
 assert.equal((await open()).status,503);
});
