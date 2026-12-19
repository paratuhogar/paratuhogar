const origins = new Set(['https://paratuhogar.org','https://www.paratuhogar.org','https://paratuhogar.github.io']);
const variant = /^(essential|premium|technical|editorial)\.(portrait|story|square)$/;
const uuid = /^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/i;
const bools = new Set(['png','folders','affiliate','qr','badges','showPrice','showWarranty','showDelivery','showPhone']);
const ranges = {photoSize:[60,100],title:[28,85],price:[40,129],phone:[18,40],action:[21,48]};
const object = value => value && typeof value === 'object' && !Array.isArray(value);
const text = (v,max) => typeof v === 'string' && v.length <= max;
const ceiling = 3 * 1024 * 1024;

function style(value, partial=false) {
 if (!object(value) || (!partial && (!object(value.offsets) || !Object.hasOwn(value,'banner') || !Object.hasOwn(value,'photoSize')))) return false;
 return Object.entries(value).every(([k,v])=>{
  if (bools.has(k)) return typeof v === 'boolean';
  if (Object.hasOwn(ranges,k)) return Number.isFinite(v) && v >= ranges[k][0] && v <= ranges[k][1];
  if (['store','cta'].includes(k)) return text(v,84);
  if (['banner','paper','category'].includes(k)) return text(v,7) && /^#[0-9a-f]{6}$/i.test(v);
  if (k === 'font') return ['manrope','system','arial','courier','georgia','impact','trebuchet'].includes(v);
  if (k === 'logo') return v === '' || (text(v,400000) && /^data:image\/(?:webp|png|jpeg);base64,[a-zA-Z0-9+/]+=*$/.test(v));
  if (k === 'offsets') return object(v) && Object.entries(v).every(([id,xy])=>
   /^(qr|category|photo|title|price|cta|badge|conditions|facts|item[0-9])$/.test(id) &&
   Array.isArray(xy) && xy.length === 2 && xy.every(n=>Number.isFinite(n) && Math.abs(n)<4096));
  return false;
 });
}

export function validLibrary(items) {
 if (!object(items)) return false;
 let history=0;
 return Object.entries(items).every(([key,v])=>{
  if (key==='favorite') return object(v) && Object.keys(v).every(k=>['key','brand','style'].includes(k)) && text(v.key,32) && variant.test(v.key) && style(v.brand,true) && (v.style===undefined||style(v.style));
  if (key.startsWith('v:')) return variant.test(key.slice(2)) && style(v);
  if (key.startsWith('t:')) return uuid.test(key.slice(2)) && object(v) && Object.keys(v).length===4 &&
    text(v.name,80) && !!v.name.trim() && text(v.key,32) && variant.test(v.key) && style(v.style) && Number.isSafeInteger(v.at);
  if (/^h:[a-z0-9]{7}$/.test(key)) return ++history<=2000 && object(v) && Object.keys(v).length===2 && text(v.name,512) && Number.isSafeInteger(v.at);
  if (/^p:[A-Za-z0-9_-]{1,128}$/.test(key)) return text(v,2048);
  return false;
 });
}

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
  const authorization=request.headers.get('authorization')||'';
  if(!/^Bearer \S{12,2048}$/.test(authorization))return reply(401);
  if(Number(request.headers.get('content-length'))>ceiling)return reply(413);
  let body;
  try{
   const bytes=await request.arrayBuffer();
   if(bytes.byteLength>ceiling)return reply(413);
   body=JSON.parse(new TextDecoder().decode(bytes));
  }catch{return reply(400);}
  if(!['read','write'].includes(body?.action))return reply(400);
  try {
   const owner=await session(authorization);
   if(!uuid.test(owner))return reply(401);
   // The account echo only detects a changed session. Never use it as the RPC owner.
   if(body.account!==owner)return reply(403);
   const write=body.action==='write';
   if(write&&(!Number.isSafeInteger(body.revision)||body.revision<0||!validLibrary(body.items)))return reply(422);
   const {data,error}=await db.rpc('studio_library_v1',{p_owner:owner,p_revision:write?body.revision:0,p_items:write?body.items:null});
   if(error||!data)return reply(503);
   return reply(write&&!data.saved?409:200,data);
  }catch{return reply(503);}
 };
}
