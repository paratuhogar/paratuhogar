import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import {validateQuery} from '../supabase/functions/secure-data/handler.mjs';
const source=fs.readFileSync(new URL('../js/storefront.js',import.meta.url),'utf8');
test('catalogue and checkout projections use only supported fields and syntax',()=>{
 const load=source.slice(source.indexOf('async function loadProducts()'));
 assert.match(load,/\.select\(initialCatalogueColumns\(anonymousCatalogueSource\)\)/);
 const start=source.indexOf('function initialCatalogueColumns('),context={};
 vm.runInNewContext(source.slice(start,source.indexOf('async function loadProducts()',start)),context);
 for(const actor of [null,{id:'g',rol:'gestor'},{id:'s',parent_id:'g',rol:'gestor'},{id:'a',rol:'admin'}]){
  const columns=context.initialCatalogueColumns(!actor);
  assert.doesNotThrow(()=>validateQuery({table:'productos',columns,orders:[{column:'nombre',ascending:true}]},actor));
  if(actor)assert.equal(columns,'*','verified actors retain their full projection');
  else{
   const fields=columns.split(',');assert.equal(fields.includes('descripcion'),false);
   for(const field of ['id','precio','comision','tamaño_envio','garantia','image1','image2','image3','ficha_pdf'])assert.ok(fields.includes(field),field+' remains available');
  }
 }
 const checkout=source.match(/\.select\('([^']*tamaño_envio[^']*)'\)/)?.[1];
 assert.ok(checkout,'extract actual checkout projection');
 assert.doesNotThrow(()=>validateQuery({table:'productos',columns:checkout},null));
 for(const fields of ['id,tamaño_envio()','id,tamaño_envio:precio','id,otra_ñ'])assert.throws(()=>validateQuery({table:'productos',columns:fields},null),/Selecciona únicamente/);
 assert.throws(()=>validateQuery({table:'pedidos',columns:'id,tamaño_envio'},null),/Selecciona únicamente/);
});
