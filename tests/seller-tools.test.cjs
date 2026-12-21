const test=require('node:test'),assert=require('node:assert/strict');
const api=require('../js/seller-tools.js'),MiniSearch=require('../js/vendor/minisearch-7.2.0.min.js');
const rules=require('../js/checkout-form-shared.js');
const zone={municipio:'Plaza',localidad:'Vedado'};
const fees={Plaza:{Vedado:{pq:3,md:5,gr:10},'Vedado Nuevo':{pq:5,md:7,gr:12}}};
const a={nombre:'Lavadora automática 10 kg',categoria:'Lavado',precio:270,tamaño_envio:'Mediano',garantia:'3 meses',proveedor:'B',comision:27,gestor:'Privado'};
const b={...a,nombre:'Lavadora pequeña 9 kg',precio:300,tamaño_envio:'Grande',garantia:'1 mes'};
const row=p=>api.customerRow(p,api.quote(p,zone,fees,rules),rules);

test('budgets, delivery, exact capacity and spelling variants work together',()=>{
 const plan=api.parse('Busco una labadora de 10 kilos hasta $320 con mensajería en el Vedado.',fees);
 assert.equal(plan.place.localidad,'Vedado');assert.equal(plan.max,320);assert.equal(plan.strict,false);
 assert.equal(plan.words,'labadora 10kg');assert.ok(plan.delivery);
 const idx=api.buildIndex([a,b,{...a,nombre:'Lavadora de 110 kg'}],MiniSearch);
 assert.deepEqual(api.lookup(idx,plan.words).map(x=>x.id),[0]);
 assert.equal(api.parse('menos de 320 USD').strict,true);
 assert.equal(api.parse('hasta 320,50').max,320.5);
 assert.equal(api.parse('hasta $1,200.').max,1200);
 for(const q of ['con 10 kilos','hasta 12000 BTU','lavadora M320','hasta 320 CUP'])assert.equal(api.parse(q).max,null,q);
});
test('localities are exact and ambiguous names cannot assign a destination',()=>{
 assert.equal(api.parse('en Vedado Nuevo',fees).place.localidad,'Vedado Nuevo');
 assert.equal(api.parse('para Vedado',{...fees,Otro:{Vedado:{}}}).place,null);
 assert.equal(api.parse('para Veda',fees).place,null);
 assert.equal(api.parse('en Eléctrico (1)',{Zona:{'Eléctrico (1)':{}}}).place.municipio,'Zona');
});
test('each quote uses the real delivery rule for one unit, even for free and pickup orders',()=>{
 assert.equal(row(a).total,275);assert.equal(row(b).total,310);
 assert.equal(row({...a,mensajeria:'Gratis'}).total,270);
 assert.equal(row({...a,mensajeria:'Recogida en almacén'}).pickup,true);
 assert.equal(row({...a,categoria:'Mayorista'}).fee,0);
 for(const destination of [null,{municipio:'Plaza',localidad:'Otra'}]){
  const delivery=api.quote(a,destination,fees,rules);
  assert.equal(delivery.fee,null);assert.equal(api.customerRow(a,delivery,rules).total,null);
 }
});
test('public text has final prices, savings, actual warranty and no private prices or fields',()=>{
 const pair=[row({...a,garantia:null}),row({...b,garantia:0})];
 const text=api.caption(pair,'Vedado');
 assert.match(text,/275 USD/);assert.match(text,/310 USD/);assert.match(text,/ahorras \$35 USD/);
 assert.match(text,/Garantía por confirmar/);assert.match(text,/Sin garantía/);
 assert.doesNotMatch(text,/confirmar de garantía|garantía de garantía/);
 assert.doesNotMatch(JSON.stringify(pair)+text,/comision|proveedor|gestor|Privado/);
});
