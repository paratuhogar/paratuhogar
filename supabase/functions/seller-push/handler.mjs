import {pushConfiguration,validatePushEndpoint} from '../secure-data/push.mjs';
const origins=new Set(['https://paratuhogar.org','https://www.paratuhogar.org','https://paratuhogar.github.io']);
const topics=new Set(['points','referral','delivered','commission','available','paid','new','back','empty','drop','raise','interest']);
const priority=new Set(['referral','delivered','commission','available','paid']);
export function pushUrgency(payload){
 return payload.kinds.some(k=>priority.has(k))?'high':'normal';
}
const digest=async text=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(text))),b=>b.toString(16).padStart(2,'0')).join('');
function authorized(received,secret){
 if(received?.length!==43||secret?.length!==43)return false;
 let diff=0;for(let i=0;i<43;i++)diff|=received.charCodeAt(i)^secret.charCodeAt(i);
 return diff===0;
}
export function createSellerPush({db,env,send}){
 const enabled=pushConfiguration(env).enabled;
 async function rpc(name,params){
  const r=await db.rpc('pth_seller_push_'+name,params);
  if(r.error||r.data==null)throw Error('Unavailable');
  return r.data;
 }
 const work=(op,job={},code)=>rpc('work',{p_op:op,p_job:job.id||null,p_lease:job.lease||null,p_device:job.device||null,p_code:code??null});
 async function deliver(job){
  let code=0;
  try{
   // Only the opaque batch reference and fixed labels may reach the screen.
   const kinds=job.kinds.filter(k=>topics.has(k));
   if(!kinds.length)code=400;
   else code=await send(job,{version:2,batch:job.id,kinds},async()=>await work('check',job)===true);
  }catch{ /* no provider errors, keys or device identifiers in logs */ }
  await work('finish',job,code??403);
  return code>=200&&code<300;
 }
 return async request=>{
  const origin=request.headers.get('origin');
  const headers={'access-control-allow-origin':origins.has(origin)?origin:'null','access-control-allow-headers':'authorization,content-type,apikey',
    'access-control-allow-methods':'POST,OPTIONS','cache-control':'private, no-store',vary:'Origin'};
  const reply=(status,data={})=>Response.json(data,{status,headers});
  if(origin&&!origins.has(origin))return reply(403);
  if(request.method==='OPTIONS')return new Response(null,{status:204,headers});
  if(request.method!=='POST')return reply(405);
  if(Number(request.headers.get('content-length'))>6000)return reply(413);
  try{
   const raw=await request.text();if(raw.length>6000)return reply(413);
   let body;try{body=JSON.parse(raw)}catch{return reply(400)}
   const op=body?.op;
   if(op==='health'&&!origin)return reply(enabled?200:503,{enabled});
   if(op==='dispatch'){
    if(!authorized(request.headers.get('x-pth-push-secret'),env.PTH_PUSH_DISPATCH_SECRET))return reply(401);
    if(!enabled)return reply(503);
    const jobs=await work('claim');let sent=0;
    for(let i=0;i<jobs.length;i+=12){
     const group=await Promise.allSettled(jobs.slice(i,i+12).map(deliver));
     sent+=group.filter(r=>r.status==='fulfilled'&&r.value).length;
    }
    return reply(200,{processed:jobs.length,sent});
   }
   const auth=request.headers.get('authorization');
   if(!/^Bearer [a-f0-9]{64}$/i.test(auth||''))return reply(401);
   const allowed={config:[],status:['endpoint'],remove:['endpoint'],test:['endpoint'],save:['subscription','topics','quiet'],history:['id']};
   if(typeof op!=='string'||!Object.hasOwn(allowed,op)||Object.keys(body).some(k=>k!=='op'&&!allowed[op].includes(k)))return reply(400);
   let endpoint=null,input={};
   if(op==='history'){
    if(body.id!==undefined&&!/^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/i.test(body.id))return reply(400);
    if(body.id)input.id=body.id;
   }else if(op!=='config'){
    try{endpoint=validatePushEndpoint(op==='save'?body.subscription?.endpoint:body.endpoint)}catch{return reply(400)}
    if(op==='save'){
     const keys=body.subscription?.keys;
     if(!Array.isArray(body.topics)||!body.topics.length||body.topics.length>topics.size||body.topics.some(k=>!topics.has(k))
       ||typeof body.quiet!=='boolean'||typeof keys?.p256dh!=='string'||typeof keys.auth!=='string'
       ||!/^B[A-Za-z0-9_-]{86}$/.test(keys.p256dh)||!/^[A-Za-z0-9_-]{22}$/.test(keys.auth))return reply(400);
     input={topics:body.topics,quiet:body.quiet,p256dh:keys.p256dh,auth:keys.auth};
    }
   }
   if(!enabled&&['save','test'].includes(op))return reply(503);
   const data=await rpc('settings',{p_session:await digest(auth.slice(7)),p_op:op,p_endpoint:endpoint,p_input:input});
   if(data.error)return reply([401,409,429].includes(data.error)?data.error:400);
   if(op==='config')return reply(200,{enabled,publicKey:enabled?env.PTH_PUSH_VAPID_PUBLIC_KEY:null});
   if(op==='test'){
    const code=await send(data,{version:2,kinds:['test']},async()=>await work('check_test',{device:data.id})===true);
    if(code===404||code===410)return reply(410);
    return code>=200&&code<300?reply(200,{accepted:true}):reply(503);
   }
   return reply(200,data);
  }catch{return reply(503)}
 };
}
