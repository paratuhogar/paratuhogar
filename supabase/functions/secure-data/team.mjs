import {actorKind} from './policy.mjs';
const uuid = id => typeof id==='string' && /^[a-f\d]{8}-(?:[a-f\d]{4}-){3}[a-f\d]{12}$/i.test(id);
const check = (ok,message='Datos del equipo no válidos.') => {
 if(!ok) throw Object.assign(Error(message),{status:400});
};
export const validChannel = value => typeof value==='string' && /^(estado|facebook|directo|grupo\d{0,3}|telegram|clasificados|seguimiento|reactivar|pagina|qr)(?:-[1-8]-[1-4])?$/.test(value);

export async function team(db,body,actor,hash,request) {
 const {operation:op,member,offset=0}=body;
 let owner=actor?.id, token;
 const b={offset};
 check(Number.isInteger(offset)&&offset>=0&&offset<=1000000);
 if(['visit','redeem'].includes(op)){
  const ip=request.headers.get('cf-connecting-ip')||request.headers.get('x-forwarded-for')?.split(',')[0]||'unknown';
  const limit=await db.rpc('pth_check_login_rate',{p_key:await hash('team:'+op+':'+ip),p_limit:30});
  check(limit.data===true,'Espera unos minutos para reintentar.');
  owner=null;
  if(op==='visit'){
   check(uuid(body.owner)&&validChannel(body.channel));
   owner=body.owner;b.channel=body.channel;
  }else{
   check(/^[a-f0-9]{64}$/.test(body.code)&&typeof body.password==='string');
   b.digest=await hash(body.code);b.password=body.password;
  }
 }else{
  check(['admin','gestor'].includes(actorKind(actor))&&actor.estado==='activo'&&actor.activo!==false&&uuid(owner),'Acceso restringido.');
  check(['recover','notes','summary','report','history','payroll','due','pay','receipts','proof','reverse'].includes(op));
  if(['recover','notes','history','due','pay'].includes(op)){
   check(uuid(member));b.member=member;
  }
  if(op==='recover'){
   token=crypto.randomUUID().replaceAll('-','')+crypto.randomUUID().replaceAll('-','');
   b.digest=await hash(token);
  }
  if(op==='summary')b.roster=body.roster===true;
  if(op==='report'){check([7,30,90,365].includes(body.days));b.days=body.days;}
  if(op==='payroll'){
   check(['','pendiente','pagado'].includes(body.filter));
   b.query=String(body.query||'').slice(0,100);b.filter=body.filter;
  }
  if(op==='notes'){
   check(['Nueva','Contactado','Pospuesta','Archivada','Formación','En seguimiento'].includes(body.stage));
   check(Number.isInteger(body.goal)&&body.goal>=0&&body.goal<=100000&&Number.isInteger(body.steps)&&body.steps>=0&&body.steps<=31);
   Object.assign(b,{stage:body.stage,note:String(body.note||'').slice(0,800),goal:body.goal,steps:body.steps});
  }
  if(op==='reverse'){
   check(uuid(body.receipt)&&typeof body.reason==='string'&&body.reason.trim().length>=4&&body.reason.length<=300);
   b.receipt=body.receipt;b.reason=body.reason.trim();
  }
  if(op==='proof'){check(uuid(body.receipt));b.receipt=body.receipt;}
  if(op==='pay'){
   if(body.proof){
    check(typeof body.proof==='string'&&body.proof.length<=110000&&/^data:image\/jpeg;base64,\/9j\/[A-Za-z0-9+/]+=*$/.test(body.proof));
    b.proof=body.proof;
   }
   const {ids,amount,method,date}=body;
   check(Array.isArray(ids)&&ids.length>0&&ids.length<=100&&ids.every(uuid)&&new Set(ids).size===ids.length);
   check(Number.isFinite(amount)&&amount>=0&&['Transferencia','Efectivo','Otro'].includes(method));
   check(/^\d{4}-\d\d-\d\d$/.test(date)&&Number.isFinite(Date.parse(date))&&new Date(date).toISOString().startsWith(date)&&Date.parse(date)<=Date.now());
   Object.assign(b,{ids,amount,method,date,reference:String(body.reference||'').slice(0,100),note:String(body.note||'').slice(0,300)});
  }
 }
 const {data,error}=await db.rpc('pth_team',{p_owner:owner,op,b});
 check(!error,op==='redeem'?'Enlace vencido o contraseña no válida.':op==='pay'?'No se confirmó el pago. Actualiza y revisa los recibos.':'No se pudo consultar el equipo. Actualiza y reintenta.');
 return {data:token?{token,phone:data}:data,error:null};
}
