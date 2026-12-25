import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import {validateQuery} from '../supabase/functions/secure-data/handler.mjs';
const source=fs.readFileSync(new URL('../js/storefront.js',import.meta.url),'utf8');
test('catalogue and checkout projections use only supported fields and syntax',()=>{
 const load=source.slice(source.indexOf('async function loadProducts()'));
 assert.match(load,/readCatalogueRows\(catalogueRequestToken\)/);
 const reader=fs.readFileSync(new URL('../js/catalogue-start.js',import.meta.url),'utf8');
 assert.match(reader,/\.select\(initialCatalogueColumns\(\)\)/);
 const start=reader.indexOf('function initialCatalogueColumns('),context={};
 vm.runInNewContext(reader.slice(start,reader.indexOf('function readCatalogueRows(',start)),context);
 for(const actor of [null,{id:'g',rol:'gestor'},{id:'s',parent_id:'g',rol:'gestor'},{id:'a',rol:'admin'}]){
  const columns=context.initialCatalogueColumns();
  assert.doesNotThrow(()=>validateQuery({table:'productos',columns,orders:[{column:'nombre',ascending:true}]},actor));
  const fields=columns.split(',');assert.equal(fields.includes('descripcion'),false);
  for(const field of ['id','precio','comision','tamaño_envio','garantia','image1','image2','image3','ficha_pdf'])assert.ok(fields.includes(field),field+' remains available');
 }
 const checkout=source.match(/\.select\('([^']*tamaño_envio[^']*)'\)/)?.[1];
 assert.ok(checkout,'extract actual checkout projection');
 assert.doesNotThrow(()=>validateQuery({table:'productos',columns:checkout},null));
 for(const fields of ['id,tamaño_envio()','id,tamaño_envio:precio','id,otra_ñ'])assert.throws(()=>validateQuery({table:'productos',columns:fields},null),/Selecciona únicamente/);
 assert.throws(()=>validateQuery({table:'pedidos',columns:'id,tamaño_envio'},null),/Selecciona únicamente/);
});

test('only a fresh direct visit can read rows before storefront, pinned to the anonymous session',async()=>{
 const reader=fs.readFileSync(new URL('../js/catalogue-start.js',import.meta.url),'utf8');
 async function run({key,search='',light=false,online=true,blocked=false,path='/',failed=false}={}){
  const requests=[];
  const client={from(table){
   const chain={
    select(){return this},eq(){return this},order(){return this},
    maybeSingle(){return failed?{error:true}:{data:{valor:'v1'}}},
    forSession(token){requests.push([table,token]);return {data:[]}}
   };
   return chain;
  }};
  const window={navigator:{onLine:online},location:{pathname:path,search,hash:''},
   document:{documentElement:{hasAttribute:()=>light}},
   localStorage:{getItem(k){if(blocked)throw Error('blocked');return k===key?'stored':null}}};
  vm.runInNewContext(reader,{window,URLSearchParams,supabase:{createClient:()=>client}});
  await new Promise(resolve=>setImmediate(resolve));
  const result=await window.PTHInitialRevision?.();
  assert.equal(window.PTHInitialRevision?.()??null,null,'revision is single use');
  assert.equal(Boolean(result?.publicRows),requests.length===1);
  return requests;
 }
 assert.deepEqual(await run(),[['productos',null]]);
 for(const key of ['pth_session','pth_secure_token','pth_secure_token_expired','pth_referrer_smart',
  'pth_referrer','pth_offline_context_v1','pth_catalogo_cache:public'])assert.deepEqual(await run({key}),[],key);
 for(const options of [{search:'?ref=vendedor'},{search:'?s=abc'},{light:true},{online:false},
  {blocked:true},{path:'/producto/prueba/'},{failed:true}])assert.deepEqual(await run(options),[]);
});
