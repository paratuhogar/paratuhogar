import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

const window={};
vm.runInNewContext(fs.readFileSync(new URL('../js/offer-settings.js',import.meta.url),'utf8'),{window});
const F=window.PTHOffers;
const sample={"nombre":"Juego de baño","precio":140,"garantia":"1 mes","mensajeria":"Mensajería por costo adicional","descripcion":"Conjunto de sanitario y lavabo pedestal en cerámica blanca - Material: Cerámica de alta calidad, resistente y fácil de limpiar. - Color: Blanco ✅ Lavabo con pedestal Con orificio para grifería monomando, ✅ Inodoro: Botón de descarga superior Tamaño: 640x 380 x 735mm S-Trap: 220mm Tanque incorporado"};
const opts={link:'https://paratuhogar.org/?s=test01',phone:'50000001',alias:'Nombre público'};
const build=(product=sample,preferences={},options={})=>F.compose([product],{...opts,preferences,...options}).text;
const count=(s,re,n=1)=>assert.equal((s.match(re)||[]).length,n,s);

test('sanitary set uses WhatsApp bold, clean measurements, individual benefits and labelled public links',()=>{
 const s=build({...sample,descripcion:sample.descripcion+'<br>Medidas: 640 × 380 × 735 mm'},{tone:'promo'});
 assert.match(s,/^🏠 \*PARA TU HOGAR\*\n\n🚽 \*JUEGO DE BAÑO\*\n\n💰 \*\$140 USD\*/);
 for(const re of [/640 × 380 × 735 mm/g,/640/g,/220 mm/g,/Blanco\b/g,/\*Garantía de 1 mes\*/g,/Mensajería con costo adicional/g,/Pago al recibir/g,/Inodoro con botón/g,/Tanque incorporado/g,/\*Color\* · Blanco/g])count(s,re);
 assert.match(s,/\*Ver más fotos y realizar pedido\*\nhttps:\/\/paratuhogar.org\/\?s=test01/);
 assert.match(s,/Nombre público\nhttps:\/\/wa.me\/5350000001$/);
 assert.doesNotMatch(s,/\*\*|<br>|\n\n\n|undefined|NaN/);
});
test('automatic tone follows the action, explicit styles win, the abbreviated message keeps delivery',()=>{
 const brief=build(sample,{tone:'auto'},{defaultTone:'short'});
 assert.doesNotMatch(brief,/640|Especificaciones|Características/);
 assert.match(brief,/Garantía de 1 mes/);assert.match(brief,/Mensajería con costo adicional/);
 assert.match(build(sample,{tone:'detail'},{defaultTone:'short'}),/640 × 380/);
 const promo=build(sample,{tone:'auto'},{defaultTone:'promo'});
 assert.ok(promo.indexOf('Características')<promo.indexOf('Especificaciones'));
 assert.match(promo,/Escríbeme para hacer tu pedido/);
 const detail=build(sample,{tone:'detail'});
 assert.ok(detail.indexOf('Características')>detail.indexOf('Especificaciones'));
});
test('category-specific facts only use supplied data and respect inverter negation and stated payment terms',()=>{
 for(const [nombre,descripcion,values] of [
  ['Split 1T','12,000 BTU · 1200W · 220V. Inverter.',['12,000 BTU','1200 W','220 V','Tecnología* · Inverter']],
  ['Refrigerador 7.3 pies','Inverter',['7.3 pies','Inverter']],
  ['TV 55"','Resolución: 4K. Android TV.',['55 pulgadas','4K','Android TV']],
  ['Lavadora','Capacidad: 11 kg. Funciones: Lavado y secado.',['11 kg','Lavado y secado']],
  ['Panel solar','550Wp; 48V; Tipo de panel: Monocristalino',['550 Wp','48 V','Monocristalino']]
 ]){
  const s=build({nombre,descripcion});for(const v of values)assert.ok(s.includes(v),s);
  assert.doesNotMatch(s,/✅ ·|\*Garantía|NaN/);
 }
 for(const neg of ['Sin inverter','No tiene tecnología inverter','Inverter: no']){
  const s=build({nombre:'Split',descripcion:neg,mensajeria:'Requiere anticipo'});
  assert.doesNotMatch(s,/Tecnología\* · Inverter|Pago al recibir|BTU/);
 }
});
test('account and image restrictions suppress public fields and omit empty sections',()=>{
 const s=build({...sample,descripcion:sample.descripcion+'; Precio $140 USD; Garantía: 1 mes'},
  {fields:{price:false,description:false,specs:false,warranty:false,delivery:false,link:false,contact:false,emoji:false,dividers:false},signature:'Prueba'});
 assert.equal(s,'*PARA TU HOGAR*\n\n*JUEGO DE BAÑO*');
 assert.doesNotMatch(build(sample,{}, {showPrice:false,showPhone:false,showWarranty:false,showDelivery:false}),/140|wa.me|Garantía|Mensajería|Pago al recibir/);
 assert.match(build(sample,{fields:{description:false}}),/640 × 380/);
 assert.doesNotMatch(build(sample,{fields:{specs:false}}),/640|S-Trap|220mm|Color|Material/);
});
test('no markup, personal data or internal fields reach the description',()=>{
 const s=build({...sample,comision:10,costo_proveedor:99,descripcion:'<p>Prueba</p>Comisión: 10; Ganancia privada; Costo_proveedor: 99; https://bad.test; Contacto del gestor; +53 5555 5555; <script>alert(1)</script>'},{signature:'Consulta a tu gestor'});
 assert.doesNotMatch(s,/comisi[oó]n|ganancia|proveedor|bad\.test|gestor|5555|alert|<|>/i);
 assert.match(s,/Consulta a tu comercial/);
 assert.doesNotMatch(build(sample,{}, {link:'https://paratuhogar.org/?ref=private'}),/ref=|private/);
});
test('one contact and invitations per series, complete texts for each separate card and bundle total',()=>{
 const preferences={signature:'Firma comercial',group:'https://chat.whatsapp.com/GrupoDePrueba',channel:'https://whatsapp.com/channel/CanalDePrueba',invite:'both'};
 const cards=['test01','test02'].map(id=>F.compose([sample],{...opts,preferences,link:'https://paratuhogar.org/?s='+id}));
 for(const s of [cards[0].text,cards[1].text,F.combine(cards)]){
  for(const re of [/PARA TU HOGAR/g,/Firma comercial/g,/GrupoDePrueba/g,/CanalDePrueba/g,/wa\.me/g])count(s,re);
 }
 count(F.combine(cards),/paratuhogar.org/g,2);
 const bundle=F.compose([sample,sample],{...opts,mode:'bundle',promoPrice:270,preferences}).text;
 count(bundle,/Total del conjunto · \$270 USD/g);
 count(bundle,/GrupoDePrueba/g);
 count(bundle,/Mensajería con costo adicional/g);
 const mixed=F.compose([sample,{...sample,mensajeria:'Envío gratis'}],opts).text;
 count(mixed,/Mensajería con costo adicional/g);
 count(mixed,/Envío gratis/g);
});
