// No client-supplied account, amount of an award or visitor identifier.
const fields={
 read:'screen offset search filter',dispute:'subject reference note',answer:'id state note',seen:'through',settings:'manual settlement team visit_bonus creative_cap creative_bonus conversion_bonus prize_budget revision',
 prize:'name price cost_cents stock starts ends',stock:'id previous stock',pause_prize:'id active',goal:'id',reserve:'id price',exchange:'id state note',
 challenge:'title metric product_id starts ends target bonus winners',pause_challenge:'id active',claim:'id',
 submit:'title medium proof consent studio_slug',review:'id state note',feature:'id active',conversion:'id reference note'
};
function reject(message,status=400){throw Object.assign(Error(message),{status,publicCode:'REWARD_REQUEST'});}
export async function rewards(db,body,actor,cashEnabled){
 const {op,payload}=body;
 if(Object.keys(body).some(key=>!['action','operation','op','payload'].includes(key)))reject('Revisa los datos enviados.');
 if(!actor?.id||actor.activo===false||actor.estado!=='activo')reject('Inicia sesión para consultar los puntos.',401);
 if(typeof op!=='string'||!Object.hasOwn(fields,op)||!payload||typeof payload!=='object'||Array.isArray(payload))reject('Operación no válida.');
 const role=String(actor.rol).toLowerCase();
 const admin=!actor.parent_id&&['admin','administrador','superadmin'].includes(role);
 if(!admin&&(!['gestor','subgestor'].includes(role)||!['read','goal','submit','claim','reserve','exchange','dispute','seen'].includes(op)||
   op==='read'&&!['badge','center','results','entries','disputes','notices','my_exchanges','my_creations','my_pending'].includes(payload.screen)||op==='exchange'&&payload.state!=='cancelled'))
   reject('No tienes permiso para esta operación.',403);
 const allowed=new Set(fields[op].split(' '));
 if(op!=='read')allowed.add('key');
 if(Object.entries(payload).some(([key,value])=>!allowed.has(key)||!['number','string','boolean'].includes(typeof value)||String(value).length>600))reject('Revisa los datos enviados.');
 if(op==='submit'&&payload.medium!=='idea'){
  let url;try{url=new URL(payload.proof);}catch{reject('Introduce un enlace HTTPS válido.');}
  if(url.protocol!=='https:'||url.username||url.password)reject('Introduce un enlace HTTPS válido.');
 }
 const {data,error}=await db.rpc('pth_rewards',{p_actor:actor.id,p_op:op,p_body:payload});
 if(error){
  if(['PT400','PT403','PT409'].includes(error.code))reject(error.message,Number(error.code.slice(2)));
  reject('No se pudo confirmar la operación. Actualiza antes de repetirla.',503);
 }
 if(!data||typeof data!=='object'||Array.isArray(data)||(op!=='read'&&data.ok!==true))reject('Actualiza para comprobar el resultado.',503);
 if(data?.cfg&&!cashEnabled)data.cfg.cash=false;
 return {data,error:null};
}
export async function rewardVisit(db,body,request,secret,hash){
 const agent=request.headers.get('user-agent');
 const ip=request.headers.get('cf-connecting-ip')||request.headers.get('x-real-ip')||request.headers.get('x-forwarded-for')?.split(',').at(-1)?.trim();
 if(!secret||!request.headers.get('origin')||request.headers.has('authorization')||!ip||!agent||/bot|preview|crawler|spider|facebookexternalhit|whatsapp|headless/i.test(agent)
  ||typeof body.ref!=='string'||!body.ref.trim()||body.ref.length>200||Object.keys(body).length!==2)return;
 const day=new Intl.DateTimeFormat('en-CA',{timeZone:'America/Havana'}).format(Date.now());
 const visitor=await hash(JSON.stringify(['visits',day,ip,secret]));
 await db.rpc('pth_reward_visit',{p_ref:body.ref,p_visitor:visitor});
}
