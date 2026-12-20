export const $=(q,el=document)=>el.querySelector(q);
export const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
export const money=n=>'$'+Number(n).toLocaleString('es-US',{maximumFractionDigits:2})+' USD';
export function thumb(p){
 const u=String(p?.thumbnail||'');
 if(!u||typeof fixDriveUrl!=='function')return '/icons/product-placeholder.svg';
 const url=fixDriveUrl(u);
 try{
  const name=decodeURIComponent(url.split('/').pop().split('?')[0]).replace(/[\s'"]/g,'');
  const small=window.PTH_IMAGE_VARIANTS?.[name]?.webp360;
  if(/^\/img_productos\/optimized\/[a-f0-9]{16}-360\.webp$/.test(small))return small;
 }catch{}
 return esc(url);
}
export function css(name='sales-hub'){
 if(!document.getElementById(name+'-css'))document.head.append(Object.assign(document.createElement('link'),{id:name+'-css',rel:'stylesheet',href:'/css/'+name+'.css'}));
}
const url='https://ljqwaovevfatkiigirhf.supabase.co/functions/v1/sales-hub';
export async function api(op,payload={},actor=null){
 const gateway=window.PTHSecureData;
 const token=actor&&gateway?.token();
 const check=()=>{if(actor&&(!token||token!==gateway.token()||gateway.accountId()!==actor))throw Error('La sesión cambió. Vuelve a abrir Mi tienda.')};
 check();
 const response=await fetch(url,{priority:'low',method:'POST',cache:'no-store',redirect:'error',signal:AbortSignal.timeout(op==='review'?22000:10000),
  headers:{'content-type':'application/json',...(token?{authorization:'Bearer '+token}:{})},body:JSON.stringify({...payload,op})});
 check();
 if(op==='image'&&response.ok)return URL.createObjectURL(await response.blob());
 const data=await response.json();
 check();
 if(!response.ok||data.error)throw Error(data.error||'No se pudo completar la operación.');
 return data.data;
}
export function panel(label){
 css();
 const el=document.createElement('dialog');
 el.className='sh';el.setAttribute('aria-label',label);
 el.addEventListener('close',()=>el.remove(),{once:true});
 document.body.append(el);el.showModal();return el;
}
export function photo(box,url){
 const img=document.createElement('img');img.alt='Imagen autorizada';img.className='sh-photo';img.onload=img.onerror=()=>URL.revokeObjectURL(url);img.src=url;box.replaceChildren(img);
}
export function valid(p){return !!p&&String(p.disponible).trim().toUpperCase()==='SI'}
export function whatsapp(text,phone=''){
 const dest=String(phone||'').replace(/\D/g,'');
 if(window.__shopDemo){window.__shopDemo(text);return}
 window.open('https://wa.me/'+(dest.length===8?'53':'')+dest+'?text='+encodeURIComponent(text),'_blank','noopener,noreferrer');
}
export async function copy(text){
 try{await navigator.clipboard.writeText(text)}catch{window.prompt('Copia el texto',text)}
}
export function link(p){
 const url=new URL(PTHAffiliate.link(location.origin+'/',p));
 return url;
}
