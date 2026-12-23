import {readFileSync} from 'node:fs';
import vm from 'node:vm';
import test from 'node:test';
import assert from 'node:assert/strict';

const root={};
const code=readFileSync(new URL('../js/order-prefactura.js',import.meta.url),'utf8');
vm.runInNewContext(code,{window:root,setTimeout,clearTimeout});
const pdf=root.PTHOrderDocument;
const sample={cliente:'Cliente de prueba',ci:'SECRET',direccion:'Calle de ejemplo',totalUSD:335,mensajeria:10,
  referencias:['AA-5'],pago:'USD (Efectivo)',items:[
  {nombre:'A',qty:1,price:270,garantia:'3 meses',path:'/producto/equipo-a/'},
  {nombre:'B',qty:1,price:55,garantia:'1 mes',path:'/producto/equipo-b/'}]};
function record(input=sample,seller={name:'Teresa',phone:'5350000000',url:'https://paratuhogar.org/?s=tienda1',suffix:'?s=tienda1'}){
 const links=[],outputs=[];let page=1;
 const doc=new Proxy({text:(v,x,y)=>outputs.push({v,x,y,page}),link:(x,y,w,h,opt)=>links.push(opt.url),
  getTextWidth:v=>v.length*7,splitTextToSize:v=>[v],addPage:()=>page++,setPage:i=>page=i},{get:(obj,k)=>obj[k]||(()=>{})});
 pdf.draw(doc,pdf.prepare(input),seller);
 return {links,outputs,text:outputs.map(i=>i.v).join(' '),pages:page};
}
test('retail invoice has confirmed reference, inspection notice and USD cash condition',()=>{
 const {pages,text,links}=record();
 assert.equal(pages,1);
 for(const expected of ['FACTURA','Teresa','#AA-5','al mensajero y al comercial de inmediato','Esta factura no acredita el pago.','Total con entrega','$335','REVISA EL PRODUCTO ANTES DE PAGAR','Al firmar y pagar','daños visibles','color, el tamaño y el material','condiciones de la garantía','billetes sin roturas ni manchas','Garantía de 3 meses','Entra y compra en nuestra tienda'])assert.ok(text.includes(expected),expected);
 assert.doesNotMatch(text,/SECRET|https:|tienda1|prefactura|gestor/i);
 assert.match(decodeURIComponent(links.find(l=>l.includes('wa.me'))),/consultar mi factura AA-5/);
 assert.ok(links.includes('https://paratuhogar.org/?s=tienda1'));
 assert.equal(links.filter(l=>l.includes('/producto/')).length,2);
 assert.ok(links.filter(l=>l.includes('paratuhogar.org')).every(l=>l.endsWith('?s=tienda1')));
 assert.ok(links.includes('tel:+5350000000'));
 assert.match(decodeURIComponent(links.find(l=>l.includes('wa.me'))),/5350000000.*AA-5/);
});
test('pickup and transfers do not instruct the customer to hand cash to a courier',()=>{
 const {text}=record({...sample,recogida:true,pago:'Zelle',mensajeria:0,totalUSD:325});
 assert.match(text,/al personal del almacén y al comercial de inmediato/);assert.doesNotMatch(text,/gestor|prefactura/i);
 assert.match(text,/Total al recoger/);assert.match(text,/almacén/);assert.doesNotMatch(text,/mensajero|billetes|Mensajería/);
});
test('a historical total cannot be rewritten using a more recent catalogue price',()=>{
 const {text}=record({...sample,totalUSD:290});
 assert.match(text,/Importe conjunto/);assert.match(text,/\$280/);assert.doesNotMatch(text,/\$270/);
 assert.equal(pdf.prepare({...sample,totalUSD:279.6,items:[sample.items[0]]}).items[0].unit,26960);
});
test('long orders keep the notice, payment instruction and active links together on the last page',()=>{
 const {outputs,pages,text}=record({...sample,items:Array(23).fill(sample.items[0]),totalUSD:6220});
 assert.ok(pages>1);
 assert.equal(outputs.filter(t=>t.v==='FACTURA').length,pages);
 assert.equal(outputs.filter(t=>t.v==='Esta factura no acredita el pago.').length,pages);
 for(const phrase of ['Total con entrega','billetes sin roturas','Al firmar','Consultar por WhatsApp'])assert.equal(outputs.find(t=>t.v.includes(phrase)).page,pages);
 assert.ok(outputs.every(i=>i.y<830));assert.equal((text.match(/REVISA EL PRODUCTO/g)||[]).length,1);
});
test('no seller resolution can promote a generic or different store',async()=>{
 root.PTHAffiliate={uuid:value=>value==='seller'};
 const wrong=await pdf.contact({sellerKey:'seller'},async()=>({id:'other',telefono:'51111111'}));
 assert.equal(wrong.phone,'');assert.deepEqual(record(sample,wrong).links,[]);
});

test('missing contact and payment details still use the customer-facing role',()=>{
 const {text}=record({...sample,pago:''},{phone:'',url:'',suffix:'',name:'Atención al cliente'});
 assert.match(text,/Según lo acordado con el comercial/);
 assert.match(text,/Consulta a tu comercial/);
 assert.doesNotMatch(text,/gestor|prefactura/i);
});
