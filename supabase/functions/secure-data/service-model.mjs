// Public form definitions. The server filters the public rates by published task.
// Both the preview and the server use cents, and the server always recalculates.
export const services = {
  climate: {title:'Refrigeración y climatización', tasks:{
    install:'Montaje de split', remove:'Desmontaje de split', both:'Desmontaje y montaje',
    maintenance:'Mantenimiento', repair:'Reparación', diagnosis:'Dictamen técnico'
  }},
  solar: {title:'Sistemas solares', tasks:{
    install:'Instalación solar', survey:'Levantamiento previo', review:'Revisión posterior',
    maintenance:'Mantenimiento básico'
  }},
  delivery: {title:'Mensajería', tasks:{freight:'Traslado de mercancía'}}
};
export const states={new:'Nuevo',review:'En valoración',quoted:'Presupuestado',scheduled:'Programado',done:'Realizado',cancelled:'Cancelado'};
export const nextStates={new:['review','quoted','cancelled'],review:['quoted','cancelled'],quoted:['scheduled','review','cancelled'],scheduled:['done','review','cancelled'],done:[],cancelled:[]};
export const rateLabels={
  install1:'Montaje · 1 T', 'install1.5':'Montaje · 1,5 T', install2:'Montaje · 2 T',
  remove1:'Desmontaje · 1 T', 'remove1.5':'Desmontaje · 1,5 T', remove2:'Desmontaje · 2 T',
  maintenance1:'Mantenimiento · 1 T', 'maintenance1.5':'Mantenimiento · 1,5 T', maintenance2:'Mantenimiento · 2 T',
  diagnosis:'Dictamen técnico', panel:'Por panel', cable:'Por metro de cable', small:'Inversor de menos de 5 kW',
  medium:'Inversor de más de 6 y hasta 10 kW', large:'Inversor de más de 12 kW', solarMaintenance:'Mantenimiento básico'
};
// Battery limits are hundredths of a kWh. Prices are cents per battery.
export const batteryTiers=Array.from({length:8},(_,i)=>({limit:'batteryMax'+(i+1),price:'batteryPrice'+(i+1)}));
export const dailyCapacity={
  panelsPerDay:{label:'Paneles por día',initial:9},
  invertersPerDay:{label:'Inversores por día',initial:1},
  batteriesPerDay:{label:'Baterías por día',initial:1}
};
export function validTiers(rates){
  let last=0;
  for(const {limit,price} of batteryTiers){
    if(rates[limit]==null&&rates[price]==null)continue;
    if(!rates[price]||!(rates[limit]>last)||rates[limit]>100000)return false;
    last=rates[limit];
  }
  return true;
}
// Missing bands require assessment. Older price lists use the agreed supplement.
export const optionalRates={
  coldMaintenance:'Mantenimiento por equipo de refrigeración',
  ...Object.fromEntries(batteryTiers.flatMap(({limit,price},i)=>[[limit,'Hasta (kWh) · tramo '+(i+1)],[price,'USD por batería · tramo '+(i+1)]])),
  band5to6:'Inversor de 5 a 6 kW',band10to12:'Inversor de más de 10 y hasta 12 kW',
  inverterExtra:'Por cada inversor adicional',
  repair:'Reparación por equipo',survey:'Levantamiento previo',review:'Revisión posterior',
  delivery:'Base por entrega',kg:'Por kilogramo',km:'Por kilómetro'
};
export const rateFor=(rates,key)=>rates[key]??dailyCapacity[key]?.initial??(key==='inverterExtra'?5000:undefined);
export function canRequest(actor){
  return Boolean(actor?.id && !actor.parent_id && actor.estado==='activo' && actor.activo!==false &&
    String(actor.rol).toLowerCase()==='gestor');
}
export function canTest(actor){
  return Boolean(actor?.id && !actor.parent_id && actor.estado==='activo' && actor.activo!==false &&
    ['admin','administrador','superadmin'].includes(String(actor.rol).toLowerCase()));
}
const field=(name,label,kind='text',extra={})=>({name,label,kind,...extra});
const text=(name,label,extra)=>field(name,label,'text',extra);
const number=(name,label,max,extra)=>field(name,label,'number',{max,...extra});
const choice=(name,label,options)=>field(name,label,'select',{options,required:true});
export const usesZone=service=>service==='climate'||service==='solar';
export function customerFields(service,{saved=false}={}){
  return [
    text('name','Nombre del cliente',{required:true,max:90}),
    field('phone','Teléfono','tel',{required:true,max:22,placeholder:'Ej. 50000000'}),
    text('municipality',service==='delivery'?'Municipio de destino':'Municipio',{required:true,max:70}),
    ...(usesZone(service)?[text('locality','Reparto',{max:90,placeholder:'Ej. Vedado'})]:[]),
    ...(service!=='solar'||saved?[field('date','Fecha preferida','date')]:[]),
    text('address',service==='delivery'?'Dirección de entrega':'Dirección del servicio',{
      required:true,wide:true,placeholder:usesZone(service)?'Calle, número y entrecalles':undefined
    }),
    field('notes','Observaciones','textarea',{max:600,wide:true,placeholder:'Acceso, horario o detalles que debe revisar el técnico'})
  ];
}
const appliances={split:'Split',freezer:'Nevera',fridge:'Refrigerador',chest:'Congelador',other:'Otro equipo de refrigeración'};
const generalWork=task=>['maintenance','diagnosis','repair'].includes(task);
const coldJob=job=>generalWork(job.task)&&!!job.equipment&&job.equipment!=='split';
export function jobFields(service,task,job={}){
  if(service==='climate')return [
    ...(generalWork(task)?[{...choice('equipment','Tipo de equipo',appliances),required:false,initial:'split',wide:true}]:[]),
    coldJob({task,equipment:job.equipment})?text('applianceModel','Marca y modelo',{placeholder:'Si se conoce',max:100}):
      choice('tons','Capacidad',{'1':'1 T','1.5':'1,5 T','2':'2 T',unknown:'No se conoce'}),
    number('quantity','Cantidad de equipos',100,{required:true,initial:'1'}),
    text('floor','Piso',{placeholder:'Ej. planta baja',max:40}),
    text('access','Acceso al equipo',{placeholder:'Ej. fachada exterior'}),
    ...(task==='both'?[text('origin','Lugar de desmontaje',{wide:true,placeholder:'Si se retira en otra dirección'})]:[])
  ];
  if(service==='solar')return [
    number('panels','Cantidad de paneles',1000,{zero:task==='install'}), number('inverters','Cantidad de inversores',100,{initial:'1',zero:task==='install'}),
    number('power','Potencia por inversor (kW)',1000,{decimal:true}),
    ...(task==='install'?[number('cable','Cable (m)',10000,{decimal:true,zero:true})]:[]),
    number('batteries','Cantidad de baterías',100,{zero:true,placeholder:'0 si no lleva'}),
    number('capacity','Capacidad por batería (kWh)',1000,{decimal:true,placeholder:'Ej. 5,12'}),
    text('battery','Tipo de batería'),text('roof','Tipo de techo'),
    ...(task==='maintenance'?[choice('recurring','Mantenimiento periódico',{no:'Visita puntual',yes:'Interés en suscripción'})]:[]),
    field('system','Detalles de la instalación','textarea',{wide:true,max:600,placeholder:'Ej. Paneles en la azotea e inversor en el garaje. Puedes indicar los modelos si los conoces.'})
  ];
  return [
    text('origin','Dirección de recogida',{required:true,wide:true,placeholder:'Municipio, calle y número'}),
    text('goods','Mercancía',{required:true,wide:true,placeholder:'Descripción y dimensiones del bulto'}),
    number('weight','Peso (kg)',100000,{decimal:true}),number('distance','Distancia (km)',2000,{decimal:true})
  ];
}
// Historical orders may have a duration typed by the operator. New submissions cannot set it.
export function savedJobFields(job){
  const fields=jobFields(job.service,job.task,job);
  if(job.service==='solar'&&job.days)fields.push(text('days','Días previstos al registrar'));
  return fields;
}
const place=value=>String(value??'').trim().normalize('NFD').replace(/[\u0300-\u036f]/g,'')
  .toLowerCase().replace(/\s+/g,' ').replace(/^10 de octubre$/,'diez de octubre');
export function areasFor(zones,municipality){
  return zones.filter(z=>place(z.municipio)===place(municipality));
}
export function installationZone(zones,{municipality,locality}){
  if(!municipality||!locality)return;
  return areasFor(zones,municipality).find(z=>place(z.localidad)===place(locality));
}
function installation(job,rates,client,zones,lines,pending){
  const batteries=Number(job.batteries)||0,capacity=Number(job.capacity)||0;
  if(batteries||capacity||(job.battery&&job.batteries!=='0')){
    const tier=capacity&&batteryTiers.find(t=>rates[t.limit]>=Math.round(capacity*100));
    const unit=tier?rates[tier.price]:null;
    const label=capacity?'Batería de '+capacity.toLocaleString('es-ES')+' kWh':'Batería';
    lines.push({label,quantity:batteries||null,unit,amount:unit&&batteries?unit*batteries:null});
    if(!batteries)pending.push('Cantidad de baterías');
    if(!capacity)pending.push('Capacidad por batería en kWh');
    else if(!unit)pending.push('Tarifa por batería de '+capacity.toLocaleString('es-ES')+' kWh');
  }
  const panels=Number(job.panels)||0,inverters=Number(job.inverters)||0;
  // The panel crew finishes first. Inverters and batteries share the equipment day.
  const panelDays=Math.ceil(panels/rateFor(rates,'panelsPerDay'));
  const equipmentDays=Math.max(Math.ceil(inverters/rateFor(rates,'invertersPerDay')),
    Math.ceil(batteries/rateFor(rates,'batteriesPerDay')));
  const days=panelDays+equipmentDays||null;
  const daily=installationZone(zones,client)?.daily;
  if(days&&daily!=null)lines.push({kind:'travel',label:'Transporte por jornada',quantity:days,unit:daily,amount:days*daily});
  if(!days)pending.push('Duración de la instalación');
  if(!client.municipality)pending.push('Municipio de instalación');
  else if(!client.locality)pending.push('Reparto de instalación');
  else if(daily==null)pending.push('Valoración de la zona de instalación');
  pending.push('El instalador evaluará las condiciones del montaje');
  return {days,panelDays,equipmentDays};
}
// The saved order keeps the breakdown. A direct receipt may pass through this twice.
export function customerEstimate(estimate){
  const {schedule,lines,total}=estimate;
  if(!lines.some(line=>line.kind==='travel')&&!schedule)return estimate;
  const items=total==null?[]:[{label:schedule?'Instalación solar':'Servicio a domicilio',quantity:1,unit:total,amount:total}];
  return {...estimate,lines:items,...(schedule?{schedule:{days:schedule.days}}:{})};
}
export function estimateFor(job,rates,client={},zones=[]){
  let schedule;
  const lines=[],pending=[];
  const add=(key,quantity=1)=>{
    const unit=rateFor(rates,key);
    // Quantities have at most two decimals. Keep the product in hundredths
    // of a cent until the final half-up rounding (e.g. 0.29 m × 50 cents).
    const amount=Math.round(unit*Math.round(quantity*100)/100);
    if(!Number.isSafeInteger(amount) || amount<0)throw Error('Tarifa no válida');
    lines.push({label:rateLabels[key]??optionalRates[key],quantity,unit,amount,...(key==='panel'?{kind:'panel'}:{})});
  };
  if(job.service==='climate'){
    const qty=Number(job.quantity);
    if(job.task==='repair'){
      if(rates.repair&&qty)add('repair',qty);
      pending.push('Diagnóstico y coste de reparación');
    }
    else if(!qty)pending.push('Cantidad de equipos');
    else if(job.task==='diagnosis')add('diagnosis',qty);
    else if(coldJob(job)){
      if(rates.coldMaintenance)add('coldMaintenance',qty);
      else pending.push('Mantenimiento de '+appliances[job.equipment].toLowerCase());
    }
    else if(!job.tons || job.tons==='unknown')pending.push('Capacidad del equipo');
    else for(const key of job.task==='both'?['remove','install']:[job.task])add(key+job.tons,qty);
    // One visit for the entire request, including combined work and multiple units.
    const visit=installationZone(zones,client)?.daily;
    if(visit!=null)lines.push({kind:'travel',label:'Transporte por visita',quantity:1,unit:visit,amount:visit});
    else if(zones.length)pending.push(client.locality?'Valoración de la zona':'Municipio y reparto');
    pending.push('Acceso y materiales si corresponden');
  }else if(job.service==='solar'){
    if(job.task==='install'){
      if(Number(job.panels)>0)add('panel',Number(job.panels));
      else if(!job.panels&&!Number(job.batteries))pending.push('Cantidad de paneles');
      if(job.cable) add('cable',Number(job.cable));else pending.push('Metros de cable');
      const kW=Number(job.power),count=Number(job.inverters);
      const band=!(kW>0)?null:kW<5?'small':kW<=6?'band5to6':kW<=10?'medium':kW<=12?'band10to12':'large';
      if(!job.inverters||count>0){
        if(band&&rates[band])add(band);
        else{
          const label=band?'Inversor de '+kW.toLocaleString('es-ES')+' kW':'Inversor';
          lines.push({label,quantity:1,unit:null,amount:null});
          pending.push(band?'Tarifa del inversor de '+kW.toLocaleString('es-ES')+' kW':'Potencia del inversor');
        }
        if(!count)pending.push('Cantidad de inversores');
        if(count>1)add('inverterExtra',count-1);
      }
      schedule=installation(job,rates,client,zones,lines,pending);
    }else if(job.task==='maintenance'){
      add('solarMaintenance');
      pending.push('El técnico revisará los paneles, los inversores y el acceso');
      if(job.recurring==='yes')pending.push('Frecuencia y condiciones del plan');
    }else{
      if(rates[job.task])add(job.task);
      pending.push('Visita técnica y recomendaciones');
    }
  }else{
    if(rates.delivery)add('delivery');
    if(rates.kg&&job.weight)add('kg',Number(job.weight));
    if(rates.km&&job.distance)add('km',Number(job.distance));
    pending.push('Tarifa según mercancía, peso y recorrido');
  }
  // A visit is not a quote for a repair or equipment still awaiting assessment.
  const priced=lines.some(line=>line.amount>0&&(job.service!=='climate'||line.kind!=='travel'));
  const total=priced?lines.reduce((sum,line)=>sum+(line.amount??0),0):null;
  return {lines,pending,...(schedule?{schedule}:{}),total};
}
