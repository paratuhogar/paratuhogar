const origins = new Set(['https://paratuhogar.org','https://www.paratuhogar.org','https://paratuhogar.github.io']);
const variant = /^(essential|premium|technical|editorial)\.(portrait|story|square)$/;
const uuid = /^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/i;
const bools = new Set(['cutout','fullPhoto','png','folders','affiliate','qr','badges','showPrice','showWarranty','showDelivery','showPhone']);
const ranges = {photoSize:[60,100],title:[28,85],price:[40,129],phone:[18,40],action:[21,48]};
const object = value => value && typeof value === 'object' && !Array.isArray(value);
const text = (v,max) => typeof v === 'string' && v.length <= max;
const ceiling = 3 * 1024 * 1024;

function style(value, partial=false) {
 if (!object(value) || (!partial && (!object(value.offsets) || !Object.hasOwn(value,'banner') || !Object.hasOwn(value,'photoSize')))) return false;
 return Object.entries(value).every(([k,v])=>{
  if (k==='room') return Number.isInteger(v)&&v>=0&&v<=9;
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

const link = (v,kind) => v==='' || (text(v,512) && (kind==='group'
 ? /^https:\/\/chat\.whatsapp\.com\/[a-z0-9_-]{8,128}$/i
 : /^https:\/\/(?:www\.)?whatsapp\.com\/channel\/[a-z0-9_-]{8,128}$/i).test(v));
const offerFields=['price','description','specs','warranty','delivery','link','contact','emoji','dividers'];
function validSettings(v) {
 if (object(v)&&'fields' in v&&(!object(v.fields)||!Object.entries(v.fields).every(([k,b])=>offerFields.includes(k)&&typeof b==='boolean')))return false;
 return object(v) && Object.keys(v).length===('fields' in v?7:6) && link(v.group,'group') && link(v.channel,'channel') &&
  ['card','story','text'].includes(v.format) && ['auto','short','detail','promo'].includes(v.tone) &&
  text(v.signature,120) && !/[\u0000-\u001f<>\u202a-\u202e\u2066-\u2069]/.test(v.signature) &&
  (v.invite==='off'||v.invite==='group'&&!!v.group||v.invite==='channel'&&!!v.channel||v.invite==='both'&&!!v.group&&!!v.channel);
}
function preset(key,v){
 return object(v)&&Object.keys(v).length===2&&text(v.key,32)&&variant.test(v.key)&&
  (key==='preset:story'?v.key.endsWith('.story'):!v.key.endsWith('.story'))&&style(v.style);
}

export function validLibrary(items) {
 if (!object(items)) return false;
 let history=0;
 return Object.entries(items).every(([key,v])=>{
  if (key==='preset:story'||key==='preset:card') return preset(key,v);
  if (key==='favorite') return object(v) && Object.keys(v).every(k=>['key','brand','style'].includes(k)) && text(v.key,32) && variant.test(v.key) && style(v.brand,true) && (v.style===undefined||style(v.style));
  if (key.startsWith('base:')) return variant.test(key.slice(5)) && style(v) && !('room' in v);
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
  if(!['read','write','preferences','quick','savePreferences','savePreset'].includes(body?.action))return reply(400);
  try {
   const owner=await session(authorization);
   if(!uuid.test(owner))return reply(401);
   // The account echo only detects a changed session. Never use it as the RPC owner.
   if(body.account!==owner)return reply(403);
   const {action,revision}=body;
   const write=['write','savePreferences','savePreset'].includes(action);
   if(write&&(!Number.isSafeInteger(revision)||revision<0))return reply(422);
   if(action==='write'&&!validLibrary(body.items))return reply(422);
   if(action==='savePreferences'&&!validSettings(body.preferences))return reply(422);
   if(action==='savePreset'&&(!['preset:story','preset:card'].includes(body.key)||!preset(body.key,body.value)))return reply(422);
   const rpc=(items=null)=>db.rpc('studio_library_v1',{p_owner:owner,p_revision:items?revision:0,p_items:items});
   // Keep the links separate from the editor's offline draft. Older editors
   // can still replace the design library without erasing WhatsApp settings.
   const view=snapshot=>{
    const {wa,...items}=snapshot.items;
    const result={revision:snapshot.revision,saved:false,preferences:wa||null};
    if(action==='quick')result.items=Object.fromEntries(Object.entries(items).filter(([k])=>!k.startsWith('h:')));
    else if(action==='write'||action==='read')result.items=items;
    return result;
   };
   const current=await rpc();
   if(current.error||!current.data)return reply(503);
   if(!write)return reply(200,view(current.data));
   if(current.data.revision!==revision)return reply(409,view(current.data));
   const previous=current.data.items;
   const next=action==='write'?{...body.items}:{...previous};
   if(action==='savePreferences')next.wa={...(previous.wa?.fields?{fields:previous.wa.fields}:{}),...body.preferences};
   if(action==='savePreset')next[body.key]=body.value;
   if(action==='write')for(const key of ['wa','preset:card','preset:story']){
    if(previous[key]&&!next[key])next[key]=previous[key];
   }
   if(new TextEncoder().encode(JSON.stringify(next)).byteLength>ceiling)return reply(413);
   const {data,error}=await rpc(next);
   if(error||!data)return reply(503);
   return data.saved?reply(200,data):reply(409,view(data));
  }catch{return reply(503);}
 };
}
