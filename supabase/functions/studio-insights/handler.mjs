const uuid=/^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i;
const origins=new Set(['https://paratuhogar.org','https://www.paratuhogar.org','https://paratuhogar.github.io']);
export function createHandler(db,session) {
 return async request=>{
  const origin=request.headers.get('origin');
  const headers={'Access-Control-Allow-Origin':origin||'https://paratuhogar.org',
   'Access-Control-Allow-Headers':'authorization, apikey, content-type','Access-Control-Allow-Methods':'POST, OPTIONS',
   'Cache-Control':'private, no-store','Vary':'Origin'};
  const reply=(status,data={})=>Response.json(data,{status,headers});
  if(origin&&!origins.has(origin))return new Response(null,{status:403});
  if(request.method==='OPTIONS')return new Response(null,{status:204,headers});
  if(request.method!=='POST')return reply(405);
  if(Number(request.headers.get('content-length'))>4096)return reply(413);
  let body;
  try{body=await request.json();}catch{return reply(400);}
  try {
   if(body?.action==='stats'||body?.action==='sala-stats') {
    const auth=request.headers.get('authorization')||'';
    if(!/^Bearer \S{12,2048}$/.test(auth))return reply(401);
    const owner=await session(auth);
    if(!uuid.test(owner))return reply(401);
    const {data,error}=await db.rpc(body.action==='sala-stats'?'sala_stats_v1':'studio_stats_v1',{p_owner:owner});
    return error?reply(503):reply(200,{rows:data});
   }
   // Public events cannot select an owner, submit order data or read statistics.
   const {slug,visit,proofs}=body||{};
   if(body?.action!=='event'||typeof slug!=='string'||!/^[a-z0-9]{7}$/.test(slug)||
    typeof visit!=='string'||!uuid.test(visit)||!Array.isArray(proofs)||proofs.length>30||
    proofs.some(v=>typeof v!=='string'||!/^[a-f0-9]{64}$/.test(v)))return reply(400);
   const {data:row,error}=await db.from('short_links').select('original_url').eq('slug',slug).maybeSingle();
   if(error)return reply(503);
   if(!row)return reply(404);
   const url=new URL(row.original_url),params=url.searchParams,owner=params.get('ref'),product=params.get('search');
   if(url.origin!=='https://paratuhogar.org'||url.pathname!=='/'||url.username||url.password||
     params.get('ms')!==slug||params.getAll('ref').length!==1||!uuid.test(owner)||product?.length>512)return reply(400);
   const args={p_owner:owner,p_visit:visit,p_slug:slug,p_product:product,p_proofs:proofs};
   const sala=params.has('sala');
   if(sala){
    const steps=body.steps??[];
    if(!product||!['32','43','70'].includes(params.get('sala'))||!Array.isArray(steps)||steps.length>6||
     steps.some(step=>!['abrir','camara','comparar','foto','consulta','carrito'].includes(step)))return reply(400);
    args.p_steps=[...new Set(steps)];
   }
   const result=await db.rpc(sala?'sala_event_v1':'studio_event_v1',args);
   return reply(result.error?503:202);
  }catch{return reply(503);}
 };
}
