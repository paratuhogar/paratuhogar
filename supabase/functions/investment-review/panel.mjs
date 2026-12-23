import {validatePlan, portfolio} from './portfolio.mjs';

export class PanelError extends Error {
  constructor(message,status=422){super(message);this.status=status;}
}
function check(ok, msg){if(!ok)throw new PanelError(msg);}
function label(v,limit=85){
  check(typeof v==='string' && v.trim() && v.length<=limit && !/[<>\u0000-\u001f]/.test(v),'Revisa el nombre o el texto.');
  return v.trim().replace(/\s+/g,' ');
}
function integer(v,max=100000,min=0){
  check(Number.isSafeInteger(v) && v>=min && v<=max,'Revisa las cantidades y los importes.');
  return v;
}
function money(v,min=0){return integer(v,100000000,min);}
function date(v,now){
  check(typeof v==='string' && /^20\d\d-\d\d-\d\d$/.test(v) && Number.isFinite(Date.parse(v)) &&
    new Date(v).toISOString().slice(0,10)===v && v<=havana(now),'Comprueba la fecha. No se admiten fechas futuras.');
  return v;
}
export function havana(now){
  return new Intl.DateTimeFormat('sv-SE',{timeZone:'America/Havana',year:'numeric',month:'2-digit',day:'2-digit'}).format(now);
}
function atDayStart(day){
  const t=Date.parse(day+'T05:00:00Z');
  return new Date(t-(havana(new Date(t-3600000))===day?3600000:0)).toISOString();
}
function share(plan,i){return plan.lots.some(l=>l.funds[i]>0);}
function nameKey(str){return str.normalize('NFD').replace(/\p{Diacritic}/gu,'').toLowerCase();}
export async function fingerprint(code){
  const bytes=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(code));
  return Array.from(new Uint8Array(bytes),b=>b.toString(16).padStart(2,'0')).join('');
}
export async function guestIndex(plan,code,now){
  if(!/^inv-[a-f0-9]{32}$/.test(code))return -1;
  const hash=await fingerprint(code);
  return plan.people.findIndex((_,i)=>share(plan,i) && plan.access?.[i]?.hash===hash && plan.access[i].until>now.getTime());
}
export function panelData(plan,revision,snapshot,now){
  const data=portfolio(plan,snapshot?.orders||[],snapshot?.products||[]);
  return {revision, today:havana(now), fresh:!!snapshot, people:plan.people,
    invites:plan.people.map((_,i)=>share(plan,i)?(plan.access?.[i]?.until||0):null),
    lots:data.lots.map(l=>({title:l.title,funds:l.funds,shipping:l.shipping,
      items:l.items.map(p=>({title:p.title,name:p.name,units:p.units,cost:p.cost,price:p.base.price,comm:p.base.comm,
        free:p.free,sold:p.sold,pending:p.pending,flagged:!!(p.review||p.warnings),wholesale:p.wholesale,
        localOnly:!!p.localOnly,fixedPrice:!!p.fixedPrice,start:havana(new Date(p.start)),offline:p.offline||[]}))}))};
}
export async function editPlan(original,body,snapshot,now=new Date(),catalogItem=null){
  const plan=structuredClone(original);
  const op=body.op;
  let code;
  if(op==='issue'||op==='revoke'){
    const i=integer(body.person,plan.people.length-1);
    plan.access??={};
    if(op==='issue'){
      check(share(plan,i),'Primero registra un aporte de esta persona.');
      code='inv-'+crypto.randomUUID().replaceAll('-','');
      plan.access[i]={hash:await fingerprint(code),until:now.getTime()+30*86400000};
    }else delete plan.access[i];
  }else{
    const creating=op==='product' && body.lot===-1;
    if(creating){
      check(plan.lots.length<100,'Se alcanzó el máximo de lotes.');
      const title=label(body.lotTitle);
      check(!plan.lots.some(l=>nameKey(l.title)===nameKey(title)),'Ese lote ya existe.');
      plan.lots.push({title,items:[],funds:plan.people.map(()=>0),shipping:null});
    }
    const li=creating?plan.lots.length-1:integer(body.lot,plan.lots.length-1);
    const lot=plan.lots[li];
    if(op==='funds'){
      check(Array.isArray(body.funds) && body.funds.length===plan.people.length,'Revisa los aportes del lote.');
      lot.funds=body.funds.map(x=>money(x));
      lot.shipping=body.shipping===null?null:money(body.shipping);
      lot.title=label(body.title);
      check(!plan.lots.some(l=>l!==lot&&nameKey(l.title)===nameKey(lot.title)),'Ese nombre de lote ya existe.');
      if(body.newPerson){
        const name=label(body.newPerson,64);
        check(plan.people.length<100 && !plan.people.some(p=>nameKey(p)===nameKey(name)),'Comprueba si el participante ya existe.');
        plan.people.push(name);
        for(const l of plan.lots)l.funds.push(l===lot?money(body.amount,1):0);
      }else check(!body.amount,'Falta el nombre del nuevo participante.');
      for(const i of Object.keys(plan.access||{}))if(!share(plan,i))delete plan.access[i];
    }else{
      const add=op==='product' && body.item===-1;
      const ix=add?lot.items.length:integer(body.item,lot.items.length-1);
      const p=lot.items[ix];
      if(op==='product'){
        const title=label(body.title);
        const units=integer(body.units,100000,1);
        const cost=money(body.cost,1), price=money(body.price,1), comm=money(body.comm);
        check(comm<=price,'La comisión no puede superar el precio.');
        const wholesale=body.wholesale?{price:money(body.wholesale.price,1),comm:money(body.wholesale.comm)}:null;
        check(!wholesale||wholesale.comm<=wholesale.price,'Revisa el precio y la comisión mayoristas.');
        check(!lot.items.some(x=>x!==p&&nameKey(x.title)===nameKey(title)),'Ya existe ese producto en el lote.');
        if(add){
          check(plan.lots.flatMap(l=>l.items).length<100,'Se alcanzó el máximo de productos.');
          check(!body.webId || catalogItem?.id===body.webId,'Selecciona el producto del catálogo.');
          lot.items.push({id:catalogItem?.id||crypto.randomUUID(),name:catalogItem?.nombre||title,localOnly:!catalogItem,
            start:atDayStart(date(body.start,now)),icon:'logo'});
        }
        Object.assign(lot.items[ix],{title,units,cost,price,comm,wholesale,fixedPrice:!!body.fixedPrice});
      }else if(op==='retail'){
        check(body.confirmed===true,'Confirma que es una venta física cobrada y sin pedido web.');
        const n=integer(body.n,100000,1), price=money(body.price,1),comm=money(body.comm);
        const soldAt=date(body.date,now);
        check(soldAt>=havana(new Date(p.start)) && (!p.end||soldAt<havana(new Date(p.end))),'La fecha queda fuera del lote.');
        check(comm<=price,'La comisión no puede superar el precio.');
        p.offline??=[];
        p.offline.push({n,price,comm,date:soldAt,created:now.toISOString()});
      }else if(op==='void'){
        const sale=p.offline?.[integer(body.sale)];
        check(sale&&!sale.voided,'Esa venta ya no está activa.');
        sale.voided=now.toISOString();
        sale.reason=label(body.reason,120);
      }else throw new PanelError('Acción desconocida.');
      try{validatePlan(plan);}catch{throw new PanelError('El producto ya está vinculado a otra compra en esas fechas o hay datos incompletos.');}
      if(op!=='void'){
        if(!snapshot&&!lot.items[ix].localOnly)throw new PanelError('No se pudo verificar el inventario web. Vuelve a intentarlo.',503);
        const current=portfolio(plan,snapshot?.orders||[],snapshot?.products||[]).lots[li].items[ix];
        check(current.free>=0&&!current.review&&!current.warnings,
          'La cantidad supera las unidades libres o hay pedidos por verificar. Revisa el desglose.');
      }
    }
  }
  validatePlan(plan);
  check(JSON.stringify(plan).length<=300000,'El historial requiere revisión antes de añadir más datos.');
  return {plan,code};
}
