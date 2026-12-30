/* Compatibility boundary: protected tables never fall back to public REST. */
(function(root){
 'use strict';
 // A remembered session can start before the SDK. The deferred tag then
 // attaches the same verified gateway without resetting its pending requests.
 function attachSDK(install){
  if(!root.supabase?.createClient||root.supabase.createClient.__pthGateway)return;
  const create=root.supabase.createClient.bind(root.supabase);
  const wrapped=(...args)=>install(create(...args));
  wrapped.__pthGateway=true;
  root.supabase.createClient=wrapped;
 }
 if(root.PTHSecureData?.install){attachSDK(root.PTHSecureData.install);return;}
 const tables=new Set(['productos','gestores','pedidos','pedidos_subgestores','precios_personalizados','inventario_eventos','caja_gestores','solicitudes_cobro','solicitudes_cobro_detalle','solicitudes_cobro_adelantos','configuracion_equipo','mensajeros','tarifas_mensajeria']);
 const rpcs=new Set(['mis_solicitudes_cobro','mis_pedidos_solicitudes_cobro','solicitar_cobro_comision','solicitar_cobro_comision_pedidos','es_admin_boveda','listar_deuda_sistema','resumen_deuda_sistema','listar_pedidos_boveda','liquidar_deuda_sistema','liquidar_nomina_gestor','listar_solicitudes_cobro_beatriz','registrar_adelanto_solicitud_cobro','gestionar_solicitud_cobro_beatriz','archivar_solicitudes_pagadas_beatriz','listar_adelantos_solicitudes_nomina','listar_historial_pagos_gestores','listar_historial_solicitudes_cobro_beatriz','aplicar_inactividad_gestores','owner_statistics_orders','owner_statistics_orders_v2','owner_statistics_products','owner_statistics_traffic','owner_statistics_views']);
 const url='https://ljqwaovevfatkiigirhf.supabase.co/functions/v1/secure-data';
 const key='sb_publishable_DAuFcu0JjUo15yLDAev3MQ_9x5GIVXt';
 // Only the loopback pilot uses a per-tab session and a disposable local store.
 const localPilot=root.location?.hostname==='127.0.0.1'&&root.location.pathname==='/servicios.html';
 const storage=localPilot?root.sessionStorage:root.localStorage;let restoration=null;let profile=null;let expiredCheckoutOwner=null;let verifiedToken=null;
 const offlineContextKey='pth_offline_context_v1';
 const messenger=/\/mensajeros\.html$/.test(root.location?.pathname||'');
 const tokenKey=messenger?'pth_secure_messenger_token':'pth_secure_token';
 const expiryKey=tokenKey+'_expires_at';let expiryTimer=null;
 const expiredNoticeKey=tokenKey+'_expired';
 function rememberExpiry(expired){try{if(expired)storage.setItem(expiredNoticeKey,'1');else storage.removeItem(expiredNoticeKey);}catch(_){}}
 function sessionExpired(){try{return storage.getItem(expiredNoticeKey)==='1';}catch(_){return false;}}
 const purgePrefix='pth_pending_private_purge_v1:';
 const volatilePurges=new Set(),volatileIsolations=new Set();
 const validPurgeOwner=owner=>typeof owner==='string'&&owner.length>0&&owner.length<=100;
 function markPrivatePurge(owner,preserveOrders=false){
  if(messenger||!validPurgeOwner(owner))return false;
  volatilePurges.add(owner);if(preserveOrders)volatileIsolations.add(owner);
  try{storage.setItem(purgePrefix+encodeURIComponent(owner),preserveOrders?'2':'1');return true;}
  catch(_){
   // Free existing account caches before retrying a small IDs-only marker.
   // Credential invalidation must still proceed if device storage refuses it.
   try{clearCaches();storage.setItem(purgePrefix+encodeURIComponent(owner),preserveOrders?'2':'1');return true;}catch(_){return false;}
  }
 }
 function pendingPrivatePurgeOwners(){
  const owners=new Set(volatilePurges);
  try{for(let i=0;i<storage.length;i++){const key=storage.key(i);if(!key?.startsWith(purgePrefix)||!['1','2'].includes(storage.getItem(key)))continue;try{const owner=decodeURIComponent(key.slice(purgePrefix.length));if(validPurgeOwner(owner))owners.add(owner);}catch(_){}}}catch(_){}
  return [...owners];
 }
 function hasPendingPrivatePurge(owner){
  if(!validPurgeOwner(owner))return false;
  if(volatilePurges.has(owner))return true;
  try{return ['1','2'].includes(storage.getItem(purgePrefix+encodeURIComponent(owner)));}catch(_){return true;}
 }
 function completePrivatePurge(owner){
  if(!validPurgeOwner(owner))return false;
  try{storage.removeItem(purgePrefix+encodeURIComponent(owner));volatilePurges.delete(owner);volatileIsolations.delete(owner);return true;}catch(_){return false;}
 }
 function privatePurgePersistenceFailed(){
  for(const owner of volatilePurges){try{if(!['1','2'].includes(storage.getItem(purgePrefix+encodeURIComponent(owner))))return true;}catch(_){return true;}}
  return false;
 }
 function expiresAt(){const value=Number(storage.getItem(expiryKey));return Number.isFinite(value)&&value>0?value:null;}
 function armExpiry(){if(expiryTimer!==null&&root.clearTimeout)root.clearTimeout(expiryTimer);const expires=expiresAt();if(!expires||!root.setTimeout)return;expiryTimer=root.setTimeout(()=>{if(expiresAt()===expires){if(expires<=Date.now())clearSession('expired');else armExpiry();}},Math.min(2147483647,Math.max(0,expires-Date.now())));}
 function checkExpiry(){const expires=expiresAt();if(expires&&expires<=Date.now()){clearSession('expired');return false;}return true;}
 // Display-only offline identity. Protected operations still call restore()
 // and the live gateway; this never creates a successful restoration promise.
 function offlineProfile(){
  if(!messenger){
   let context;try{context=JSON.parse(storage.getItem(offlineContextKey)||'null');}catch(_){}
   const saved=context?.profile,stamp=Date.now();
   let session;try{session=JSON.parse(storage.getItem('pth_session')||'null')?.data;}catch(_){}
   if(context&&(!Number.isFinite(context.savedAt)||!Number.isFinite(context.expiresAt)||stamp<context.savedAt||stamp>=context.expiresAt||context.expiresAt>context.savedAt+7*86400000)){storage.removeItem(offlineContextKey);context=null;}
   if(context&&saved?.id&&saved.nombre&&saved.estado==='activo'&&saved.password==='__session__'&&!hasPendingPrivatePurge(saved.id)&&(!session||identity(session)===identity(saved)))return {...saved};
  }
  if(!checkExpiry()||!expiresAt()||expiresAt()>Date.now()+30*86400000)return null;
  const token=storage.getItem(tokenKey);if(!/^[a-f0-9]{64}$/.test(token||''))return null;
  let saved;try{saved=JSON.parse(storage.getItem('pth_session')||'null')?.data;}catch(_){return null;}
  if(!saved?.id||hasPendingPrivatePurge(saved.id)||!saved.nombre||saved.password!=='__session__'||saved.estado!=='activo'||saved.activo===false)return null;
  return Object.fromEntries(['id','nombre','nombre_publico','telefono','rol','estado','activo','parent_id','parent_nombre','parent_telefono'].filter(field=>Object.hasOwn(saved,field)).map(field=>[field,saved[field]]).concat([['password','__session__']]));
 }
 function adoptOfflineProfile(){const saved=offlineProfile();if(!saved)return null;profile=saved;return {...saved};}
 function clearCaches(){
  for(let i=storage.length-1;i>=0;i--){const name=storage.key(i);if(/^(pth_catalogo_|pth_catalog_data|pth_ultimo_cambio_productos|pth_studio_.*(?:catalog|product|cache|custom_prices)|pth_stats)/.test(name))storage.removeItem(name);}
 }
 function notifySession(reason){phoneOwner=null;if(root.dispatchEvent&&root.Event){const event=new root.Event('pth:session-changed');event.reason=reason;root.dispatchEvent(event);}}
 function clearSession(reason='logout'){let previous;try{previous=JSON.parse(storage.getItem('pth_session')||'null');}catch(_){}let device;try{device=JSON.parse(storage.getItem(offlineContextKey)||'null');}catch(_){}const departingOwner=profile?.id||previous?.data?.id||device?.profile?.id||null;if(reason!=='expired'||!device||Date.now()>=device.expiresAt){markPrivatePurge(departingOwner,reason==='expired'||device?.profile?.id===departingOwner&&Date.now()<device.expiresAt);if(!messenger)storage.removeItem(offlineContextKey);}expiredCheckoutOwner=reason==='expired'?departingOwner:null;rememberExpiry(reason==='expired');root.navigator?.serviceWorker?.controller?.postMessage({type:'PTH_PUSH_LOGOUT'});storage.removeItem(tokenKey);storage.removeItem(expiryKey);if(expiryTimer!==null&&root.clearTimeout)root.clearTimeout(expiryTimer);expiryTimer=null;storage.removeItem(messenger?'pth_messenger_session':'pth_session');profile=null;verifiedToken=null;restoration=null;clearCaches();notifySession(reason);}
 const identity=data=>JSON.stringify([data?.id,data?.rol,data?.parent_id,data?.parent_nombre]);
 let phoneOwner;
 function checkPhone(){
  const owner=profile?.id;
  if(!owner || phoneOwner===owner || profile.parent_id || String(profile.rol).toLowerCase()!=='gestor'
    || !/iPhone|Android.+Mobile|Windows Phone/i.test(root.navigator?.userAgent||''))return;
  if(root.document?.readyState==='loading'){
   root.document.addEventListener('DOMContentLoaded',checkPhone,{once:true});
   return;
  }
  if(!root.document?.getElementById('gestor-home'))return;
  phoneOwner=owner;
  const current=()=>profile?.id===owner && phoneOwner===owner && verifiedToken===storage.getItem(tokenKey);
  const key='pth-phone-v1:'+owner;
  try{if(storage.getItem(key)==='saved'||Number(storage.getItem(key))>Date.now())return;}catch{}
  import('./phone-model.mjs?v=1').then(({registerPhone})=>registerPhone(current,async(model,source)=>{
    if(!current())return false;
    const response=await send({action:'phone_model',model,source},verifiedToken);
    return response?.data===true;
  },value=>{try{storage.setItem(key,value);}catch{}})).catch(()=>{});
 }
 function saveSession(data){let previous=null;try{previous=JSON.parse(storage.getItem(messenger?'pth_messenger_session':'pth_session')||'null');}catch(_){}const sameToken=verifiedToken&&verifiedToken===(data.token||storage.getItem(tokenKey)),knownExpiry=sameToken?expiresAt():null;const local=offlineProfile();profile=data.profile;if(data.token)storage.setItem(tokenKey,data.token);verifiedToken=storage.getItem(tokenKey);if(!messenger&&local&&identity(local)!==identity(profile))storage.removeItem(offlineContextKey);const expiry=Date.parse(data.expiresAt);if(Number.isFinite(expiry))storage.setItem(expiryKey,String(Math.max(expiry,knownExpiry||0)));else storage.removeItem(expiryKey);armExpiry();storage.setItem(messenger?'pth_messenger_session':'pth_session',JSON.stringify(messenger?profile:{name:profile.nombre,isAdmin:!profile.parent_id&&['admin','administrador','superadmin','logistica'].includes(String(profile.rol).toLowerCase()),data:profile}));rememberExpiry(false);if(identity(previous?.data||previous)!==identity(profile)){clearCaches();notifySession();}checkPhone();}
 async function send(body,token=storage.getItem(tokenKey)){
  // Explicit read-only allowlist: never replay login, checkout submission,
  // RPCs, approvals, payments or generic writes after an uncertain outcome.
  const retryable=body.action==='session'||body.action==='query'&&body.op==='select'||body.action==='checkout'&&body.operation==='receipt';
  const endpoint=localPilot&&body.action==='service_pilot'?'/api/service-pilot':url;
  const payload=JSON.stringify(body);
  for(let attempt=0;attempt<2;attempt++){
   let response,result;
   try{
    const salesRead=body.action==='session'||body.action==='query'&&body.op==='select'&&['productos','precios_personalizados'].includes(body.table);
    response=await root.fetch(endpoint,{method:'POST',priority:salesRead?'high':'auto',headers:{apikey:key,'Content-Type':'application/json',...(token?{Authorization:`Bearer ${token}`}:{})},body:payload,keepalive:body.action==='logout',signal:AbortSignal.timeout(30000)});
   }catch(error){return{data:null,error:{message:error?.name==='TimeoutError'||error?.name==='AbortError'?'El servidor tardó demasiado en responder. Intenta de nuevo.':'No se pudo conectar con el servidor. Comprueba tu conexión e intenta de nuevo; no se usará una conexión sin protección.',code:error?.name==='TimeoutError'||error?.name==='AbortError'?'REQUEST_TIMEOUT':'NETWORK_ERROR'}};}
   try{result=await response.json();}catch(error){
    if(![502,503,504].includes(response.status)&&(error?.name==='TimeoutError'||error?.name==='AbortError'))return{data:null,error:{message:'El servidor tardó demasiado en responder. Intenta de nuevo.',code:'REQUEST_TIMEOUT'}};
    result=null;
   }
   if(token&&body.action!=='logout'&&token!==storage.getItem(tokenKey))return{data:null,error:{message:'La sesión cambió. Vuelve a intentar.',code:'SESSION_CHANGED'}};
   if([502,503,504].includes(response.status)){
    if(retryable&&attempt===0){
     await new Promise(resolve=>root.setTimeout?root.setTimeout(resolve,500):resolve());
     if(token&&token!==storage.getItem(tokenKey))return{data:null,error:{message:'La sesión cambió. Vuelve a intentar.',code:'SESSION_CHANGED'}};
     continue;
    }
    const message=typeof result?.error?.message==='string'?result.error.message:'El servidor está temporalmente no disponible. Intenta de nuevo en unos momentos.';
    return{data:null,error:{message,code:'SERVICE_UNAVAILABLE',status:response.status}};
   }
   if(!result||typeof result!=='object'||Array.isArray(result)||!Object.hasOwn(result,'data')&&!result.error)return{data:null,error:{message:'El servidor devolvió una respuesta no válida. Intenta de nuevo.',code:'INVALID_RESPONSE',status:response.status}};
   const renewed=Date.parse(result.sessionExpiresAt);
   if(response.status===200&&token&&token===storage.getItem(tokenKey)&&Number.isFinite(renewed)&&renewed>Date.now()&&renewed<=Date.now()+30*86400000&&renewed>(expiresAt()||0)){
    storage.setItem(expiryKey,String(renewed));armExpiry();
   }
   if(result.error)result.error.status=response.status;
   if(response.status===401&&body.action!=='login'&&token===storage.getItem(tokenKey))clearSession('expired');
   return result;
  }
 }
 async function login(username,password){const result=await send({action:'login',username,password},null);if(result.error)throw Error(result.error.message);saveSession(result.data);restoration=Promise.resolve(profile);return profile;}
 function restore(){
  // Another tab can switch accounts between the first catalogue and checkout.
  // Never reuse the verified profile with another account's token.
  if(verifiedToken && verifiedToken!==storage.getItem(tokenKey)){
   restoration=null;profile=null;verifiedToken=null;
  }
  checkExpiry();
  if(restoration)return restoration;
  const attempt=(async()=>{
   const token=storage.getItem(tokenKey);
   let previous=null;try{previous=JSON.parse(storage.getItem(messenger?'pth_messenger_session':'pth_session')||'null');}catch(_){clearSession();}
   if(!token){
    if(messenger&&previous?.pin)return loginMessenger(previous.pin);
    if(previous?.data?.id&&previous.data.password&&previous.data.password!=='__session__')return login(previous.data.id,previous.data.password);
    if(previous)clearSession();return null;
   }
   const result=await send({action:'session'},token);
   if(result.error)throw Object.assign(Error(result.error.message),result.error);
   if(token!==storage.getItem(tokenKey))throw Object.assign(Error('La sesión cambió. Vuelve a intentar.'),{code:'SESSION_CHANGED'});
   saveSession(result.data);return profile;
  })();
  restoration=attempt;
  // Keep successful restoration shared; failed attempts must be retryable.
  // Do not invalidate a newer login/restoration when an old attempt settles.
  attempt.catch(()=>{if(restoration===attempt)restoration=null;});
  return attempt;
 }
 class Query{
  constructor(body){this.body={filters:[],orders:[],...body};this.promise=null;}
  select(columns='*',options={}){this.body.columns=columns;this.body.count=options.count;this.body.head=options.head;if(this.body.op!=='select')this.body.returning=true;return this;}
  insert(values){this.body.op='insert';this.body.values=values;return this;}
  update(values){this.body.op='update';this.body.values=values;return this;}
  upsert(values,options={}){this.body.op='upsert';this.body.values=values;this.body.onConflict=options.onConflict;return this;}
  delete(){this.body.op='delete';return this;}
  order(column,options={}){this.body.orders.push({column,...options});return this;}
  limit(limit){this.body.limit=limit;return this;}
  range(from,to){this.body.range=[from,to];return this;}
  single(){this.body.single='single';return this;}
  maybeSingle(){this.body.single='maybeSingle';return this;}
  forSession(token){this.expectedToken=token;this.requireStableSession=true;return this;}
  not(column,operator,value){this.body.filters.push({method:'not',column,operator,value});return this;}
  or(value){this.body.filters.push({method:'or',value});return this;}
  filter(column,operator,value){if(!['eq','neq','gt','gte','lt','lte','like','ilike','is','in'].includes(operator))throw Error('Filtro no permitido');return this[operator](column,value);}
  then(resolve,reject){if(!this.promise)this.promise=restore().then(()=>{if(this.requireStableSession&&this.expectedToken!==storage.getItem(tokenKey))return {data:null,error:{message:'La sesión cambió. Vuelve a intentar.',code:'SESSION_CHANGED'}};return this.requireStableSession?send(this.body,this.expectedToken):send(this.body);}).catch(error=>({data:null,error:{message:error.message,code:error.code||'SESSION_UNAVAILABLE',status:error.status}}));return this.promise.then(resolve,reject);}
  catch(reject){return this.then(undefined,reject);}
 }
 for(const method of ['eq','neq','gt','gte','lt','lte','like','ilike','is','in'])Query.prototype[method]=function(column,value){this.body.filters.push({method,column,value});return this;};
 async function refresh(){const token=storage.getItem(tokenKey);if(!token||!checkExpiry())return null;const result=await send({action:'session'},token);if(result.error)throw Object.assign(Error(result.error.message),result.error);if(token!==storage.getItem(tokenKey))throw Object.assign(Error('La sesión cambió.'),{code:'SESSION_CHANGED'});saveSession(result.data);restoration=Promise.resolve(profile);return profile;}
 async function publicName(value){const token=storage.getItem(tokenKey);await restore();if(!token||token!==storage.getItem(tokenKey))return{data:null,error:{message:'La sesión cambió.'}};const result=await send({action:'public_name',nombre_publico:value},token);if(token!==storage.getItem(tokenKey))return{data:null,error:{message:'La sesión cambió.'}};if(!result.error){const expiry=expiresAt();saveSession({profile:{...profile,nombre_publico:result.data.nombre_publico},expiresAt:expiry?new Date(expiry).toISOString():undefined});restoration=Promise.resolve(profile);}return result;}
 function install(client){if(client.__pthSecure)return client;const from=client.from.bind(client),rpc=client.rpc.bind(client);client.from=table=>tables.has(table)?new Query({action:'query',table,op:'select'}):from(table);client.rpc=(name,params={},options={})=>rpcs.has(name)?new Query({action:'rpc',name,params,...options}):rpc(name,params,options);client.__pthSecure=true;return client;}
 if(storage.getItem('pth_privacy_schema')!=='commission-v1'){clearCaches();try{storage.setItem('pth_privacy_schema','commission-v1');}catch(_){/* Optional metadata must not block a full device. */}}
 async function loginMessenger(pin){const result=await send({action:'login_messenger',pin},null);if(result.error)throw Error(result.error.message);saveSession(result.data);restoration=Promise.resolve(profile);return profile;}
 root.PTHSecureData={push:async body=>{const token=storage.getItem(tokenKey);await restore();if(!token||token!==storage.getItem(tokenKey))return {data:null,error:{message:'La sesión cambió.'}};return send({...body,action:'push'},token);},announcement:async body=>{const token=storage.getItem(tokenKey);await restore();if(!token||token!==storage.getItem(tokenKey))return {data:null,error:{message:'La sesión cambió.'}};return send({...body,action:'announcement'},token);},feedback:async body=>{await restore();return send({...body,action:'feedback'});},login,loginMessenger,restore,refresh,expiresAt,clearSession,clearCaches,install,token:()=>storage.getItem(tokenKey),cacheSuffix:()=>':'+(profile?.id||'public'),logout:()=>{const token=storage.getItem(tokenKey);clearSession();return send({action:'logout'},token);}};
 root.PTHSecureData.offlineProfile=offlineProfile;
 root.PTHSecureData.hasOfflineContext=owner=>{try{const c=JSON.parse(storage.getItem(offlineContextKey)||'null'),stamp=Date.now();return c?.profile?.id===owner&&Number.isFinite(c.savedAt)&&Number.isFinite(c.expiresAt)&&stamp>=c.savedAt&&stamp<c.expiresAt&&c.expiresAt<=c.savedAt+7*86400000;}catch(_){return false;}};
 root.PTHSecureData.rememberOfflineProfile=until=>{
  if(messenger||!profile?.id||!verifiedToken||verifiedToken!==storage.getItem(tokenKey)||!checkExpiry())throw Error('SESSION_CHANGED');
  const savedAt=Date.now();if(!Number.isFinite(until)||until<=savedAt||until>savedAt+7*86400000)throw Error('INVALID');
  const fields=['id','nombre','nombre_publico','rol','estado','activo','parent_id','parent_nombre'];
  storage.setItem(offlineContextKey,JSON.stringify({savedAt,expiresAt:until,profile:Object.fromEntries(fields.filter(f=>Object.hasOwn(profile,f)).map(f=>[f,profile[f]]).concat([['password','__session__']]))}));
  return offlineProfile();
 };
 root.PTHSecureData.publicName=publicName;
 root.PTHSecureData.publicSeller=id=>send({action:'seller_profile',operation:'public',id},null);
 root.PTHSecureData.publicInvitationClient={from(){
  const query=new Query({action:'query',table:'gestores',op:'select'});
  query.then=(ok,fail)=>send(query.body,null).then(ok,fail);
  return query;
 }};
 root.PTHSecureData.team=async body=>{
  if(['visit','redeem'].includes(body.operation))return send({...body,action:'team'},null);
  const token=storage.getItem(tokenKey);
  await restore();
  const changed=()=>!token||token!==storage.getItem(tokenKey);
  const result=!changed()&&await send({...body,action:'team'},token);
  return changed()?{error:{message:'La sesión cambió.'}}:result;
 };
 root.PTHSecureData.reviewSubgestor=async body=>{
  const token=storage.getItem(tokenKey);await restore();
  if(!token||token!==storage.getItem(tokenKey))return {data:null,error:{message:'La sesión cambió. Vuelve a abrir la lista.'}};
  const result=await send({...body,action:'subgestor_review'},token);
  if(token!==storage.getItem(tokenKey))return {data:null,error:{message:'La sesión cambió. Vuelve a abrir la lista.'}};
  return result;
 };
 root.PTHSecureData.ranking=async()=>{
  const token=storage.getItem(tokenKey);await restore();
  const changed=()=>!token||token!==storage.getItem(tokenKey);
  if(changed())return {data:null,error:{message:'La sesión cambió.',code:'SESSION_CHANGED'}};
  const result=await send({action:'ranking'},token);
  return changed()?{data:null,error:{message:'La sesión cambió.',code:'SESSION_CHANGED'}}:result;
 };
 root.PTHSecureData.adoptOfflineProfile=adoptOfflineProfile;
 root.PTHSecureData.accountId=()=>profile?.id||null;
 for(const [method,action] of [['pointsWallet','points_wallet'],['pointsCash','points_cash']])root.PTHSecureData[method]=async body=>{
  const token=storage.getItem(tokenKey);
  const changed=()=>!token||token!==storage.getItem(tokenKey);
  const sessionError=()=>({data:null,error:{message:'La sesión cambió. Vuelve a abrir la billetera.',code:'SESSION_CHANGED'}});
  // Another tab may replace storage before this call while restore() still
  // holds the previous account's promise. Bind the new profile, but never send
  // a stale form using the new account's credential.
  if(token&&verifiedToken&&verifiedToken!==token){try{await refresh();}catch(_){/* A fresh explicit action may retry verification. */}return sessionError();}
  try{await restore();}catch(error){return changed()?sessionError():{data:null,error:{message:error.message,code:error.code||'SESSION_UNAVAILABLE',status:error.status}};}
  if(changed()||verifiedToken!==token)return sessionError();
  const owner=identity(profile);
  const result=await send({...body,action},token);
  return changed()||identity(profile)!==owner?sessionError():result;
 };
 root.PTHSecureData.expiredCheckoutOwner=()=>expiredCheckoutOwner;
 // Separate operations keep their original token/owner throughout asynchronous
 // restoration. A stale administrative form is never sent as another account.
 for(const [method,action] of [['servicePilot','service_pilot'],['coupons','coupons'],['customerBinding','customer_binding'],['sellerProfile','seller_profile']])root.PTHSecureData[method]=async body=>{
  if(action==='service_pilot'&&['public_catalog','direct'].includes(body.operation))return send({...body,action},null);
  if(action==='coupons'&&body.operation==='settings')return send({action,operation:'settings'},null);
  const token=storage.getItem(tokenKey),owner=identity(profile);
  const changed=()=>!token||token!==storage.getItem(tokenKey)||owner!==identity(profile);
  if(changed()||verifiedToken!==token)return {data:null,error:{message:'La sesión cambió. Vuelve a abrir la operación.',code:'SESSION_CHANGED'}};
  try{await restore();}catch(error){return {data:null,error:{message:error.message,code:'SESSION_UNAVAILABLE'}};}
  if(changed())return {data:null,error:{message:'La sesión cambió.',code:'SESSION_CHANGED'}};
  const result=await send({...body,action},token);
  if(action==='seller_profile'&&body.operation==='save'&&!changed()&&!result.error){
   const expiry=expiresAt();
   saveSession({profile:{...profile,nombre_publico:result.data.nombre_publico},expiresAt:expiry?new Date(expiry).toISOString():undefined});
   restoration=Promise.resolve(profile);
  }
  return changed()?{data:null,error:{message:'La sesión cambió.',code:'SESSION_CHANGED'}}:result;
 };
 root.PTHSecureData.sessionExpired=sessionExpired;
 root.PTHSecureData.preserveOfflineOrders=owner=>{if(volatileIsolations.has(owner))return true;try{return storage.getItem(purgePrefix+encodeURIComponent(owner))==='2';}catch(_){return false;}};
 root.PTHSecureData.pendingPrivatePurgeOwners=pendingPrivatePurgeOwners;
 root.PTHSecureData.hasPendingPrivatePurge=hasPendingPrivatePurge;
 root.PTHSecureData.completePrivatePurge=completePrivatePurge;
 root.PTHSecureData.privatePurgePersistenceFailed=privatePurgePersistenceFailed;
 // Only controlled labels cross the feedback boundary. Never serialize the
 // exception, request, URL, signed receipt or customer fields.
 const incidentCodes=new Set(('NETWORK_ERROR REQUEST_TIMEOUT INVALID_RESPONSE SERVICE_UNAVAILABLE ORDER_OUTCOME_UNKNOWN SESSION_UNAVAILABLE SESSION_INVALID HOUSE_NUMBER_REQUIRED CI_REQUIRED COUPON_INVALID COUPON_UNAVAILABLE COUPON_RATE_LIMIT SELLER_IDENTITY_AMBIGUOUS SELLER_IDENTITY_INVALID SELLER_NOT_FOUND ATTEMPT_EXPIRED PAYLOAD_CHANGED CONDITIONS_CHANGED DELIVERY_UNAVAILABLE PRODUCT_UNAVAILABLE POSSIBLE_DUPLICATE DUPLICATE_CHECK_UNAVAILABLE INTERNAL_ERROR ATTEMPT_INVALID CHECKOUT_INVALID CHECKOUT_UNAVAILABLE CHECKOUT_FAILED TypeError ReferenceError RangeError SyntaxError').split(' '));
 const recentIncidents=new Map();
 // Keep only a known application path, never a URL, exception text or raw stack.
 const incidentFiles=new Set((
  'storefront.min.js storefront-support.min.js storefront-extras.min.js storefront-tools.min.js sales-start.min.js quick-catalogue.min.js '+
  'secure-data.js secure-data.min.js pending-checkout.js pending-checkout-storefront.js pending-checkout-storefront.min.js checkout-form-shared.js internal-assets.js pwa.js product-images.js '+
  'image-variants.js public-catalog-api.js low-connectivity.js offline-checkout-copy.js gestor-panel.js gestor-order.js gestor-results.js '+
  'gestor-ranking.js seller-tools.js points-cash.js points-wallet.js personal-qr.js rewards.js google-measurement.js order-prefactura.js '+
  'order-whatsapp.js quick-story.js sala-sales.mjs sala-viewer.mjs sala-poster.mjs sales-hub.mjs aftercare.mjs aftercare-intro.mjs academy.mjs'
 ).split(' ').map(file=>'/js/'+file));
 function incidentPosition(error,event){
  let file=event?.filename,line=event?.lineno,column=event?.colno;
  if(!file||!line||!column){
   // Chrome uses "at fn (url:line:column)", Safari and Firefox use "fn@url:line:column".
   const frame=typeof error?.stack==='string'&&error.stack.slice(0,4096).match(/^(?:\s*at (?:[^\n(]*\()?|[^\s@]*@)(https?:\/\/[^\s()]+):(\d{1,7}):(\d{1,7})\)?$/m);
   if(frame&&(!file||file===frame[1]))[,file,line,column]=frame;
  }
  if(!file)return '';
  const url=new URL(file,root.location.origin);
  if(url.origin!==root.location.origin)return '';
  const path=url.pathname==='/'||url.pathname==='/index.html'?'index.html':incidentFiles.has(url.pathname)?url.pathname.slice(1):'';
  if(!path)return '';
  const coordinate=n=>/^[1-9]\d{0,6}$/.test(n);
  if(!coordinate(line))return path;
  return path+':'+line+(coordinate(column)?':'+column:'');
 }
 function incidentSymbol(error){
  if(error?.name!=='ReferenceError'||typeof error.message!=='string')return '';
  const msg=error.message.slice(0,160);
  const name=msg.match(/^([a-zA-Z_$][\w$]{0,63}) is not defined$/)?.[1]||
    msg.match(/^Can't find variable: ([a-zA-Z_$][\w$]{0,63})$/)?.[1]||
    msg.match(/^(?:Cannot access|can't access lexical declaration) ['"]([a-zA-Z_$][\w$]{0,63})['"] before initialization$/)?.[1];
  return name&&!/\d{6}|^(?:sb_|eyJ|sk_)/i.test(name)?name:'';
 }
 function incidentSection(){
  const visible=selector=>{
   const el=root.document?.querySelector(selector);
   return el?.getClientRects().length?el:null;
  };
  for(const [selector,label] of [
   ['#tv-preview[open], #sala-modal[open]','Vista 3D'],['dialog.ac[open], dialog.pth-posventa-intro[open]','Posventa'],
   ['dialog.sh[open]','Ventas'],['#pth-academy','Academia'],['#qo-delivery[open], #qo-rates[open]','Entrega'],
   ['#cart-modal','Carrito y pedido'],['#qd-panel[open], #detail-modal','Ficha de producto'],
   ['#product-compare-modal','Comparación'],['#commission-request-modal','Solicitud de cobro']
  ])if(visible(selector))return label;
  if(visible('#sec-admin-master')){
   const tab=root.document.querySelector('#admin-master-nav [aria-pressed="true"]')?.id;
   return /^tab-(subgestores|logistica|inventario|mensajeria|activacion|aprobaciones|trafico|ventas-prod|feedback|buzon|categorias|mensajeros-equipo)$/.test(tab)?'Administración / '+tab.slice(4):'Administración';
  }
  const panel=visible('#sec-dashboard');
  if(panel){
   const tab=panel.dataset.destination==='conexion'?'conexion':panel.dataset.panel||panel.dataset.destination;
   return ['resumen','pedidos','comisiones','precios','rendimiento','mas','conexion'].includes(tab)?'Panel / '+tab:'Panel';
  }
  return visible('#sec-catalogo')?'Catálogo':'Sin identificar';
 }
 function incidentDetails(error,event){
  let position='',symbol='',section='Sin identificar',version='';
  // A missing frame or inaccessible DOM must not prevent the original report.
  try{position=incidentPosition(error,event)}catch{}
  try{if(position||!event?.filename)symbol=incidentSymbol(error)}catch{}
  try{section=incidentSection()}catch{}
  try{
   const script=root.document?.querySelector('script[src*="js/storefront.min.js?v="]');
   version=script?.getAttribute('src')?.match(/^\/?js\/storefront\.min\.js\?v=(\d{8}-[a-z0-9-]{1,32})$/i)?.[1]||'';
  }catch{}
  // Keep file:line:column last for the private monitor's location filter.
  return [version?'Tienda '+version:'', 'Sección '+section, symbol?'Identificador '+symbol:'', position].filter(Boolean).join(' · ');
 }
 function reportIncident(error,stage,recovered=false,event){
  try{
   const token=storage.getItem(tokenKey);
   if(!token||!profile?.id||token!==verifiedToken||error?.code==='SESSION_CHANGED')return;
   const code=incidentCodes.has(error?.code)?error.code:incidentCodes.has(error?.name)?error.name:'SIN_CODIGO';
   const status=Number.isInteger(error?.status)&&error.status>=400&&error.status<=599?' HTTP '+error.status:'';
   const details=incidentDetails(error,event);
   const key=[profile.id,stage,code,status,recovered,details].join('/');
   const now=Date.now();
   for(const [k,item] of recentIncidents)if(now-item.time>60000)recentIncidents.delete(k);
   if(recentIncidents.has(key))return recentIncidents.get(key).ref;
   if(recentIncidents.size>=8)return;
   const id=root.crypto.randomUUID(),ref=id.slice(0,8).toUpperCase();
   recentIncidents.set(key,{time:now,ref});
   const body={action:'feedback',operation:'create',id,kind:'problema',page:'/index.html',
    title:'Error automático #'+ref+' · '+stage+' · '+code,
    need:code+status+' · '+new Date(now).toISOString()+' · diagnóstico 20261229-errores3',
    workflow:stage+' · '+(recovered?'Recuperado automáticamente':'Revisar en administración')+' · '+details};
   async function deliver(retry){
    if(token!==storage.getItem(tokenKey)||token!==verifiedToken)return;
    const result=await send(body,token);
    if(!retry||!['NETWORK_ERROR','REQUEST_TIMEOUT','INVALID_RESPONSE','SERVICE_UNAVAILABLE'].includes(result?.error?.code))return;
    const again=()=>deliver(false).catch(()=>{});
    if(root.navigator?.onLine===false)root.addEventListener('online',again,{once:true});
    else root.setTimeout(again,3000);
   }
   deliver(true).catch(()=>{});
   return ref;
  }catch(_){ /* Diagnostics must never block checkout. */ }
 }
 root.PTHSecureData.reportCheckoutError=(error,stage,recovered)=>reportIncident(error,stage,recovered);
 if(root.location?.pathname==='/'||root.location?.pathname==='/index.html'){
  root.addEventListener?.('error',event=>{if(event.error)reportIncident(event.error,'Error de aplicación',false,event);});
  root.addEventListener?.('unhandledrejection',event=>reportIncident(event.reason,'Operación sin completar'));
 }
 // Receipt is the approved capability-only read. Other operations keep the
 // existing verified session and fail if it changes while restoring.
 root.PTHSecureData.checkout=async body=>{
  if(body.operation==='receipt')return send({...body,action:'checkout'},null);
  const token=storage.getItem(tokenKey);await restore();
  if(token!==storage.getItem(tokenKey))return {data:null,error:{message:'La sesión cambió.',code:'SESSION_CHANGED'}};
  const result=await send({...body,action:'checkout'},token);
  // Only read the signed receipt. Never submit again after a dropped response.
  if(body.operation!=='submit'||!body.attempt||!result.error||
    !(['NETWORK_ERROR','REQUEST_TIMEOUT','INVALID_RESPONSE','ORDER_OUTCOME_UNKNOWN','SERVICE_UNAVAILABLE'].includes(result.error.code)
      ||[502,503,504].includes(result.error.status)))return result;
  const changed=()=>token!==storage.getItem(tokenKey);
  if(!changed()&&root.navigator?.onLine!==false){
   const receipt=await send({action:'checkout',operation:'receipt',attempt:body.attempt},null);
   if(!changed()&&!receipt.error&&receipt.data?.complete===true&&receipt.data.confirmed?.length){
    reportIncident(result.error,'Envío confirmado por recibo',true);
    return receipt;
   }
  }
  return {data:null,error:{code:changed()?'SESSION_CHANGED':'ORDER_OUTCOME_UNKNOWN',message:'Comprueba el recibo antes de volver a enviar.'}};
 };
 root.PTHSecureData.saveSellerPrice=async(body,token)=>{
  await restore();
  const changed=()=>!token||token!==storage.getItem(tokenKey);
  const invalid={data:null,error:{code:'SESSION_CHANGED',message:'La sesión cambió.'}};
  if(changed())return invalid;
  const result=await send({...body,action:'save_seller_price'},token);
  return changed()?invalid:result;
 };
 root.PTHSecureData.assignHalfCommissions=async(body,expectedToken)=>{
  const token=expectedToken;await restore();
  const changed=()=>!token||token!==storage.getItem(tokenKey);
  if(changed())return{data:null,error:{message:'La sesión cambió.',code:'SESSION_CHANGED'}};
  const result=await send({action:'assign_half_commissions',batchId:body.batchId,productIds:body.productIds},token);
  return changed()?{data:null,error:{message:'La sesión cambió.',code:'SESSION_CHANGED'}}:result;
 };
 armExpiry();
 attachSDK(install);
})(window);
