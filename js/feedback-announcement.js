/* Onboarding is acknowledged on the server. Only a per-account read timestamp for replies is kept locally. */
(function(root){
 'use strict';
 let dialog=null,observer=null,generation=0,activeToken=null,busy=false,previousFocus=null;
 const dismissed=new Set();
 let invitation=null;
 function inviteToAcademy(profile,token){
  if(invitation||root.sellerAcademyAccount?.()!==profile.id)return;
  const controller=new AbortController();
  invitation=controller;
  import('./academy-announcement.mjs?v=20261222-1')
   .then(module=>module.invite(profile.id,token,controller.signal))
   .catch(()=>{}).finally(()=>{if(invitation===controller)invitation=null;});
 }
 let reply=null;
 async function latestReply(profile){
  if(!['gestor','subgestor'].includes(profile.rol)||!root.PTHSecureData.feedback)return null;
  const result=await root.PTHSecureData.feedback({operation:'list',offset:0});
  // Only the author's own list can produce a private notice. Never use the reviewer's feed.
  if(result.error||result.data?.owner!==false)return null;
  const key='pth_feedback_read_v1:'+profile.id;
  let seen=Date.parse('2026-12-21T20:00:00Z');
  try{seen=Math.max(seen,Number(root.localStorage.getItem(key))||0);}catch(_){}
  const prefix='Solicitud de diagnóstico\n';
  const diagnostic=row=>row.status==='pendiente_informacion'&&row.title?.startsWith('Error automático #')&&row.response?.startsWith(prefix);
  const latest=result.data.rows.filter(row=>Date.parse(row.updated_at)>seen&&
   (row.status==='resuelto'&&row.response?.trim()||diagnostic(row)&&!result.data.rows.some(answer=>answer.title==='Diagnóstico #'+row.id.slice(0,8).toUpperCase())))
   .sort((a,b)=>Date.parse(b.updated_at)-Date.parse(a.updated_at))[0];
  if(!latest)return null;
  const ref=diagnostic(latest)?latest.id.slice(0,8):null;
  return {key,stamp:Date.parse(latest.updated_at),ref,text:ref?latest.response.slice(prefix.length):latest.response};
 }
 function close(){
  generation++;observer?.disconnect();observer=null;activeToken=null;busy=false;
  if(dialog?.open)dialog.close();
  if(reply){dialog?.remove();dialog=null;reply=null;}
  if(previousFocus?.isConnected)previousFocus.focus();
  previousFocus=null;
 }
 function mount(){
  if(dialog)return;
  dialog=document.createElement('dialog');dialog.id='feedback-announcement';
  dialog.setAttribute('aria-labelledby','feedback-announcement-title');
  dialog.setAttribute('aria-describedby','feedback-announcement-copy');
  // All markup and copy are static. Never interpolate reports or profile data.
  dialog.innerHTML=`<div class="feedback-announcement-card">
   <p class="feedback-announcement-eyebrow">Nuevo en tu panel</p>
   <h2 id="feedback-announcement-title" tabindex="-1">¿Algo no funciona o tienes una idea?</h2>
   <p id="feedback-announcement-copy">Ahora tienes <strong>“Problemas y mejoras”</strong>: un espacio para avisar de errores y proponer cambios que te ayuden a trabajar mejor y vender más. Cuéntanos qué pasó o qué necesitas. Podrás consultar el estado de tu envío y las respuestas desde esa misma sección.</p>
   <p id="feedback-announcement-status" role="status" aria-live="polite"></p>
   <div class="feedback-announcement-actions">
    <button type="button" data-announcement-action="open">Conocer la sección</button>
    <button type="button" data-announcement-action="acknowledge">Entendido</button>
   </div>
   <button type="button" data-announcement-action="later" hidden>Continuar por ahora</button>
  </div>`;
  dialog.addEventListener('keydown',event=>{
   if(event.key!=='Tab')return;
   const buttons=[...dialog.querySelectorAll('button')].filter(b=>!b.hidden&&!b.disabled);
   const first=buttons[0],last=buttons.at(-1);
   if(!first){event.preventDefault();return;}
   if(event.shiftKey&&(document.activeElement===first||document.activeElement===dialog.querySelector('h2'))){event.preventDefault();last.focus();}
   else if(!event.shiftKey&&document.activeElement===last){event.preventDefault();first.focus();}
  });
  dialog.addEventListener('cancel',event=>{event.preventDefault();close();});
  dialog.addEventListener('click',event=>{
   const action=event.target.closest('[data-announcement-action]')?.dataset.announcementAction;
   if(action==='later')close();else if(action)acknowledge(action);
  });
  document.body.append(dialog);
 }
 function setBusy(value){busy=value;dialog.querySelectorAll('.feedback-announcement-actions button').forEach(button=>button.disabled=value);}
 async function acknowledge(action){
  if(busy||!activeToken)return;
  const token=activeToken,current=generation;
  if(token!==root.PTHSecureData.token()){close();return;}
  if(reply){
   try{root.localStorage.setItem(reply.key,String(reply.stamp));}catch(_){}
   const target=reply.ref?'#diagnostico-'+reply.ref:'#historial';
   close();if(action==='open')root.location.assign('feedback.html'+target);
   return;
  }
  setBusy(true);const status=dialog.querySelector('[role=status]');status.textContent='Guardando…';
  try{
   const result=await root.PTHSecureData.announcement({operation:'acknowledge'});
   if(current!==generation||token!==root.PTHSecureData.token())return;
   if(result.error||result.data?.acknowledged!==true)throw Error('save failed');
   close();if(action==='open')root.location.assign('feedback.html');
  }catch(_){
   if(current!==generation||token!==root.PTHSecureData.token())return;
   status.textContent='No se pudo confirmar que guardamos tu respuesta. Vuelve a pulsar un botón para intentarlo o continúa por ahora. El aviso podría aparecer otra vez.';
   dialog.querySelector('[data-announcement-action=later]').hidden=false;
  }finally{if(current===generation)setBusy(false);}
 }
 function otherNoticeOpen(){
  return ['login-overlay','pth-welcome','modal-welcome-agent','modal-intro-precios','modal-intro-radar'].some(id=>{
   const el=document.getElementById(id);return el&&!el.hidden&&getComputedStyle(el).display!=='none';
  });
 }
 async function show(){
  const token=root.PTHSecureData?.token();if(!token)return;
  if(activeToken===token)return;
  close();activeToken=token;const current=generation;
  try{
   const profile=await root.PTHSecureData.restore();
   if(current!==generation||token!==root.PTHSecureData.token())return;
   if(!profile?.id||profile.rol==='mensajero'||dismissed.has(profile.id)){close();return;}
   const ready=async()=>{
    if(current!==generation||token!==root.PTHSecureData.token())return;
    if(otherNoticeOpen())return;
    observer?.disconnect();observer=null;
    try{
     const result=await root.PTHSecureData.announcement({operation:'status'});
     if(current!==generation||token!==root.PTHSecureData.token())return;
     if(result.error||typeof result.data?.acknowledged!=='boolean'){close();return;}
     const answer=result.data.acknowledged?await latestReply(profile).catch(()=>null):null;
     if(current!==generation||token!==root.PTHSecureData.token())return;
     if(result.data.academyPending===true)inviteToAcademy(profile,token);
     if(result.data.acknowledged&&(!answer||otherNoticeOpen()||document.querySelector('dialog[open]'))){close();return;}
     mount();dismissed.add(profile.id);setBusy(false);
     if(answer){
      reply=answer;
      dialog.querySelector('.feedback-announcement-eyebrow').textContent='Problemas y mejoras';
      dialog.querySelector('h2').textContent=answer.ref?'¿Nos ayudas a revisar un fallo?':'Tu solicitud está resuelta';
      const copy=dialog.querySelector('#feedback-announcement-copy');
      copy.textContent=answer.text;copy.style.overflowWrap='anywhere';
      dialog.querySelector('[data-announcement-action=open]').textContent=answer.ref?'Responder y adjuntar captura':'Ver mis envíos';
      if(answer.ref){
       copy.style.whiteSpace='pre-line';
       dialog.querySelector('[data-announcement-action=acknowledge]').textContent='Ahora no';
      }
     }
     dialog.querySelector('[role=status]').textContent='';
     dialog.querySelector('[data-announcement-action=later]').hidden=true;
     previousFocus=document.activeElement;dialog.showModal();dialog.querySelector('h2').focus();
    }catch(_){if(current===generation)close();}
   };
   if(otherNoticeOpen()){
    observer=new MutationObserver(()=>{if(!otherNoticeOpen())void ready();});
    observer.observe(document.body,{attributes:true,subtree:true,attributeFilter:['class','hidden','style','open']});
   }else await ready();
  }catch(_){if(current===generation)close();}
 }
 function reset(){
  invitation?.abort();invitation=null;
  close();
 }
 root.addEventListener('storage',event=>{if(event.key===null||event.key==='pth_secure_token')reset();});
 root.addEventListener('pth:session-changed',reset);
 root.addEventListener('pagehide',reset);
 root.addEventListener('pageshow',event=>{if(event.persisted)void show();});
 root.PTHFeedbackAnnouncement={show,close:reset};
})(window);
