import test from 'node:test';
import assert from 'node:assert/strict';
import form from '../js/checkout-form-shared.js';
import {deliveryCost,expressDelivery} from '../supabase/functions/secure-data/checkout.mjs';
import {offerMessages} from '../js/sales-messages.mjs';

const delivery={municipio:'Centro Habana',localidad:'Todo el municipio',pickup:false};
const tariff={...delivery,precio_pequeno:3,precio_mediano:5,precio_grande:10,precio_expres_grande:19,minutos_expres_grande:90};
const item=(id,mensajeria,qty=1,size='Grande')=>({id,nombre:id,mensajeria,qty,tamaño_envio:size,disponible:'SI',precio:99,garantia:'Sin garantía'});
const free=item('Mountain Brisa','Gratis',4),freeSmall=item('Yoazaky','Mensajería gratis',1,'Pequeño');
const paid=item('Mousepad','Mensajería por costo adicional',1,'Pequeño');
const pickup=item('VEDCA','Recogida en almacén');
const args=lines=>({...delivery,lines,tariffs:[tariff]});
const raw=products=>products.map(p=>({producto_id:p.id,cantidad:p.qty}));
test('ordinary shipping excludes free products from size, quantity and supplier rules',()=>{
 for(const [products,expected] of [[[free],0],[[freeSmall],0],[[free,freeSmall],0],[[free,paid],3],[[free,{...paid,qty:4}],4.5],[[{...free,proveedor:'A'},paid],3],[[{...free,mensajeria:'No gratis',qty:1}],10]]){
  assert.equal(form.shipping(args(products)),expected);
  assert.equal(deliveryCost(products,raw(products),delivery,tariff),expected);
 }
 assert.equal(form.shipping({...args([free]),municipio:''}),null);
 assert.equal(form.expressOffer(args([free])).price,19);
 assert.equal(expressDelivery([free],raw([free]),delivery,tariff).price,19);
});
test('store pickup is mandatory across all suppliers, including express',()=>{
 for(const products of [[pickup],[paid,pickup],[free,{...pickup,id:'Challenger'}]]){
  assert.equal(form.shipping(args(products)),null);
  assert.equal(form.expressOffer(args(products)),null);
  assert.equal(form.shipping({...args(products),pickup:true}),0);
  assert.equal(deliveryCost(products,raw(products),{pickup:true}),0);
  for(const fn of [deliveryCost,expressDelivery])assert.throws(()=>fn(products,raw(products),delivery,tariff),{checkoutCode:'DELIVERY_UNAVAILABLE'});
 }
});
test('public terms in a saved quote reflect the live products and do not invent coverage',()=>{
 for(const term of ['0','0 días','Sin garantía'])assert.equal(form.warrantyLabel(term),'Sin garantía');
 assert.equal(form.warrantyLabel(' '),'Por confirmar');
 for(const [p,caption] of [[free,/ordinario gratis/i],[pickup,/solo recogida/i]]){
  const {detailed}=offerMessages({kind:'quote',items:[{id:p.id,qty:1}]},()=>p,'https://paratuhogar.org/',12);
  assert.match(detailed,caption);assert.match(detailed,/Sin garantía/);assert.doesNotMatch(detailed,/111 USD/);
 }
});

import {fixture} from './fixtures/new-checkout.mjs';
test('confirmed checkout keeps explicit warranty, free delivery and a single attempt',async()=>{
 const f=await fixture();
 for(const p of f.rows.productos)Object.assign(p,{garantia:'Sin garantía',mensajeria:p.id==='pA'?'Gratis':'Mensajería gratis'});
 const q=await f.quote();
 assert.equal(q.error,null);
 for(const t of q.data.terms){
  assert.match(t.garantia_venta,/Sin garantía/);
  assert.equal(t.garantia_dias,null);
  assert.equal(t.costo_mensajeria,0);
 }
 assert.equal((await f.submit(q)).data.complete,true);
 assert.equal((await f.submit(q)).data.complete,true);
 assert.equal(f.rows.pedidos.length,3);
});
test('a pickup-only item blocks the delivery quote, permits pickup, and never fills a missing warranty',async()=>{
 const f=await fixture();
 f.rows.productos[1].mensajeria='Recogida en almacén';
 assert.equal((await f.quote()).error.code,'DELIVERY_UNAVAILABLE');
 assert.equal(f.writes,0);
 f.body.delivery={pickup:true,municipio:'',localidad:''};
 for(const i of f.body.inputs)Object.assign(i,{municipio:'Almacén',direccion:'Recogida presencial en almacén'});
 f.rows.productos[0].garantia='';
 assert.equal((await f.quote()).error.code,'PRODUCT_UNAVAILABLE');
 f.rows.productos[0].garantia='Sin garantía';
 const q=await f.quote();
 assert.equal(q.error,null);
 assert.equal((await f.submit(q)).data.complete,true);
 assert.ok(q.data.terms.every(t=>t.costo_mensajeria===0));
});
