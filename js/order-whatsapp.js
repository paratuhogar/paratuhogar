/* Read-only recovery for signed-in sellers. Loaded from the existing receipt link. */
(function(root){
 'use strict';
 let current;
 function open(account,confirmed){
  const api=root.PTHCheckoutConfirmation,auth=root.PTHSecureData;
  const token=auth.token(),profile=root.currentUserData;
  const active=()=>!!token&&auth.token()===token&&auth.accountId()===account&&root.currentUserData?.id===account&&
   Number(auth.expiresAt())>Date.now()&&!auth.hasPendingPrivatePurge?.(account);
  if(!active())return;
  current?.close();
  const items=api.recent(account),child=!!profile.parent_id;
  const seen=new Set(items.flatMap(item=>item.receipts.map(r=>r.reference)));
  for(const row of confirmed.slice().reverse()){
   if(row.owner!==account||!row.receipts.every(r=>r.reference&&!seen.has(r.reference)))continue;
   items.push({table:child?'pedidos_subgestores':'pedidos',savedAt:row.createdAt,receipts:row.receipts});
   row.receipts.forEach(r=>seen.add(r.reference));
  }
  const dialog=current=document.createElement('dialog');
  dialog.id='pth-resend';dialog.setAttribute('aria-labelledby','rw-heading');
  dialog.innerHTML='<style>'+
   '#pth-resend{position:fixed;margin:auto;padding:0;width:min(94vw,460px);max-width:96vw;max-height:90vh;max-height:90dvh;overflow:auto;background:#fff;color:#132d4c;border:0;border-radius:20px;box-shadow:0 24px 90px #081c4055;font:600 15px/1.5 Manrope,system-ui,sans-serif}'+
   '#pth-resend::backdrop{background:#071933a8}#pth-resend header{display:flex;align-items:center;justify-content:space-between;gap:8px;padding:12px 16px;background:#194886;color:white}'+
   '#pth-resend h2{font-weight:800;font-size:18px}#pth-resend section{padding:18px}#pth-resend p{margin:0 0 12px;overflow-wrap:anywhere}'+
   '#pth-resend button{font:inherit;font-weight:750;min-height:44px;border-radius:11px;padding:8px 12px;cursor:pointer}#pth-resend [data-close]{background:#ffffff22;color:white}'+
   '#pth-resend section button,#pth-resend input{width:100%;background:#eff5fc;color:#174681;border:1px solid #ceddf0;border-radius:11px;padding:12px;margin:0 0 8px;text-align:left;overflow-wrap:anywhere}'+
   '#pth-resend small{display:block;font-size:13px;font-weight:500}#pth-resend [data-send]{text-align:center;background:#037355;color:white}#pth-resend [hidden]{display:none!important}'+
   'html.dark #pth-resend{background:#12243b;color:#e9f2ff}html.dark #pth-resend :is(input,section button:not([data-send])){color:#e0eeff;background:#1c3452;border-color:#456484}'+
   '</style><header><h2 id="rw-heading">Reenviar por WhatsApp</h2><button data-close aria-label="Cerrar">✕</button></header>'+
   '<section><p>El pedido ya está registrado. Solo se abrirá el mensaje para enviarlo por WhatsApp.</p>'+
   '<div data-choose><input type="search" placeholder="Buscar por número de pedido" aria-label="Número de pedido"><div data-list></div></div>'+
   '<p role="status"></p><button data-send hidden>Abrir WhatsApp</button><button data-back hidden>Elegir otro pedido</button>'+
   '<small>Pedidos confirmados en este dispositivo. Para otros pedidos, ve a Mi dashboard → Mis pedidos → Opciones.</small></section>';
  const $=s=>dialog.querySelector(s),status=$('[role=status]'),choose=$('[data-choose]'),send=$('[data-send]'),back=$('[data-back]');
  let revision=0;
  function reset(){
   revision++;send.onclick=null;send.hidden=back.hidden=true;choose.hidden=false;status.textContent='';
  }
  async function select(item){
   if(!active())return dialog.close();
   const version=++revision;
   const code=item.receipts.map(r=>'#'+r.reference).join(' · ');
   choose.hidden=true;back.hidden=false;status.textContent='Preparando '+code+'…';
   try{
    const {phone,message}=await api.prepareResend(item,account);
    if(!active()||!dialog.open||version!==revision)return;
    const target=child?'tu comercial principal':'el almacén';
    status.textContent='Pedido '+code+' para '+target+' (+'+phone+'). Revisa el chat y pulsa Enviar en WhatsApp.';
    send.hidden=false;send.focus();
    send.onclick=()=>{
     if(!active()||!dialog.open||version!==revision)return dialog.close();
     root.open('https://api.whatsapp.com/send?phone='+phone+'&text='+encodeURIComponent(message),'_blank','noopener,noreferrer');
     status.textContent='Si WhatsApp no se abrió, puedes volver a intentarlo. Si ya lo enviaste, cierra esta ventana.';
    };
   }catch(_){
    if(!active())return dialog.close();
    if(dialog.open&&version===revision)status.textContent='No pudimos recuperar '+code+'. Revisa tu conexión y vuelve a elegir el pedido. No lo registres otra vez.';
   }
  }
  function list(){
   const term=$('input').value.replace(/^#/,'').trim().toLowerCase();
   const host=$('[data-list]');host.replaceChildren();
   const matches=items.filter(item=>item.receipts.some(r=>r.reference.toLowerCase().includes(term)));
   for(const item of matches){
    const button=document.createElement('button'),detail=document.createElement('small');
    button.textContent=item.receipts.map(r=>'#'+r.reference).join(' · ');
    detail.textContent=new Date(item.savedAt).toLocaleString('es',{day:'numeric',month:'short',year:'numeric',hour:'2-digit',minute:'2-digit'});
    button.append(detail);button.onclick=()=>select(item);host.append(button);
   }
   status.textContent=matches.length?'':'No hay coincidencias en este dispositivo.';
  }
  const check=()=>{if(!active())dialog.close()};
  const events=['pth:session-changed','storage','focus','pageshow'];
  const timer=setInterval(check,1500);
  for(const e of events)root.addEventListener(e,check);
  dialog.onclose=()=>{
   clearInterval(timer);for(const e of events)root.removeEventListener(e,check);
   reset();dialog.remove();if(current===dialog)current=null;
  };
  $('[data-close]').onclick=()=>dialog.close();back.onclick=()=>{reset();list()};$('input').oninput=list;
  document.body.append(dialog);list();dialog.showModal();
 }
 root.PTHOrderWhatsApp={open};
})(window);
