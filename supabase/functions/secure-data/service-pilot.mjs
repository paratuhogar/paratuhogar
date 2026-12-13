import {canTest,canRequest,services,rateLabels,optionalRates,customerFields,jobFields,estimateFor,states} from './service-model.mjs';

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
const live={
  publication:[],publish:['revision','commissionRevision','rateRevision'],pause:['revision'],
  portal:[],queue:['before'],submit:['key','revision','launchRevision','job','client'],
  progress:['id','revision','state','price','collected'],withdraw:['id','revision','method']
};
const operations={...live,config:[],list:['before'],rates:['revision','rates'],commissions:['revision','commissions'],create:['key','revision','job','client'],state:['id','revision','state','price']};
export async function servicePilot(db,body,actor){
  if(!actor?.id)fail('Inicia sesión.',401,'SESSION_INVALID');
  const op=body.operation;
  const allowed=['portal','queue'].includes(op)?canTest(actor)||canRequest(actor):
    ['submit','withdraw'].includes(op)?canRequest(actor):
    ['publish','pause'].includes(op)?canTest(actor)&&String(actor.rol).toLowerCase()==='superadmin':canTest(actor);
  if(!allowed)fail('Esta cuenta no tiene acceso a esa operación.',403,'PILOT_DENIED');
  if(typeof op!=='string'||!Object.hasOwn(operations,op))fail('Operación no válida.');
  keys(body,['action','operation',...operations[op]]);
  async function run(operation,payload={}){
    const {data,error}=await db.rpc(Object.hasOwn(live,operation)?'pth_services':'pth_service_pilot',{p_actor_id:actor.id,p_operation:operation,p_body:payload});
    if(error?.code==='42501')fail('Acceso denegado.',403,'PILOT_DENIED');
    if(error?.code==='PT409')fail('Los datos cambiaron. Actualiza antes de continuar.',409,'PILOT_CONFLICT');
    if(error?.code==='PT422')fail('Define y guarda al menos una comisión antes de lanzar los servicios.',422);
    if(error?.code==='PT423')fail('Este servicio aún no está disponible.',409,'PILOT_CONFLICT');
    if(error?.code==='PT424')fail('Los martes se procesan los pagos. Solicita el cobro de miércoles a lunes.');
    if(error?.code==='PT425')fail('La comisión de este presupuesto se redondea a cero. Revisa el importe antes de programar el servicio.');
    if(error?.code==='PT400')fail('Revisa el estado y el importe del presupuesto.');
    if(error||!data)fail('No se pudo consultar el servicio. Intenta de nuevo.',503,'PILOT_UNAVAILABLE');
    return data;
  }
  const payload={};
  if((op==='list'||op==='queue')&&body.before!==undefined){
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
    keys(body.rates,[...names,...Object.keys(optionalRates)]);
    if(!names.every(key=>Object.hasOwn(body.rates,key))||!Object.values(body.rates).every(amount))fail('Las tarifas deben ser positivas.');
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
  if(op==='create'||op==='submit'){
    if(typeof body.key!=='string'||!/^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i.test(body.key))fail('Falta la referencia del pedido.');
    const {service,task}=body.job||{};
    if(typeof service!=='string'||!Object.hasOwn(services,service)||typeof task!=='string'||!Object.hasOwn(services[service].tasks,task))fail('Servicio no válido.');
    const {service:_,task:__,...fields}=body.job;
    payload.key=body.key;
    payload.job={service,task,...validate(fields,jobFields(service,task))};
    payload.client=validate(body.client,customerFields(service));
    const config=await run(op==='submit'?'portal':'config');
    if(op==='submit'){
      if(!revision(body.launchRevision))fail('Falta la versión del servicio.');
      payload.launchRevision=body.launchRevision;
      if(!config.published[service+'.'+task])fail('Este servicio aún no está disponible.',409,'PILOT_CONFLICT');
    }
    payload.estimate=estimateFor(payload.job,config.rates);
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
  return {data:await run(op,payload),error:null};
}
