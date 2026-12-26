import {money,valid} from './sales-api.mjs';

const clean=value=>String(value??'').replace(/\*/g,'').replace(/\s+/g,' ').trim();
const units=n=>n+(n===1?' equipo':' equipos');
export function warranty(value){
 const term=clean(value);
 if(!term)return 'Garantía por consultar';
 if(/^(?:no|0(?:\s*(?:d[ií]as?|mes(?:es)?|a[nñ]os?))?)$/i.test(term))return 'Sin garantía';
 return /garant[ií]a/i.test(term)?term:'Garantía '+term;
}

// Only public product fields enter the message. Recalculate when sharing saved selections.
export function offerMessages(set,product,url,shipping=null){
 const quote=set.kind==='quote';
 const rows=set.items.map(item=>{
  const p=product(item.id),qty=quote?item.qty:1;
  const price=Number(p?.precio),available=valid(p);
  const priced=available&&Number.isFinite(price)&&price>0;
  const name=clean(p?.nombre)||'Equipo retirado';
  const detail=!available?'Sin disponibilidad':(priced?money(price*qty):'Precio por consultar')+' · '+warranty(p.garantia);
  return {available,priced,price,qty,p,line:(quote?qty+' × ':'• ')+name+' · '+detail};
 });
 const active=rows.filter(r=>r.available),count=active.length;
 const priced=count>0&&active.every(r=>r.priced);
 const quantity=active.reduce((n,r)=>n+r.qty,0);
 const unavailable=rows.reduce((n,r)=>r.available?n:n+r.qty,0);
 const title=clean(set.title)||(quote?'Tu cotización':'Mi selección');
 const budget=!quote&&title==='Equipos por menos de $100';
 const under100=budget&&priced&&active.every(r=>r.price<100);
 const headline=under100?units(count)+' por menos de $100':budget?'Mi selección':title;
 const header='🏠 *Para Tu Hogar*\n\n'+(quote?'📋':'🔥')+' *'+headline+'*';
 const note=unavailable?'\n'+units(unavailable)+' sin disponibilidad.':'';
 let delivery='🚚 Mensajería según la zona.',summary='',totals='';
 if(quote){
  summary=units(quantity)+' en tu cotización';
  delivery='🚚 Mensajería por confirmar según la zona.';
  if(priced&&!unavailable){
   const amount=active.reduce((n,r)=>n+r.price*r.qty,0);
   totals='Equipos: *'+money(amount)+'*\n';
   if(Number.isFinite(shipping)&&shipping>=0){
    delivery=(shipping===0?'🚚 Mensajería sin costo adicional.':'🚚 Mensajería estimada: '+money(shipping))+
     '\n*Total estimado: '+money(amount+shipping)+'*';
   }
  }else summary='Consulta disponibilidad y precio antes de confirmar.';
 }else if(count){
  const minimum=priced?(count===1?'':'Desde ')+money(Math.min(...active.map(r=>r.price))):'';
  const description=under100?'':units(count)+(count===1?' disponible':' disponibles');
  summary=[description,minimum].filter(Boolean).join(' · ')+'\nGarantía según el producto.';
 }else summary='Escríbeme para consultar otras opciones.';
 const rules=globalThis.PTHCheckoutForm;
 if(rules&&count){
  const pickup=active.filter(r=>rules.requiresPickup(r.p));
  const free=active.every(r=>rules.freeDelivery(r.p));
  if(pickup.length||free){
   delivery=pickup.length?(quote||pickup.length===count?'📍 Solo recogida en almacén, sin costo.':'📍 Algunos equipos solo admiten recogida en almacén. Consulta cada ficha.'):'🚚 Envío ordinario gratis.';
   if(quote&&priced&&!unavailable)delivery+='\n*Total estimado: '+money(active.reduce((n,r)=>n+r.price*r.qty,0))+'*';
  }
 }
 if(quote&&set.delivery_zone)delivery+='\nZona: '+clean(set.delivery_zone.localidad)+', '+clean(set.delivery_zone.municipio);
 const terms=totals+delivery+'\n💵 *Paga al recibir tu equipo.*';
 const footer=(quote?'👇 *Revisa tu cotización*':'👇 *Ver selección*')+'\n'+url;
 return {
  short:[header,summary+note,terms,footer,'💬 Escríbeme si tienes dudas.'].join('\n\n'),
  detailed:[header,rows.map(r=>r.line).join('\n'),terms,'Revisa precios y disponibilidad antes de confirmar.',footer].join('\n\n'),
  link:url
 };
}
