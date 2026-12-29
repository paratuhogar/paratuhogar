// Inputs to the service-role RPC are reconstructed here. No client-provided actor.
import { maxBytes } from './media.mjs';
const uuid=/^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/i;
const publicOps=new Set(['shop','interest','event','stories','image','ticket','status']);
const origins=new Set(['https://paratuhogar.org','https://www.paratuhogar.org','https://paratuhogar.github.io']);
function assert(value,message='Revisa los campos de la solicitud.',status=400){
 if(!value)throw Object.assign(new Error(message),{publicStatus:status});
}
function word(value,max=80,min=1){
 assert(typeof value==='string');
 const text=value.trim().replace(/\s+/g,' ');
 assert(text.length>=min&&text.length<=max&&!/[<>\x00-\x1f\u202a-\u202e\u2066-\u2069]/.test(text));
 return text;
}
function publicText(value,max,min=1){
 const text=word(value,max,min);
 assert(!/(?:\d[ .()-]*){7}|@|https?:|www\.|gestor/i.test(text),'Quita teléfonos, correos, enlaces y datos internos.');
 return text;
}
function id(value){assert(typeof value==='string'&&/^[a-zA-Z0-9_-]{1,90}$/.test(value));return value}
function uid(value){assert(uuid.test(value));return value.toLowerCase()}
function option(value,values){assert(values.includes(value));return value}
function settings(s){
 const selected=(v,n)=>{assert(Array.isArray(v)&&v.length<=n);return [...new Set(v)]};
 const group=(v,re)=>{if(!v)return '';assert(typeof v==='string'&&re.test(v),'Usa el enlace de invitación de WhatsApp.');return v};
 return {theme:option(s.theme,['vitrina','lista','destacado','ofertas','premium']),
  color:option(s.color,['azul','verde','violeta','vino','grafito']),
  intro:publicText(s.intro,108,0),picks:selected(s.picks,6).map(id),categories:selected(s.categories,4).map(c=>publicText(c,60)),
  group:group(s.group,/^https:\/\/chat\.whatsapp\.com\/[\w-]{8,90}$/),
  channel:group(s.channel,/^https:\/\/(?:www\.)?whatsapp\.com\/channel\/[\w-]{8,90}$/)};
}
export function normalize(input){
 const {op}=input,a={op};
 if(publicOps.has(op)&&input.owner)a.owner=uid(input.owner);
 switch(op){
  case 'shop': if(input.id)a.id=uid(input.id);if(input.product)a.product=id(input.product);break;
  case 'ticket':
   assert(typeof input.proof==='string'&&/^pthn[12]\.\d{13}\.p\.\d{1,2}(?:\.[a-f0-9]{64}){5}$/.test(input.proof));
   a.proof=input.proof;if(input.id)a.id=uid(input.id);break;
  case 'status':a.id=uid(input.id);break;
  case 'goals':
   for(const k of ['week','month']){assert(Number.isInteger(input[k])&&input[k]>=0&&input[k]<=1000000);a[k]=input[k]}break;
  case 'follow':
   a.id=uid(input.id);a.due=input.due||null;
   if(a.due)assert(typeof a.due==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(a.due)&&Number.isFinite(Date.parse(a.due))&&new Date(a.due).toISOString().startsWith(a.due));break;
  case 'daily':case 'stories':case 'admin':case 'mine':break;
  case 'withdraw':case 'drop':case 'done':case 'image':a.id=uid(input.id);break;
  case 'save':a.settings=settings(input.settings);break;
  case 'review':
   a.kind=option(input.kind,['product','story','portrait']);
   assert(input.permission===true,'Falta el permiso para publicar.');
   a.permission=true;a.main=input.main===true;a.share=input.share===true;
   if(a.kind==='product'){a.order=id(input.order);a.product=id(input.product)}
   if(a.kind==='story')assert(a.main);
   if(a.kind==='portrait')assert(input.file);
   a.alias=publicText(input.alias,32);a.quote=publicText(input.quote,360,a.kind==='portrait'?0:8);
   break;
  case 'moderate':
   a.id=uid(input.id);a.status=option(input.status,['approved','rejected']);a.note=word(input.note||'',140,0);break;
  case 'interest':
   assert(input.permission===true);a.permission=true;
   a.phone=word(input.phone,22).replace(/[\s+()-]/g,'');
   assert(/^\d{8,15}$/.test(a.phone),'Comprueba tu número de WhatsApp.');
   if(a.phone.length===8)a.phone='53'+a.phone;
   if(input.product)a.product=id(input.product);
   a.request=word(input.request,160,3);break;
  case 'event':
   if(input.event==='visit'&&a.owner&&input.campaign==='posventa')a.campaign='posventa';
   a.event=option(input.event,['visit','view','ask','cart','recommend']);if(input.product)a.product=id(input.product);break;
  case 'set':
   a.kind=option(input.kind,['collection','quote']);a.title=publicText(input.title,62);
   if(input.delivery_zone!==undefined){
    assert(a.kind==='quote'&&input.delivery_zone);
    const {municipio,localidad}=input.delivery_zone;
    a.delivery_zone={municipio:word(municipio,100),localidad:word(localidad,150)};
   }
   assert(Array.isArray(input.items)&&input.items.length>0&&input.items.length<=24);
   a.items=input.items.map(v=>{assert(Number.isInteger(v.qty)&&v.qty>=1&&v.qty<=20);return {id:id(v.id),qty:a.kind==='quote'?v.qty:1}});
   assert(new Set(a.items.map(v=>v.id)).size===a.items.length);break;
  case 'reason':
   a.order=id(input.order);
   a.reason=option(input.reason,['Precio','Mensajería','Demora','Sin existencias','Sin respuesta','Otra oferta','Duplicado','Otro']);break;
  default:assert(false);
 }
 return a;
}
async function read(req){
 let n=0,raw='';const decoder=new TextDecoder();
 for await(const part of req.body){n+=part.length;assert(n<=560000,'Reduce el tamaño de la imagen.',413);raw+=decoder.decode(part,{stream:true})}
 return JSON.parse(raw+decoder.decode());
}
export function createHandler({session,call,images,localOrigin,rateKey}){
 return async req=>{
  const origin=req.headers.get('origin');
  const headers={'content-type':'application/json','cache-control':'private, no-store','vary':'Origin','access-control-allow-origin':origin||'https://paratuhogar.org','access-control-allow-methods':'POST, OPTIONS','access-control-allow-headers':'authorization, apikey, content-type'};
  const reply=(body,status=200)=>new Response(JSON.stringify(body),{headers,status});
  if(origin&&!(localOrigin?origin===localOrigin:origins.has(origin)))return new Response(null,{status:403});
  if(req.method==='OPTIONS')return new Response(null,{headers,status:204});
  if(req.method!=='POST')return reply({},405);
  try{
   const auth=req.headers.get('authorization');
   const input=await read(req),args=normalize(input);
   const actor=(!publicOps.has(args.op)||args.op==='image'&&auth)?await session(auth):null;
   if(!publicOps.has(args.op)||auth&&args.op==='image')assert(uuid.test(actor),'Vuelve a iniciar sesión.',401);
   if(['event','interest','ticket','status'].includes(args.op))args.bucket=await rateKey(req,args.op);
   let upload;
   if(args.op==='review'&&input.file){
    assert(typeof input.file==='string'&&input.file.startsWith('data:image/jpeg;base64,'));
    const bytes=Uint8Array.from(atob(input.file.slice(23)),c=>c.charCodeAt(0));
    assert(bytes.length>100&&bytes.length<=maxBytes&&bytes[0]===255&&bytes[1]===216&&bytes[2]===255&&bytes.at(-2)===255&&bytes.at(-1)===217,'Adjunta una foto JPG de hasta 400 KB.');
    args.media=crypto.randomUUID();await images.write(args.media,bytes);upload=args.media;
   }
   let result;
   try{result=await call(actor,args)}catch(e){
    if(upload)await images.remove(upload).catch(()=>{});
    const message=({limit:'Demasiados intentos. Prueba más tarde.',delivery:'El producto debe coincidir con tu pedido entregado.',product:'Revisa la disponibilidad de los equipos.',moderation:'La revisión requiere otra cuenta autorizada.',private:'Acceso restringido.'})[e.message];
    if(e.code==='23505')return reply({error:'Ya existe una publicación para esta selección. Retírala antes de sustituirla.'},409);
    if(message)return reply({error:message},e.message==='private'?403:400);
    throw e;
   }
   if(args.op==='image'){
    assert(uuid.test(result.media),'Imagen no disponible.',404);
    return new Response(await images.read(result.media),{headers:{...headers,'content-type':'image/jpeg','x-content-type-options':'nosniff'}});
   }
   if(result.removed){await images.remove(result.removed);delete result.removed}
   return reply({data:result});
  }catch(e){
   if(e.publicStatus)return reply({error:e.message},e.publicStatus);
   if(e instanceof SyntaxError||e instanceof TypeError&&/undefined|null/.test(e.message))return reply({error:'Solicitud incompleta.'},400);
   return reply({error:'No se pudo completar la operación. Inténtalo de nuevo.'},503);
  }
 };
}
