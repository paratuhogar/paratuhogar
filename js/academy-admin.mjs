// Reports arrive only through files the administrator explicitly chooses.
export function parseReport(text,ids){
 const value=JSON.parse(text);
 if(value?.format!=='pth-academia-1'||typeof value.label!=='string'||!value.label.trim()||value.label.length>72||
   typeof value.date!=='string'||!Number.isFinite(Date.parse(value.date))||new Date(value.date).toISOString()!==value.date||
   !Array.isArray(value.guides)||!value.guides.length||value.guides.length>150)throw Error('Informe inválido');
 const seen=new Set();
 for(const pair of value.guides){
  if(!Array.isArray(pair)||pair.length!==2||!ids.has(pair[0])||seen.has(pair[0])||typeof pair[1]!=='boolean')throw Error('Revisa la edición de la Academia');
  seen.add(pair[0]);
 }
 return {label:value.label.trim(),date:value.date,guides:value.guides};
}
export async function adminPanel(trigger){
 const account=()=>window.currentUserData?.id&&window.PTHSecureData?.token()&&
  window.PTHSecureData.accountId()===window.currentUserData.id&&window.PTHWorkView?.isAdminView(window.currentUserData)&&
  !document.getElementById('sec-admin-master')?.classList.contains('hidden')?window.currentUserData.id:null;
 const user=account();
 if(!user||document.querySelector('#academy-reports'))return;
 const {lessons}=await import('./academy-lessons.mjs?v=20270101-campanas1');
 if(account()!==user||document.querySelector('#academy-reports'))return;
 const ids=new Map(lessons.map(l=>[l.id,l.title]));
 const host=document.createElement('div');host.id='academy-reports';
 const root=host.attachShadow({mode:'open'});
 root.innerHTML=`<link href="/css/academy.css?v=20261222-d1" rel="stylesheet">
  <dialog aria-label="Progreso de la Academia"><header><h1>Academia del equipo</h1><button class="square" aria-label="Cerrar">×</button></header>
  <article><h2>Progreso compartido</h2>
  <p>Cada comercial puede descargar su informe desde «Mi progreso». Selecciona uno o varios archivos para revisar el avance declarado.</p>
  <label class="primary import">Elegir informes<input type="file" multiple accept=".json,application/json"></label>
  <p role="status"></p><div id="reports"></div><p class="hint">Solo se muestran los archivos elegidos. Al cerrar se vacía esta vista. Los informes se pueden editar y no acreditan una evaluación.</p></article></dialog>`;
 document.body.append(host);
 const $=selector=>root.querySelector(selector);
 const dialog=$('dialog'),controller=new AbortController(),rows=new Map();
 function close(){controller.abort();dialog.close();host.remove();rows.clear();if(account()===user)trigger.focus()}
 for(const key of ['pth:session-changed','pagehide','storage'])window.addEventListener(key,e=>{
  if(key!=='storage'||!e.key||['pth_session','pth_secure_token'].includes(e.key))close();
 },{signal:controller.signal});
 dialog.onclose=()=>{if(host.isConnected)close()};$('button').onclick=close;
 $('input').onchange=async event=>{
  const input=event.target;let failed=0;
  for(const file of [...input.files].slice(0,200)){
   if(file.size>12000){failed++;continue}
   try{
    const data=parseReport(await file.text(),ids);
    if(!host.isConnected||account()!==user)return close();
    rows.set(JSON.stringify([data.label,data.date]),data);
   }catch{failed++}
  }
  if(!host.isConnected||account()!==user)return close();
  const files=[...rows.values()].sort((a,b)=>b.date.localeCompare(a.date));
  $('#reports').replaceChildren();
  for(const row of files){
   const completed=row.guides.filter(([,ok])=>ok).length;
   const item=document.createElement('details'),summary=document.createElement('summary');
   summary.textContent=row.label+' · '+completed+' de '+row.guides.length+' · '+new Date(row.date).toLocaleDateString('es');
   const list=document.createElement('ul');
   for(const [id,ok] of row.guides){
    const li=document.createElement('li');li.textContent=(ok?'✓ Completada · ':'Pendiente · ')+ids.get(id);list.append(li);
   }
   item.append(summary,list);$('#reports').append(item);
  }
  $('[role=status]').textContent=files.length+' informes'+(failed?' · '+failed+' archivos inválidos':'')+(input.files.length>200?' · Máximo 200 por selección':'');
  input.value='';
 };
 dialog.showModal();
}
