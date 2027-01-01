import {team,validChannel} from './team.mjs';
import {rewards,rewardVisit} from './rewards.mjs';
import {saveSellerPrice} from './seller-price.mjs';
import './questionnaire-validation.js';
import {servicePilot} from './service-pilot.mjs';
import {announcement} from './announcement.mjs';
import {feedback} from './feedback.mjs';
import {pushSettings} from './push.mjs';
import {createCheckoutService,deliveryHouseNumber,houseNumberMessage,isPickupAddress} from './checkout.mjs';
import {sellerProfile} from './seller-profile.mjs';
import {publicName} from './public-name.mjs';
import {ranking} from './ranking.mjs';
import {pointsWallet} from './points-wallet.mjs';
import {pointsCash} from './points-cash.mjs';
import {coupons} from './coupons.mjs';
import {customerBindings} from './customer-bindings.mjs';
import {reviewSubgestor} from './subgestor-review.mjs';
import {assignHalfCommissions} from './commission-assignment.mjs';
import {PROTECTED_TABLES,MY_RPCS,ADMIN_RPCS,OWNER_IDS,actorKind,scopeFor,projectRow,calculateSale} from './policy.mjs';

const ALLOWED_FILTERS=new Set(['eq','neq','gt','gte','lt','lte','like','ilike','is','in','not','or']);
const ORIGINS=new Set(['https://paratuhogar.org','https://www.paratuhogar.org','http://localhost:8080','http://127.0.0.1:8080']);
const encode=value=>new TextEncoder().encode(value);
// Expiry is response metadata, never a profile field or a bearer capability.
const sessionExpiries=new WeakMap();
const DAY=86400000,SELLER_SESSION_AGE=30*DAY;
export async function hash(value) {return Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',encode(String(value)))),v=>v.toString(16).padStart(2,'0')).join('');}
const fail=(message,status=403,publicCode)=>{throw Object.assign(Error(message),{status,publicCode});};
const cleanProfile=actor=>{const profile={...actor,password:'__session__'};delete profile.questionnaire;delete profile.application_token;return profile;};
const pick=(row,columns)=>!columns||columns==='*'?row:Object.fromEntries(columns.split(',').map(s=>s.trim()).filter(k=>Object.hasOwn(row,k)).map(k=>[k,row[k]]));
const normalized=value=>String(value||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').trim().toLowerCase();
// Same key as pth_customers.registration_phone; do not rewrite stored phones.
const registrationPhoneKey=value=>{
  const digits=String(value||'').replace(/\D/g,'');
  if(/^\d{8}$/.test(digits))return digits;
  if(/^53\d{8}$/.test(digits))return digits.slice(2);
  if(/^0\d{8}$/.test(digits))return digits.slice(1);
  if(/^053\d{8}$/.test(digits))return digits.slice(3);
  if(/^0053\d{8}$/.test(digits))return digits.slice(4);
  return digits.replace(/^00/,'')||null;
};
export function validateQuery(body,actor) {
  const {table,op='select',columns='*',filters=[],orders=[]}=body;
  if(!PROTECTED_TABLES.has(table)||!['select','insert','update','delete','upsert'].includes(op)) fail('Operación no permitida.');
  const safeProjection=typeof columns==='string'&&table==='productos'
    ? columns.split(',').map(column=>column.trim()==='tamaño_envio'?'size':column).join(',') : columns;
  if(typeof safeProjection!=='string'||!/^(?:\*|[a-zA-Z0-9_, ]+)$/.test(safeProjection)) fail('Selecciona únicamente campos de esta tabla.');
  if(!Array.isArray(filters)||filters.length>30||!Array.isArray(orders)||orders.length>8) fail('Consulta no válida.');
  const restricted=['public','subgestor','mensajero'].includes(actorKind(actor));
  const financial=/comision|costo_proveedor|pago_gestor|estado_financiero/i;
  for(const filter of filters) {
    if(!ALLOWED_FILTERS.has(filter.method)) fail('Filtro no permitido.');
    if(filter.method==='or'&&actorKind(actor)!=='admin') fail('Los filtros compuestos requieren un administrador.');
    const text=filter.method==='or'?String(filter.value):String(filter.column);
    if(table==='inventario_eventos'&&actorKind(actor)!=='admin'&&(filter.method==='or'||text==='datos_producto')) fail('No puedes filtrar instantáneas privadas de inventario.');
    if(/password|token|credential/i.test(text)||(restricted&&financial.test(text))||(table==='gestores'&&actorKind(actor)!=='admin'&&/team_source|email|rol|activo|comision|jefe_id|fecha_rescate|acceso_vip|questionnaire|application_token/i.test(text))) fail('No tienes permiso para filtrar datos privados.');
    if(filter.method!=='or'&&!/^[a-zA-Z_][a-zA-Z0-9_]*$/.test(filter.column)) fail('Campo de filtro no válido.');
    if(filter.method==='not'&&!['eq','neq','is','in','like','ilike'].includes(filter.operator)) fail('Operador no permitido.');
  }
  for(const order of orders) if(!/^[a-zA-Z_][a-zA-Z0-9_]*$/.test(order.column)||/password|token/i.test(order.column)||(restricted&&financial.test(order.column))||(table==='inventario_eventos'&&actorKind(actor)!=='admin'&&order.column==='datos_producto')||(table==='gestores'&&actorKind(actor)!=='admin'&&/team_source|email|rol|activo|comision|jefe_id|fecha_rescate|acceso_vip|questionnaire|application_token/i.test(order.column))) fail('No tienes permiso para ordenar datos privados.');
  return body;
}
function applyQuery(query,body,scope=[]) {
  for(const [method,column,value] of scope) query=query[method](column,value);
  for(const f of body.filters||[]) {
    if(f.method==='or') query=query.or(f.value);
    else if(f.method==='not') query=query.not(f.column,f.operator,f.value);
    else query=query[f.method](f.column,f.value);
  }
  for(const o of body.orders||[]) query=query.order(o.column,{ascending:o.ascending!==false,nullsFirst:o.nullsFirst===true});
  if(body.range) {
    const [from,to]=body.range.map(Number);
    if(!Number.isInteger(from)||!Number.isInteger(to)||from<0||to<from||to-from>=2000) fail('Rango no válido.');
    query=query.range(from,to);
  } else query=query.limit(Math.min(2000,Math.max(1,Number(body.limit)||1000)));
  return query;
}
// A failed lookup cannot prove that a session or account is invalid.
// Stop before protected work, but let the same session retry after recovery.
async function authLookup(read) {
  let result;
  try {result=await read();} catch {fail('No se pudo verificar la sesión. Intenta de nuevo.',503,'SERVICE_UNAVAILABLE');}
  if(result.error) fail('No se pudo verificar la sesión. Intenta de nuevo.',503,'SERVICE_UNAVAILABLE');
  return result.data;
}
async function parentFor(db,profile) {
  if(!profile?.parent_id) return null;
  const data=await authLookup(()=>db.from('gestores').select('*').eq('id',profile.parent_id).maybeSingle());
  if(!data||data.parent_id||data.estado!=='activo'||data.activo===false) fail('La cuenta principal no está activa.',401);
  return data;
}
async function renewSellerSession(db,session,actor) {
  if(!['gestor','subgestor'].includes(actorKind(actor)))return session.expires_at;
  const now=Date.now();
  // Activity slides the window at most once a day, never by trusting the browser.
  if(Date.parse(session.expires_at)>now+SELLER_SESSION_AGE-DAY)return session.expires_at;
  const expiresAt=new Date(now+SELLER_SESSION_AGE).toISOString();
  const changed=await authLookup(()=>db.from('pth_secure_sessions').update({expires_at:expiresAt})
    .eq('token_hash',session.token_hash).eq('expires_at',session.expires_at)
    .gt('expires_at',new Date(now).toISOString()).select('expires_at').maybeSingle());
  if(changed)return changed.expires_at;
  // Another request may have renewed it; a deleted/revoked session stays invalid.
  const current=await authLookup(()=>db.from('pth_secure_sessions').select('expires_at')
    .eq('token_hash',session.token_hash).gt('expires_at',new Date().toISOString()).maybeSingle());
  if(!current)fail('Tu sesión venció. Vuelve a entrar para continuar.',401);
  return current.expires_at;
}
async function resolveActor(db,token) {
  if(!token) return null;
  if(typeof token!=='string'||token.length!==64) fail('Inicia sesión de nuevo.',401);
  const tokenHash=await hash(token);
  const session=await authLookup(()=>db.from('pth_secure_sessions').select('*').eq('token_hash',tokenHash).gt('expires_at',new Date().toISOString()).maybeSingle());
  if(!session) fail('Tu sesión venció. Inicia sesión de nuevo.',401);
  if(session.mensajero_id){
    const driver=await authLookup(()=>db.from('mensajeros').select('*').eq('id',session.mensajero_id).maybeSingle());
    if(!driver?.activo||await hash(driver.pin)!==session.credential_hash)fail('Inicia sesión de nuevo.',401);
    const actor={id:driver.id,nombre:driver.nombre,telefono:driver.telefono,rol:'mensajero'};
    sessionExpiries.set(actor,session.expires_at);return actor;
  }
  const profile=await authLookup(()=>db.from('gestores').select('*').eq('id',session.gestor_id).maybeSingle());
  if(!profile||profile.estado!=='activo'||profile.activo===false||await hash(profile.password)!==session.credential_hash) fail('La cuenta o sesión ya no está activa.',401);
  const parent=await parentFor(db,profile);
  const actor={...profile,parent_nombre:parent?.nombre,parent_telefono:parent?.telefono};
  sessionExpiries.set(actor,await renewSellerSession(db,session,actor));return actor;
}
async function login(db,body,request) {
  const username=String(body.username||'').trim();
  const password=String(body.password||'').trim();
  if(!username||!password||username.length>200||password.length>512) fail('Usuario o contraseña incorrectos. Intenta con tu teléfono registrado y contraseña; en Cuba puedes usar ocho dígitos o +53.',401);
  const ip=request.headers.get('x-forwarded-for')?.split(',')[0]||'unknown';
  const phone=username.replace(/\D/g,'').replace(/^53(?=\d{8}$)/,'');
  const rateIdentity=phone.length===8?phone:normalized(username);
  const {data:allowed,error:rateError}=await db.rpc('pth_check_login_rate',{p_key:await hash(`identity:${rateIdentity}`)});
  if(rateError||allowed!==true) fail('Demasiados intentos. Espera unos minutos y vuelve a intentar.',429);
  const {data:ipAllowed,error:ipError}=await db.rpc('pth_check_login_rate',{p_key:await hash(`ip:${ip}`),p_limit:200});
  if(ipError||ipAllowed!==true)fail('Demasiados intentos. Espera unos minutos.',429);
  const {data:rows,error}=await db.rpc('pth_profile_login',{
    p_identity:normalized(username),p_phone:phone,p_password:password
  });
  if(error) fail('No se pudo verificar el acceso.',503);
  const identity=normalized(username);
  const exact=(rows||[]).filter(g=>g.id===username||normalized(g.nombre)===identity||normalized(g.email)===identity||(phone.length===8&&String(g.telefono||'').replace(/\D/g,'').replace(/^53(?=\d{8}$)/,'')===phone));
  const matches=exact.length?exact:(rows||[]).filter(g=>normalized(g.nombre).startsWith(`${identity} `));
  if(matches.length!==1) fail('Usuario o contraseña incorrectos. Intenta con tu teléfono registrado y contraseña; en Cuba puedes usar ocho dígitos o +53.',401);
  const profile=matches[0];
  if(profile.estado!=='activo'||profile.activo===false) fail('Tu cuenta necesita revisión. Contacta con tu comercial principal o con administración.',401);
  const parent=await parentFor(db,profile);
  const token=Array.from(crypto.getRandomValues(new Uint8Array(32)),v=>v.toString(16).padStart(2,'0')).join('');
  const expiresAt=new Date(Date.now()+(['gestor','subgestor'].includes(actorKind(profile))?SELLER_SESSION_AGE:7*DAY)).toISOString();
  const {error:sessionError}=await db.from('pth_secure_sessions').insert({token_hash:await hash(token),gestor_id:profile.id,credential_hash:await hash(profile.password),expires_at:expiresAt});
  if(sessionError) fail('No se pudo iniciar la sesión.',503);
  return {token,expiresAt,profile:cleanProfile({...profile,parent_nombre:parent?.nombre,parent_telefono:parent?.telefono})};
}
async function loginMessenger(db,body){
  const pin=String(body.pin||'').trim();if(!pin||pin.length>100)fail('PIN incorrecto.',401);
  const {data:allowed}=await db.rpc('pth_check_login_rate',{p_key:await hash('messenger-login'),p_limit:200});
  if(!allowed)fail('Demasiados intentos.',429);
  const {data:driver,error}=await db.from('mensajeros').select('*').eq('pin',pin).eq('activo',true).maybeSingle();
  if(error||!driver)fail('PIN incorrecto o mensajero inactivo.',401);
  const token=Array.from(crypto.getRandomValues(new Uint8Array(32)),v=>v.toString(16).padStart(2,'0')).join('');
  const expiresAt=new Date(Date.now()+86400000).toISOString();
  const {error:sessionError}=await db.from('pth_secure_sessions').insert({token_hash:await hash(token),mensajero_id:driver.id,credential_hash:await hash(pin),expires_at:expiresAt});
  if(sessionError)fail('No se pudo iniciar la sesión.',503);
  return {token,expiresAt,profile:{id:driver.id,nombre:driver.nombre,telefono:driver.telefono,rol:'mensajero'}};
}
async function canonicalSale(db,table,input,actor,checkoutPrices=false) {
  const allowed=['gestor','subgestor_id','cliente','telefono','ci','direccion','municipio','costo_mensajeria','proveedor','orden_dia','origen','garantia_venta','garantia_dias','submission_token'];
  const row=Object.fromEntries(allowed.filter(key=>Object.hasOwn(input,key)).map(key=>[key,input[key]]));
  const lines=input._lineas;
  // Approval preserves the stored financial snapshot; a browser cannot rewrite it.
  if(table==='pedidos'&&input.subgestor_nombre) {
    if(!actor||actorKind(actor)==='subgestor'||!input.id) fail('Este pedido debe aprobarlo su comercial principal.');
    let query=db.from('pedidos_subgestores').select('*').eq('id',input.id);
    if(actorKind(actor)!=='admin') query=query.eq('parent_gestor_id',actor.id);
    const {data:pending,error}=await query.maybeSingle();
    if(error||!pending) fail('No se encontró el pedido pendiente autorizado.');
    if(pending.estado!=='Pendiente Aprobacion') fail('Este pedido ya no está pendiente de aprobación.');
    // The stored queue row is authoritative; a client marker never admits a key.
    if((input.submission_token??null)!==(pending.submission_token??null)) fail('No coincide la clave del pedido pendiente.');
    if(!Number.isFinite(Number(pending.comision_total))||Number(pending.comision_subgestor)<0||Number(pending.comision_subgestor)>Number(pending.comision_total)) fail('Revisa el reparto de este pedido antes de aprobarlo.');
    row.id=pending.id;
    row.gestor=pending.parent_gestor_nombre;
    for(const field of ['cliente','telefono','ci','direccion','municipio','producto','total','costo_mensajeria','comision_total','comision_subgestor','orden_dia','proveedor','garantia_venta','garantia_dias','submission_token','subgestor_nombre']) row[field]=pending[field];
    row.comision_parent=Number(pending.comision_total)-Number(pending.comision_subgestor);
    row.estado='Pendiente';row.pago_gestor='Pendiente';row.pago_subgestor='Pendiente';
    return row;
  }
  let seller=null;
  if(table==='pedidos_subgestores') {
    const {data}=await db.from('gestores').select('*').eq('id',row.subgestor_id).maybeSingle();seller=data;
    if(!seller?.parent_id) fail('La cuenta de atención no es válida.');
  } else if(row.gestor&&row.gestor!=='Venta Directa') {
    // Own direct orders use the server-verified session identity, never a submitted ID.
    const ownPrincipal=actor?.id&&actor.nombre===row.gestor&&['gestor','admin'].includes(actorKind(actor));
    const isId=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(String(row.gestor));
    const {data,error}=await db.from('gestores').select('*').eq(ownPrincipal||isId?'id':'nombre',ownPrincipal?actor.id:row.gestor).maybeSingle();seller=data;
    if(error) fail('No se pudo verificar la cuenta de atención.');
    if(!seller||seller.parent_id||(ownPrincipal&&seller.nombre!==row.gestor)) fail('El vendedor no es válido para un pedido directo.');
  }
  if(seller&&(seller.estado!=='activo'||seller.activo===false)) fail('El vendedor no está activo.');
  if(actorKind(actor)==='subgestor'&&seller?.id!==actor.id) fail('Solo puedes registrar tus propias ventas.');
  const parent=await parentFor(db,seller);
  if(!Array.isArray(lines)||!lines.length) fail('Actualiza la página antes de registrar el pedido.');
  const {data:products,error}=await db.from('productos').select('id,nombre,precio,comision,precio_flexible,proveedor,disponible').in('id',[...new Set(lines.map(l=>l.producto_id))]);
  if(error) fail('No se pudieron verificar los equipos.',503);
  if((products||[]).some(p=>p.disponible!=='SI'||p.proveedor!==row.proveedor)) fail('Revisa disponibilidad y proveedor de los equipos.');
  const owner=parent?.nombre||seller?.nombre;
  const {data:prices,error:priceError}=owner?await db.from('precios_personalizados').select('*').eq('gestor',owner):{data:[],error:null};
  if(priceError) fail('No se pudieron verificar las condiciones de venta.',503);
  const sale=calculateSale(lines,products||[],prices||[],Boolean(parent));
  const shipping=Number(row.costo_mensajeria)||0;
  if(shipping<0||!Number.isFinite(shipping)) fail('Envío no válido.');
  row.producto=sale.producto;row.total=Math.round((sale.equipment+shipping)*100)/100;
  row.comision_total=seller?sale.totalCommission:0;
  if(parent) {row.subgestor_id=seller.id;row.subgestor_nombre=seller.nombre;row.parent_gestor_id=parent.id;row.parent_gestor_nombre=parent.nombre;row.comision_subgestor=sale.subCommission;row.estado='Pendiente Aprobacion';delete row.gestor;delete row.origen;}
  else {row.gestor=seller?.nombre||'Venta Directa';delete row.comision_parent;delete row.comision_subgestor;row.estado='Pendiente';row.pago_gestor='Pendiente';}
  // RPC-only context, never a browser-supplied field or a financial column.
  // The insertion wrapper consumes it before calling the unchanged row writer.
  if(checkoutPrices&&seller?.id&&!parent)row._binding_seller_id=seller.id;
  // A commission owner can come from an organic returning customer's binding.
  // The entry-link reference distinguishes referral rewards from optional direct sales. The
  // quote signs this reference; neither raw origen nor reward flags authorize it.
  const referral=input._referral_reference;
  const viaLink=!actor?.id&&seller?.id&&typeof referral==='string'&&
    (referral===seller.id||referral===seller.nombre);
  if(checkoutPrices) row._points_capture={beneficiary_id:seller?.id||null,
    ...(viaLink&&input._campaign==='posventa'?{campaign:'posventa'}:{}),
    sales_channel:actor?.id?'manual':viaLink?'referral_link':'direct',
    lines:lines.map(line=>({producto_id:line.producto_id,cantidad:Number(line.cantidad)}))};
  if(checkoutPrices) row._checkout_prices=lines.map(line=>{
    const product=products.find(p=>p.id===line.producto_id),custom=(prices||[]).find(p=>p.producto_id===line.producto_id);
    const base=Math.round(Number(product.precio)*100),value=Math.round(Number(custom?.nuevo_precio)*100);
    return {id:product.id,price:(product.precio_flexible==='SI'&&Number.isFinite(value)&&value>=base?value:base)/100,garantia:product.garantia};
  });
  return row;
}
async function prepareWrite(db,body,actor) {
  const kind=actorKind(actor);
  const values=Array.isArray(body.values)?body.values:[body.values];
  if(!values.length||values.length>100||values.some(v=>!v||typeof v!=='object'||Array.isArray(v))) fail('Datos no válidos.');
  const result=[];
  for(const input of values) {
    scopeFor(body.table,actor,body.op,input);
    let row={...input};
    if(['pedidos','pedidos_subgestores'].includes(body.table)&&['subtotal_productos','descuento_productos','cupon_codigo'].some(key=>Object.hasOwn(row,key)))
      fail('El descuento se registra únicamente al confirmar el cupón.',403);
    if(body.table==='tarifas_mensajeria'&&String(actor?.rol).toLowerCase()==='logistica'&&
       Object.keys(row).some(key=>/^(precio|minutos)_expres_/.test(key)))
      fail('Solo un administrador puede configurar la mensajería exprés.',403);
    if(['pedidos','pedidos_subgestores'].includes(body.table)&&
       ['servicio_mensajeria','plazo_mensajeria_minutos'].some(key=>Object.hasOwn(row,key)))
      fail('Usa la confirmación del pedido para elegir mensajería.');
    // Only canonicalSale's authorized, pending queue lookup may retain a new key.
    const approval=body.table==='pedidos'&&Boolean(row.subgestor_nombre);
    if(['pedidos','pedidos_subgestores'].includes(body.table)&&body.op==='insert'&&/^pthn[12]\./.test(String(row.submission_token||''))&&!approval) fail('Usa la confirmación de pedidos nuevos para esta clave.');
    if(['pedidos','pedidos_subgestores'].includes(body.table)&&body.op==='insert') row=await canonicalSale(db,body.table,row,actor);
    if(body.table==='gestores'&&body.op==='insert'&&kind!=='admin') {
      if(!row.nombre||!row.telefono||String(row.password||'').length<6) fail('Completa nombre, teléfono y una contraseña de al menos 6 caracteres.');
      row={nombre:row.nombre,email:row.email||null,telefono:row.telefono,password:row.password,parent_id:row.parent_id||null,rol:'gestor',estado:row.parent_id?'pendiente_subgestor':'pendiente'};
      if(input.questionnaire!==undefined&&!row.parent_id){
        row.questionnaire=globalThis.PTHQuestionnaire.validate(input.questionnaire);
        if(!/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(input.application_token||''))fail('Clave de solicitud no válida.',400);
        row.application_token=input.application_token;
      }
      if(row.parent_id) {await parentFor(db,{parent_id:row.parent_id});if(validChannel(input.team_source))row.team_source=input.team_source;}
    }
    if(body.table==='precios_personalizados'&&kind==='gestor') {
      row.gestor=actor.nombre;
      if(row.id&&['insert','upsert'].includes(body.op)) {
        const {data}=await db.from('precios_personalizados').select('gestor').eq('id',row.id).maybeSingle();
        if(data&&data.gestor!==actor.nombre) fail('No puedes modificar precios de otro gestor.');
      }
    }
    result.push(row);
  }
  return Array.isArray(body.values)?result:result[0];
}
async function dataQuery(db,body,actor,houseNumberRequiredFrom) {
  validateQuery(body,actor);
  const {table,op='select'}=body;
  const inputs=Array.isArray(body.values)?body.values:[body.values];
  if(table==='pedidos'&&op!=='select'&&inputs.some(row=>row?.estado==='Cancelado'))
    fail('Abre Cancelar pedido y elige el motivo para continuar.',409);
  if((table==='pedidos_subgestores'&&['update','delete','upsert'].includes(op)) ||
     (table==='pedidos'&&['insert','upsert'].includes(op)&&inputs.some(row=>row?.subgestor_nombre))) {
    fail('Actualiza la página y usa la revisión de pedidos para guardar, aprobar o rechazar.',409);
  }
  if(['pedidos','pedidos_subgestores'].includes(table)&&['insert','upsert'].includes(op)&&Date.now()>=houseNumberRequiredFrom){
    if(op==='upsert')fail('Usa el formulario de confirmación para registrar un pedido nuevo.',409);
    if(inputs.some(row=>!row||!isPickupAddress(row)&&!deliveryHouseNumber(row.direccion)))fail(houseNumberMessage+' Si no ves el campo, actualiza la página.',400,'HOUSE_NUMBER_REQUIRED');
  }
  if(table==='precios_personalizados'&&op!=='select'&&!actor)fail('Tu sesión venció. Vuelve a entrar para guardar los cambios.',401);
  // Old bulk clients must not overwrite existing prices/commissions, including
  // explicit zeroes. The new action inserts only missing pairs atomically.
  if(table==='precios_personalizados'&&(op==='upsert'||op==='insert'&&inputs.length>1))fail('Actualiza la página para usar la asignación de comisiones protegida.',409,'COMMISSION_CLIENT_OUTDATED');
  if(table==='inventario_eventos'&&!actor)return {data:body.single?null:[],error:null,count:body.count==='exact'?0:null};
  const values=op!=='select'&&op!=='delete'?await prepareWrite(db,body,actor):undefined;
  const application=table==='gestores'&&op==='insert'?(Array.isArray(values)&&values.length===1?values[0]:!Array.isArray(values)?values:null):null;
  const applicationPhone=application?registrationPhoneKey(application.telefono):null;
  if(application&&(!applicationPhone||applicationPhone.length<8||applicationPhone.length>15))fail('Escribe un número de teléfono válido para la cuenta.',400,'COMMERCIAL_PHONE_INVALID');
  if(application?.application_token){
    const existing=await db.from('gestores').select('id,application_token').eq('telefono_canonico',applicationPhone).limit(2);
    if(existing.error)return {data:null,error:{message:'No se pudo verificar la solicitud. Intenta de nuevo.'},count:null};
    if(existing.data?.length){
      if(existing.data.length===1&&existing.data[0].application_token===application.application_token)return {data:[],error:null,count:null};
      return {data:null,error:{code:'COMMERCIAL_PHONE_EXISTS',message:'Este teléfono ya tiene una cuenta. Usa ENTRAR o contacta con administración.'},count:null};
    }
  }
  const scope=scopeFor(table,actor,op,Array.isArray(values)?values[0]:values);
  if(table==='inventario_eventos'&&actorKind(actor)==='subgestor')scope.push(['in','tipo',['nuevo','reposicion','agotado','precio']]);
  let query=db.from(table);
  const panelFields='id,nombre,telefono,estado,parent_id,created_at,team_source';
  const limited=table==='gestores'&&body.columns===panelFields&&body.filters?.some(f=>f.method==='eq'&&f.column==='parent_id'&&actor?.id&&f.value===actor.id);
  if(op==='select') query=query.select(limited?panelFields:'*',{count:body.count==='exact'?'exact':undefined,head:body.head===true});
  else {
    query=op==='delete'?query.delete():query[op](values,op==='upsert'?{onConflict:body.onConflict||undefined}:undefined);
    if(body.returning) query=query.select('*');
  }
  query=applyQuery(query,body,scope);
  const {data,error,count}=await query;
  if(error&&['23505','PVP01'].includes(error.code)&&application?.application_token){
    const existing=await db.from('gestores').select('id').eq('application_token',application.application_token).eq('telefono_canonico',applicationPhone).maybeSingle();
    if(!existing.error&&existing.data)return {data:[],error:null,count:null};
  }
  if(error&&table==='gestores'&&(error.code==='PVP01'||error.code==='23505'&&String(error.message||'').includes('gestores_telefono_nuevo_unico')))
    return {data:null,error:{code:'COMMERCIAL_PHONE_EXISTS',message:'Este teléfono ya tiene una cuenta. Usa ENTRAR o contacta con administración.'},count:null};
  if(error&&table==='gestores'&&error.code==='PVP02')return {data:null,error:{code:'COMMERCIAL_PHONE_INVALID',message:'Escribe un número de teléfono válido para la cuenta.'},count:null};
  if(error) return {data:null,error:{message:error.message,code:error.code},count:null};
  let assigned=new Map();
  if(table==='productos'&&actorKind(actor)==='subgestor'&&data?.length) {
    // Bound UUID IN filters so large catalogues stay within gateway URL limits.
    const productIds=[...new Set(data.map(p=>p.id))];
    for(let offset=0;offset<productIds.length;offset+=100) {
      const {data:prices,error:priceError}=await db.from('precios_personalizados')
        .select('producto_id,nuevo_precio,comision_subgestor,visible_subgestor')
        .eq('gestor',actor.parent_nombre)
        .in('producto_id',productIds.slice(offset,offset+100));
      if(priceError)fail('No se pudo consultar tu comisión asignada.',503);
      for(const price of prices||[])assigned.set(price.producto_id,price);
    }
  }
  let rows=(data||[]).filter(row=>!(table==='productos'&&actorKind(actor)==='subgestor'&&assigned.get(row.id)?.visible_subgestor===false)).map(row=>projectRow(table,row,actor,assigned)).filter(Boolean).map(row=>pick(row,body.columns));
  if(body.single) {
    if(rows.length>1||(!rows.length&&body.single==='single')) return {data:null,error:{code:'PGRST116',message:'La consulta no devolvió un único registro.'},count};
    return {data:rows[0]||null,error:null,count};
  }
  return {data:data===null?null:rows,error:null,count};
}
async function rpcQuery(db,body,actor) {
  const name=body.name;
  if(!MY_RPCS.has(name)&&!ADMIN_RPCS.has(name)) fail('Función no permitida.');
  if(!actor) fail('Inicia sesión.',401);
  if(ADMIN_RPCS.has(name)&&actorKind(actor)!=='admin') fail('No tienes permiso para consultar la Bóveda.');
  if(name.startsWith('owner_statistics_')&&!OWNER_IDS.has(actor.id)) fail('Estadísticas reservadas al dueño.');
  const params={...(body.params||{}),p_password:actor.password};
  if(MY_RPCS.has(name)) params.p_gestor_id=actor.id;
  else params.p_admin_id=actor.id;
  const query=applyQuery(db.rpc(name,params),body);
  const {data,error,count}=await query;
  return {data,error:error?{message:error.message,code:error.code}:null,count};
}
export function createHandler({db,pushEnv={},pushPilot,checkoutSecret,ciRequiredFrom,houseNumberRequiredFrom=Infinity,pointsEnabled=false,pointsCashEnabled=false,couponsEnabled=false}) {
  const checkout=createCheckoutService({db,canonicalSale,signingSecret:checkoutSecret,ciRequiredFrom,houseNumberRequiredFrom,pointsEnabled,couponsEnabled});
  return async request=>{
    const origin=request.headers.get('Origin');
    const headers={'Content-Type':'application/json','Cache-Control':'no-store','Access-Control-Allow-Headers':'authorization, apikey, content-type','Access-Control-Allow-Methods':'POST, OPTIONS','Vary':'Origin'};
    if(origin&&ORIGINS.has(origin)) headers['Access-Control-Allow-Origin']=origin;
    if(origin&&!ORIGINS.has(origin)) return new Response(JSON.stringify({error:{message:'Origen no permitido.'}}),{status:403,headers});
    if(request.method==='OPTIONS') return new Response(null,{status:204,headers});
    if(request.method!=='POST') return new Response(JSON.stringify({error:{message:'Método no permitido.'}}),{status:405,headers});
    let operation='other';
    try {
      if(Number(request.headers.get('content-length'))>150000) fail('Solicitud demasiado grande.',413);
      const text=await request.text();if(text.length>150000) fail('Solicitud demasiado grande.',413);
      const body=JSON.parse(text);
      // Fixed labels only. Never log payloads, account details or raw errors.
      if(['login','session','ranking','save_seller_price','assign_half_commissions'].includes(body.action)) operation=body.action;
      if(body.action==='checkout'&&['quote','submit','receipt'].includes(body.operation))operation='checkout.'+body.operation;
      if(body.action==='query'&&['productos','pedidos','precios_personalizados','gestores'].includes(body.table))operation='query.'+body.table;
      // A signed new-attempt receipt remains readable after session expiry.
      // It exposes only its references, never legacy orders or customer fields.
      if(body.action==='checkout'&&body.operation==='receipt') return new Response(JSON.stringify(await checkout(body,null)),{headers});
      if(body.action==='login') return new Response(JSON.stringify({data:await login(db,body,request),error:null}),{headers});
      if(body.action==='login_messenger') return new Response(JSON.stringify({data:await loginMessenger(db,body),error:null}),{headers});
      if(body.action==='reward_visit'){
        if(pointsEnabled)await rewardVisit(db,body,request,checkoutSecret,hash);
        return new Response(JSON.stringify({data:null,error:null}),{headers});
      }
      const bearer=request.headers.get('Authorization')?.replace(/^Bearer\s+/i,'')||'';
      const actor=await resolveActor(db,bearer);
      let result;
      if(body.action==='session') {if(!actor) fail('Inicia sesión.',401);result={data:{profile:{...cleanProfile(actor),teamVersion:2},expiresAt:sessionExpiries.get(actor)},error:null};}
      else if(body.action==='team') result=await team(db,body,actor,hash,request);
      else if(body.action==='phone_model'){
        if(!actor || actor.parent_id || String(actor.rol).toLowerCase()!=='gestor') fail('Solo para comerciales.',403);
        const model=typeof body.model==='string'?body.model.trim().replace(/\s+/g,' '):'';
        if(!/^[\p{L}\d .()+_/-]{2,64}$/u.test(model) || !/\p{L}/u.test(model) || /\d{10}/.test(model)
          || !['auto','manual'].includes(body.source)) fail('Revisa el modelo.',400);
        const {error}=await db.from('gestor_phone_models').upsert(
          {gestor_id:actor.id,model,source:body.source},{onConflict:'gestor_id,model',ignoreDuplicates:true});
        if(error) fail('No se pudo guardar el modelo.',503);
        result={data:true,error:null};
      }
      else if(body.action==='logout') {if(bearer) await db.from('pth_secure_sessions').delete().eq('token_hash',await hash(bearer));result={data:null,error:null};}
      else if(body.action==='service_pilot'){
        const ip=request.headers.get('cf-connecting-ip')||request.headers.get('x-real-ip')||request.headers.get('x-forwarded-for')?.split(',')[0]?.trim();
        result=await servicePilot(db,body,actor,body.operation==='direct'&&ip?await hash('service:'+new Date().toISOString().slice(0,10)+':'+ip):null);
      }
      else if(body.action==='announcement') result=await announcement(db,body,actor);
      else if(body.action==='seller_profile') result=await sellerProfile(db,body,actor,bearer?await hash(bearer):null,hash);
      else if(body.action==='public_name') result=await publicName(db,body,actor);
      else if(body.action==='ranking') result=await ranking(db,body,actor);
      else if(body.action==='points_wallet'&&body.operation==='rewards') result=await rewards(db,body,actor,pointsCashEnabled);
      else if(body.action==='points_wallet') result=await pointsWallet(db,body,actor,pointsCashEnabled);
      else if(body.action==='points_cash') {
        if(!actor)fail('Inicia sesión para consultar tus cobros por puntos.',401);
        if(pointsCashEnabled!==true)fail('Los cobros por puntos no están disponibles.',503,'POINTS_CASH_UNAVAILABLE');
        result=await pointsCash(db,body,actor);
      }
      else if(body.action==='coupons') result=await coupons(db,body,actor,couponsEnabled);
      else if(body.action==='customer_binding') result=await customerBindings(db,body,actor);
      else if(body.action==='subgestor_review') result=await reviewSubgestor(db,body,actor);
      else if(body.action==='save_seller_price') result=await saveSellerPrice(db,body,actor);
      else if(body.action==='assign_half_commissions') result=await assignHalfCommissions(db,body,actor);
      else if(body.action==='feedback') result=await feedback(db,body,actor);
      else if(body.action==='push') result=await pushSettings(db,body,actor,await hash(bearer),pushEnv,pushPilot);
      else if(body.action==='checkout') result=await checkout(body,actor,{ip:request.headers.get('cf-connecting-ip')||request.headers.get('x-real-ip')||request.headers.get('x-forwarded-for')?.split(',')[0]?.trim()||'unknown'});
      else if(body.action==='query') result=await dataQuery(db,body,actor,houseNumberRequiredFrom);
      else if(body.action==='rpc') result=await rpcQuery(db,body,actor);
      else fail('Operación no permitida.');
      return new Response(JSON.stringify({...result,...(actor?{sessionExpiresAt:sessionExpiries.get(actor)}:{})}),{headers});
    } catch(error) {
      if(error.status===503)console.warn('secure-data temporarily unavailable: '+operation);
      return new Response(JSON.stringify({data:null,error:{message:error.status?error.message:'No se pudo completar la consulta segura.',code:error.publicCode||(error.status===401?'SESSION_INVALID':'ACCESS_DENIED')}}),{status:error.status||403,headers});
    }
  };
}
