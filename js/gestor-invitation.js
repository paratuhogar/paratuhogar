/* Recruitment context only. Never writes sales referral or points attribution. */
(function(root){
 'use strict';
 const key='pth_invitado_por_id',params=new URLSearchParams(root.location.search);
 let stored=null;
 try{stored=root.sessionStorage.getItem(key);}catch(_){}
 if(!stored){try{stored=root.localStorage.getItem(key);}catch(_){} }
 // Capture once per page: another tab must not change an in-progress application.
 const explicit=params.has('invitado_por');
 const id=explicit?(params.get('invitado_por')||'invalid'):stored;
 if(explicit){try{root.localStorage.setItem(key,id);}catch(_){} }
 if(id){try{root.sessionStorage.setItem(key,id);}catch(_){} }
 function current(){return id||null;}
 function carry(doc){
  if(!id)return;
  for(const link of doc.querySelectorAll('a[href]')){
   const href=link.getAttribute('href');
   if(!href||href.startsWith('#'))continue;
   const url=new URL(href,root.location.href);
   if(url.origin!==root.location.origin||!/^https?:$/.test(url.protocol))continue;
   if(!url.searchParams.has('invitado_por'))url.searchParams.set('invitado_por',id);
   link.href=url.href;
  }
 }
 async function verify(client){
  if(!id)return null;
  if(!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id))throw Error('La invitación no es válida. Pide nuevamente el enlace a tu gestor principal.');
  const {data,error}=await client.from('gestores').select('id,nombre,nombre_publico,telefono,estado,parent_id').eq('id',id).maybeSingle();
  if(error)throw Error('No se pudo comprobar la invitación. Reintenta con conexión; tu solicitud no se enviará como gestor independiente.');
  if(!data||data.id!==id||data.estado!=='activo'||data.parent_id)throw Error('La invitación no tiene un gestor principal activo. Pídele que revise su enlace antes de registrarte.');
  return data;
 }
 root.PTHGestorInvitation={current,carry,verify,source(owner){
  try {return sessionStorage.getItem('pth-channel:'+owner);}catch{return null;}
 }};
})(globalThis);
