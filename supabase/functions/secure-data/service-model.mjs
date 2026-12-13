// Public form definitions. Prices come only from the authenticated configuration.
// Both the preview and the server use cents, and the server always recalculates.
export const services = {
  climate: {title:'Climatización', tasks:{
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
// Optional components have no default. Omission returns them to manual assessment.
export const optionalRates={
  repair:'Reparación por equipo',survey:'Levantamiento previo',review:'Revisión posterior',
  delivery:'Base por entrega',kg:'Por kilogramo',km:'Por kilómetro'
};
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
export function customerFields(service){
  return [
    text('name','Nombre del cliente',{required:true,max:90}),
    field('phone','Teléfono','tel',{required:true,max:22,placeholder:'Ej. 50000000'}),
    text('municipality',service==='delivery'?'Municipio de destino':'Municipio',{required:true,max:70}),
    field('date','Fecha preferida','date'),
    text('address',service==='delivery'?'Dirección de entrega':'Dirección del servicio',{required:true,wide:true}),
    field('notes','Observaciones','textarea',{max:600,wide:true,placeholder:'Acceso, horario o detalles que debe revisar el técnico'})
  ];
}
export function jobFields(service,task){
  if(service==='climate')return [
    choice('tons','Capacidad',{'1':'1 T','1.5':'1,5 T','2':'2 T',unknown:'No se conoce'}),
    number('quantity','Cantidad de equipos',100,{required:true,initial:'1'}),
    text('floor','Piso',{placeholder:'Ej. planta baja',max:40}),
    text('access','Acceso al equipo',{placeholder:'Ej. fachada exterior'}),
    ...(task==='both'?[text('origin','Lugar de desmontaje',{wide:true,placeholder:'Si se retira en otra dirección'})]:[])
  ];
  if(service==='solar')return [
    number('panels','Cantidad de paneles',1000), number('inverters','Cantidad de inversores',100,{initial:'1'}),
    number('power','Potencia por inversor (kW)',1000,{decimal:true}),
    ...(task==='install'?[number('cable','Cable (m)',10000,{decimal:true,zero:true})]:[]),
    text('battery','Tipo de batería'),text('roof','Tipo de techo'),
    ...(task==='maintenance'?[choice('recurring','Mantenimiento periódico',{no:'Visita puntual',yes:'Interés en suscripción'})]:[]),
    ...(task==='install'?[number('days','Días previstos',365)]:[]),
    field('system','Detalles de la instalación','textarea',{wide:true,max:600,placeholder:'Modelos, lugar de montaje, complejidad o uso previsto'})
  ];
  return [
    text('origin','Dirección de recogida',{required:true,wide:true,placeholder:'Municipio, calle y número'}),
    text('goods','Mercancía',{required:true,wide:true,placeholder:'Descripción y dimensiones del bulto'}),
    number('weight','Peso (kg)',100000,{decimal:true}),number('distance','Distancia (km)',2000,{decimal:true})
  ];
}
export function estimateFor(job,rates){
  const lines=[],pending=[];
  const add=(key,quantity=1)=>{
    const unit=rates[key];
    // Quantities have at most two decimals. Keep the product in hundredths
    // of a cent until the final half-up rounding (e.g. 0.29 m × 50 cents).
    const amount=Math.round(unit*Math.round(quantity*100)/100);
    if(!Number.isSafeInteger(amount) || amount<0)throw Error('Tarifa no válida');
    lines.push({label:rateLabels[key]??optionalRates[key],quantity,unit,amount});
  };
  if(job.service==='climate'){
    const qty=Number(job.quantity);
    if(job.task==='repair'){
      if(rates.repair&&qty)add('repair',qty);
      pending.push('Diagnóstico y coste de reparación');
    }
    else if(!qty)pending.push('Cantidad de equipos');
    else if(job.task==='diagnosis')add('diagnosis',qty);
    else if(!job.tons || job.tons==='unknown')pending.push('Capacidad del equipo');
    else for(const key of job.task==='both'?['remove','install']:[job.task])add(key+job.tons,qty);
    pending.push('Acceso, traslado y materiales si corresponden');
  }else if(job.service==='solar'){
    if(job.task==='install'){
      if(Number(job.panels)>0)add('panel',Number(job.panels));else pending.push('Cantidad de paneles');
      if(job.cable) add('cable',Number(job.cable));else pending.push('Metros de cable');
      const kW=Number(job.power);
      if(Number(job.inverters)!==1)pending.push('Cantidad y tarifa de los inversores');
      else if(kW>0&&kW<5)add('small');
      else if(kW>6&&kW<=10)add('medium');
      else if(kW>12)add('large');
      else pending.push('Potencia o tarifa del inversor por confirmar');
      pending.push('Transporte, jornadas y complejidad');
    }else if(job.task==='maintenance'){
      add('solarMaintenance');
      pending.push('Paneles, inversores y complejidad');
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
  return {lines,pending,total:lines.length && lines.some(line=>line.amount>0)?lines.reduce((sum,line)=>sum+line.amount,0):null};
}
