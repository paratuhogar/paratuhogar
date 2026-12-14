import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {serviceWhatsAppURL} from '../js/service-ui.mjs';

const row={
  id:21,author:'Gestora de prueba',state:'new',created_at:'2026-12-13T17:01:00Z',
  client:{name:'Ana & José',phone:'50000000',address:'Calle #1 &phone=0',municipality:'Playa',date:'2026-12-28',notes:'Por la tarde\n*prueba*'},
  job:{service:'climate',task:'both',tons:'1.5',quantity:'2',floor:'0',origin:'Centro Habana'},
  rule:{type:'percent',value:750},estimate:{total:9000,pending:['Acceso y traslado']}
};
const chat=data=>new URL(serviceWhatsAppURL({...row,...data},'5351111111'));
const message=data=>chat(data).searchParams.get('text');

test('service receipt addresses the same shop as checkout and encodes a single private message',async()=>{
  const code=await readFile(new URL('../js/storefront.js',import.meta.url),'utf8');
  const url=chat(),text=message();
  assert.equal(url.origin+url.pathname,'https://api.whatsapp.com/send');
  assert.equal(url.searchParams.get('phone'),code.match(/const PHONE_DUENO_TIENDA = "(\d+)"/)[1]);
  assert.deepEqual([...url.searchParams.keys()],['phone','text']);
  for(const field of ['#SRV-21','13/12/2026','Ana & José','50000000','Calle #1 &phone=0','Playa','28/12/2026',
    'Por la tarde prueba','Desmontaje y montaje','1,5 T','Cantidad de equipos: 2','Piso: 0','Centro Habana',
    '90,00 USD','Acceso y traslado','Gestora de prueba','5351111111','Comisión','7,5 %','6,75 USD'])
    assert.ok(text.includes(field),field);
  assert.doesNotMatch(text,/undefined|null|acreditada/i);
});

test('manual delivery shows the rule with no invented amount, quote uses exact cent rounding',()=>{
  const data={job:{service:'delivery',task:'freight',origin:'Almacén',goods:'Caja',weight:'12',distance:'6.5'},estimate:{total:null,pending:[]}};
  const text=message(data);
  for(const part of ['Almacén','Dirección de entrega','Caja','Peso (kg): 12','Distancia (km): 6.5','Por valorar','7,5 %','Por calcular'])assert.ok(text.includes(part),part);
  assert.doesNotMatch(text,/0,00 USD/);
  const quote=message({...data,state:'quoted',price:2020});
  assert.match(quote,/Presupuesto.*20,20 USD/);
  assert.match(quote,/1,52 USD/);
});

test('solar fields, fixed fee and real order guard',()=>{
  const text=message({job:{service:'solar',task:'install',cable:'0',panels:'6',power:'7',battery:'Litio',roof:'Placa'},
    rule:{type:'fixed',value:450}});
  for(const part of ['Instalación solar','Cable (m): 0','Cantidad de paneles: 6','Litio','Placa','4,50 USD por pedido'])assert.ok(text.includes(part),part);
  for(const change of [{id:undefined},{rule:null},{state:'cancelled'},{state:'done'}])
    assert.equal(serviceWhatsAppURL({...row,...change}),null);
});
