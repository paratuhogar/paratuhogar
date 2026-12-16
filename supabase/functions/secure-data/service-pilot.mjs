import {canTest,canRequest,services,rateLabels,optionalRates,batteryTiers,dailyCapacity,validTiers,customerEstimate,usesZone,installationZone,customerFields,jobFields,estimateFor,states} from './service-model.mjs';

function fail(message,status=400,publicCode='PILOT_INVALID'){
  throw Object.assign(Error(message),{status,publicCode});
}
const keys=(value,allowed)=>{
  if(!value || typeof value!=='object'||Array.isArray(value)||Object.keys(value).some(k=>!allowed.includes(k)))fail('Revisa los campos del pedido.');
};
const revision=n=>Number.isSafeInteger(n)&&n>0&&n<2147483647;
const amount=n=>Number.isSafeInteger(n)&&n>0&&n<=100000000;
function validate(input,fields){
  keys(input,fields.map(f=>f.name));
  const output={};
  for(const {name,label,kind,required,max,options,decimal,zero} of fields){
    const raw=input[name]??'';
    if(typeof raw!=='string'||raw.length>(max&&kind!=='number'?max:200)||/[\x00-\x08\x0b-\x1f]/.test(raw))fail('Revisa el campo «'+label+'».');
    const value=raw.trim();
    if(!value&&!required)continue;
    if(!value || (kind==='select'&&!Object.hasOwn(options,value)) ||
      (kind==='number'&&(!(decimal?/^\d{1,6}(?:\.\d{1,2})?$/:/^\d{1,6}$/).test(value)||Number(value)>max||(!zero&&Number(value)===0))) ||
      (kind==='tel'&&(!/^\+?[\d ()-]+$/.test(value)||!/^\d{8,15}$/.test(value.replace(/\D/g,'')))) ||
      (kind==='date'&&(!/^\d{4}-\d\d-\d\d$/.test(value)||!Number.isFinite(Date.parse(value))||new Date(value).toISOString().slice(0,10)!==value)))
      fail('Revisa el campo «'+label+'».');
    output[name]=value;
  }
  return output;
}
// Read the same medium-equipment amounts used by checkout. Never accept a unit price from the browser.
async function installationZones(db){
  if(!db.from)return []; // The isolated preview has no product delivery table.
  const {data,error}=await db.from('tarifas_mensajeria').select('municipio,localidad,precio_mediano').order('municipio');
  if(error||!Array.isArray(data))fail('No se pudieron actualizar las tarifas por zona. Vuelve a intentarlo.',503,'PILOT_UNAVAILABLE');
  return data.map(({municipio,localidad,precio_mediano:price})=>{
    const cents=Math.round(Number(price)*100);
    return {municipio,localidad,daily:price!=null&&String(price).trim()&&Number.isSafeInteger(cents)&&cents>=0?cents:null};
  }).sort((a,b)=>a.municipio.localeCompare(b.municipio,'es')||a.localidad.localeCompare(b.localidad,'es'));
}
// A public customer sees only prices for work the store has actually launched.
function customerCatalog({published,rates,launchRevision,revision}){
  const keys=new Set();
  for(const key of Object.keys(published)){
    const [service,task]=key.split('.');
    if(service==='climate'){
      if(task==='maintenance')keys.add('coldMaintenance');
      if(['diagnosis','repair'].includes(task))keys.add(task);
      else for(const prefix of task==='both'?['install','remove']:[task])
        for(const tons of ['1','1.5','2'])keys.add(prefix+tons);
    }else if(service==='solar'){
      if(task==='install')for(const k of ['panel','cable','small','band5to6','medium','band10to12','large','inverterExtra',...Object.keys(dailyCapacity),...batteryTiers.flatMap(t=>[t.limit,t.price])])keys.add(k);
      else keys.add(task==='maintenance'?'solarMaintenance':task);
    }else if(service==='delivery')for(const k of ['delivery','kg','km'])keys.add(k);
  }
  return {published:Object.fromEntries(Object.keys(published).map(k=>[k,true])),launchRevision,revision,
    rates:Object.fromEntries(Object.entries(rates).filter(([k])=>keys.has(k)))};
}
const submission=['key','revision','launchRevision','job','client','expectedTotal'];
const live={
  publication:[],publish:['revision','commissionRevision','rateRevision'],pause:['revision'],
  portal:['includeZones'],queue:['before'],mine:['before'],submit:submission,public_catalog:[],direct:submission,
  progress:['id','revision','state','price','collected'],withdraw:['id','revision','method']
};
const operations={...live,config:[],list:['before'],rates:['revision','rates'],commissions:['revision','commissions'],create:['key','revision','job','client'],state:['id','revision','state','price']};
export async function servicePilot(db,body,actor,originHash=null){
  const op=body.operation,guest=op==='public_catalog'||op==='direct';
  if(!guest&&!actor?.id)fail('Inicia sesión.',401,'SESSION_INVALID');
  const allowed=guest?!actor:['portal','queue','mine','submit','withdraw'].includes(op)?canTest(actor)||canRequest(actor):
    ['publish','pause'].includes(op)?canTest(actor)&&String(actor.rol).toLowerCase()==='superadmin':canTest(actor);
  if(!allowed)fail('Esta cuenta no tiene acceso a esa operación.',403,'PILOT_DENIED');
  if(typeof op!=='string'||!Object.hasOwn(operations,op))fail('Operación no válida.');
  keys(body,['action','operation',...operations[op]]);
  async function run(operation,payload={}){
    const {data,error}=await db.rpc(Object.hasOwn(live,operation)?'pth_services':'pth_service_pilot',{p_actor_id:actor?.id??null,p_operation:operation,p_body:payload});
    if(error?.code==='42501')fail('Acceso denegado.',403,'PILOT_DENIED');
    if(error?.code==='PT409')fail('Los datos cambiaron. Actualiza antes de continuar.',409,'PILOT_CONFLICT');
    if(error?.code==='PT422')fail('Define y guarda al menos una comisión antes de lanzar los servicios.',422);
    if(error?.code==='PT423')fail('Este servicio aún no está disponible.',409,'PILOT_CONFLICT');
    if(error?.code==='PT424')fail('Los martes se procesan los pagos. Solicita el cobro de miércoles a lunes.');
    if(error?.code==='PT425')fail('La comisión de este presupuesto se redondea a cero. Revisa el importe antes de programar el servicio.');
    if(error?.code==='PT429')fail('Demasiadas solicitudes. Espera diez minutos antes de volver a intentarlo.',429,'SERVICE_LIMIT');
    if(error?.code==='PT400')fail('Revisa el estado y el importe del presupuesto.');
    if(error||!data)fail('No se pudo consultar el servicio. Intenta de nuevo.',503,'PILOT_UNAVAILABLE');
    return data;
  }
  if(op==='public_catalog'||op==='portal'){
    const result=await run(op);
    const data=guest?customerCatalog(result):result;
    if(guest?Object.keys(data.published).some(k=>usesZone(k.split('.')[0])):body.includeZones===true){
      // A missing delivery feed must not hide unrelated jobs. Each zoned submission rechecks it.
      try{data.zones=await installationZones(db);}
      catch{data.zones=[];}
    }
    return {data,error:null};
  }
  const payload={};
  if(['list','queue','mine'].includes(op)&&body.before!==undefined){
    if(!revision(body.before))fail('Página no válida.');
    payload.before=body.before;
  }
  if(operations[op].includes('revision')){
    if(!revision(body.revision))fail('Falta la versión vigente.');
    payload.revision=body.revision;
  }
  if(op==='publish'){
    if(!revision(body.commissionRevision)||!revision(body.rateRevision))fail('Revisa la versión de tarifas y comisiones.');
    payload.commissionRevision=body.commissionRevision;
    payload.rateRevision=body.rateRevision;
  }
  if(op==='withdraw'){
    if(!revision(body.id)||!['efectivo_usd','transferencia_cup'].includes(body.method))fail('Revisa el método de cobro.');
    payload.id=body.id;
    payload.method=body.method;
  }
  if(op==='rates'){
    const names=Object.keys(rateLabels);
    keys(body.rates,[...names,...Object.keys(optionalRates),...Object.keys(dailyCapacity)]);
    if(!names.every(key=>Object.hasOwn(body.rates,key))||!Object.values(body.rates).every(amount))fail('Las tarifas deben ser positivas.');
    if(!validTiers(body.rates))fail('Indica capacidad y precio en cada tramo de batería y ordena los límites de menor a mayor.');
    if(Object.keys(dailyCapacity).some(key=>body.rates[key]>1000))fail('Revisa la cantidad diaria de equipos.');
    payload.rates=body.rates;
  }
  if(op==='commissions'){
    // Configuration only. Fixed amounts are cents and percentages use basis points.
    const names=Object.entries(services).flatMap(([group,service])=>Object.keys(service.tasks).map(task=>group+'.'+task));
    keys(body.commissions,names);
    for(const rule of Object.values(body.commissions)){
      keys(rule,['type','value']);
      if(!['fixed','percent'].includes(rule.type)||!amount(rule.value)||(rule.type==='percent'&&rule.value>10000))
        fail('Revisa el tipo y el valor de la comisión.');
    }
    payload.commissions=body.commissions;
  }
  if(['create','submit','direct'].includes(op)){
    if(typeof body.key!=='string'||!/^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i.test(body.key))fail('Falta la referencia del pedido.');
    const {service,task}=body.job||{};
    if(typeof service!=='string'||!Object.hasOwn(services,service)||typeof task!=='string'||!Object.hasOwn(services[service].tasks,task))fail('Servicio no válido.');
    const {service:_,task:__,...fields}=body.job;
    payload.key=body.key;
    payload.job={service,task,...validate(fields,jobFields(service,task,body.job))};
    payload.client=validate(body.client,customerFields(service));
    const config=await run(guest?'public_catalog':op==='create'?'config':'portal');
    if(guest)payload.originHash=originHash;
    if(op!=='create'){
      if(!revision(body.launchRevision))fail('Falta la versión del servicio.');
      payload.launchRevision=body.launchRevision;
      if(!config.published[service+'.'+task])fail('Este servicio aún no está disponible.',409,'PILOT_CONFLICT');
    }
    if(config.revision!==body.revision)fail('Las tarifas cambiaron. Actualiza antes de continuar.',409,'PILOT_CONFLICT');
    const solar=service==='solar'&&task==='install';
    if(solar&&payload.job.batteries==='0'&&payload.job.capacity)fail('Revisa la cantidad de baterías y su capacidad.');
    const needsZone=usesZone(service)&&op!=='create';
    const zones=needsZone?await installationZones(db):[];
    if(needsZone){
      if(!zones.length)fail('No se pudieron cargar las zonas. Vuelve a intentarlo.',503,'PILOT_UNAVAILABLE');
      const zone=installationZone(zones,payload.client);
      if(!zone)fail('Selecciona el municipio y un reparto de ese municipio.');
      if(service==='climate'&&zone.daily==null)fail('La zona seleccionada no tiene tarifa disponible. Revisa el reparto.',503,'PILOT_UNAVAILABLE');
      payload.client.municipality=zone.municipio;
      payload.client.locality=zone.localidad;
    }
    payload.estimate=estimateFor(payload.job,config.rates,payload.client,zones);
    if((solar||service==='climate')&&body.expectedTotal!==undefined&&payload.estimate.total!==body.expectedTotal)
      fail('El estimado de la zona cambió. Actualiza los datos y revisa el nuevo importe.',409,'PILOT_CONFLICT');
    // SQL checks the revision while holding a lock, including when the rates
    // changed between the config read and the insert.
  }
  if(op==='state'||op==='progress'){
    if(!revision(body.id)||typeof body.state!=='string'||!Object.hasOwn(states,body.state))fail('Estado no válido.');
    payload.id=body.id;
    payload.state=body.state;
    if(op==='progress'&&body.state==='done'){
      if(!amount(body.collected))fail('Confirma el importe cobrado.');
      payload.collected=body.collected;
    }else if(body.collected!==undefined)fail('Solo se confirma el cobro al cerrar el servicio.');
    if(body.state==='quoted'){
      if(!amount(body.price))fail('Indica el presupuesto en USD.');
      payload.price=body.price;
    }else if(body.price!==undefined)fail('El importe se fija al presupuestar.');
  }
  const data=await run(op,payload);
  if(op==='direct')data.estimate=customerEstimate(data.estimate);
  return {data,error:null};
}
