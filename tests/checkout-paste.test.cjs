const test=require('node:test');
const assert=require('node:assert/strict');
const parse=require('../js/checkout-paste.js');
const areas={Playa:['Miramar','Siboney'],'Plaza de la Revolución':['Vedado']};
const cases=[
 ['Nombre: Alicia García\nTel: +53 5123 4567\nCI: 95020112345\nDirección: Avenida 41 #123 entre 20 y 22, Playa',{nombre:'Alicia García',tel:'51234567',ci:'95020112345',dir:'Avenida 41 entre 20 y 22',houseNumber:'123',municipio:'Playa'}],
 ['Nombre: Mercedes Pérez\nTeléfono: 5123-4567\nDirección: Calle 23 #115 entre A y B',{tel:'51234567',houseNumber:'115',nombre:'Mercedes Pérez'}],
 ['Alicia García, +53 50000001, 90010100001, Calle 23 No. 120, entre 10 y 12, Vedado',{tel:'50000001',nombre:'Alicia García',houseNumber:'120',municipio:'Plaza de la Revolución',localidad:'Vedado'}],
 ['CI: 9001011234\nCel: +53 55555555',{ci:'',tel:'55555555'}],
 ['CI: 90010112345\nTeléfono: 5 000 00 02\nDirección: Calle 10 núm. 23 apto 5, entre 1ra y 3ra, Miramar',{ci:'90010112345',tel:'50000002',houseNumber:'23',localidad:'Miramar',municipio:'Playa',dir:'Calle 10 apto 5, entre 1ra y 3ra'}],
 ['Entrega en Calle 23 #44 apto 6, Plaza de la Revolución',{dir:'Calle 23 apto 6',houseNumber:'44',municipio:'Plaza de la Revolución'}],
 ['Calle 25 S/N entre 21 y 23\nTel: 500 00 002',{dir:'Calle 25 entre 21 y 23',houseNumber:'S/N',tel:'50000002'}],
 ['[8:57 a. m., 10/01/26] +53 5000 0001: Mi nombre es Luis Díaz\nTeléfono: 50000003',{nombre:'Luis Díaz',tel:'50000003'}],
 ['Nombre y apellidos: Lucía Díaz\nC.I.: 900101 00001\nCel: +53 5000.0003',{nombre:'Lucía Díaz',ci:'90010100001',tel:'50000003'}],
 ['19/12/26, 10:12 - +53 5123 1111: Soy María del Carmen Díaz\nMi móvil es 5 000 0004\nAve. 41 No. 25A e/ 30 y 32\nMunicipio: Playa, reparto: Miramar',{nombre:'María del Carmen Díaz',tel:'50000004',houseNumber:'25A',localidad:'Miramar'}],
 ['Hola, me llamo Carlos, soy de Playa y me interesa el refrigerador. 53000000',{nombre:'Carlos',municipio:'Playa',tel:'53000000'}],
 ['Tel: +53 50000000 / 5000 0000',{tel:'50000000'}],
 ['Dirección: Calle 25 entre 10 y 12, Miramar. Apt. 5',{dir:'Calle 25 entre 10 y 12, Apt. 5',localidad:'Miramar',houseNumber:''}],
 ['Soy Carlos López. Mi teléfono es el 50000005',{nombre:'Carlos López',tel:'50000005'}],
 ['Me llamo Cecilia Pérez, mi dirección es calle 23 #120, Vedado',{nombre:'Cecilia Pérez',dir:'calle 23',houseNumber:'120',localidad:'Vedado'}],
 ['Nombre: Ana García\nCI: 00000100001\nCel: 5000 0003\nDirección: Calle 9 #105 e/ 2 y 4\nMunicipio: Playa\nLocalidad: Siboney',{nombre:'Ana García',ci:'00000100001',tel:'50000003',dir:'Calle 9 e/ 2 y 4',houseNumber:'105',municipio:'Playa',localidad:'Siboney'}],
 ['Soy Idalia Rodríguez\nCalle 23 entre 12 y 14, apto 4',{nombre:'Idalia Rodríguez',houseNumber:''}],
 ['Nombre: María de la Caridad García\nNo. de casa: 9A',{nombre:'María de la Caridad García',houseNumber:'9A'}],
 ['Hola! Soy Jorge Pérez\nmi número de teléfono es +53 50000012\nvivo en Calle 26 #200, Miramar, Playa',{nombre:'Jorge Pérez',tel:'50000012',houseNumber:'200'}],
 ['Nombre: Laura García. CI 88050512345. Dirección: Calle 1 #2, entre 3 y 4.\nTeléfono: 5000-0001',{nombre:'Laura García',ci:'88050512345',dir:'Calle 1, entre 3 y 4',houseNumber:'2',tel:'50000001'}]
];

test('extract customer details from WhatsApp messages using actual zone names',()=>{
 for(const [message,expect] of cases){
  const {values,mixed}=parse(message,areas);
  assert.equal(mixed,false,message);
  for(const [key,value] of Object.entries(expect))assert.equal(values[key],value,key+' in '+message);
 }
});
test('conflicting contacts stay separate, repeated numbers are deduplicated, markup is not a name',()=>{
 const two=parse('Tel: 50000001 o 50000002');
 assert.deepEqual(two.phones,['50000001','50000002']);assert.equal(two.values.tel,'');
 assert(parse('CI 00112200001\nCI 00112200002').mixed);
 assert(parse('Nombre: Juan Díaz\nNombre: Ana Díaz').mixed);
 assert.equal(parse('Nombre: <img src=x onerror=alert(1)>').values.nombre,'');
 assert.equal(parse('Reparto: Centro',{Playa:['Centro'],Cerro:['Centro']}).values.municipio,'');
});
