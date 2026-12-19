/* Private offer preferences. Loaded only for sales actions and Magic Studio. */
(function(root){
 'use strict';
 const empty={channel:'',group:'',invite:'off',signature:'',format:'card',tone:'detail'};
 const labels={off:'Sin invitación',group:'Mi grupo',channel:'Mi canal',both:'Grupo y canal'};
 function cleanLink(input,kind){
  const value=String(input||'').trim();
  if(!value)return '';
  const pattern=kind==='group'?/^https:\/\/chat\.whatsapp\.com\/[a-z0-9_-]{8,128}$/i:/^https:\/\/(?:www\.)?whatsapp\.com\/channel\/[a-z0-9_-]{8,128}$/i;
  const base=value.split(/[?#]/)[0].replace(/\/$/,'');
  return pattern.test(base)?base:null;
 }
 function choices(select,prefs,choice=prefs.invite){
  const keys=['off'];
  if(prefs.group)keys.push('group');
  if(prefs.channel)keys.push('channel');
  if(keys.length===3)keys.push('both');
  select.replaceChildren(...keys.map(k=>new Option(labels[k],k)));
  select.value=keys.includes(choice)?choice:'off';
 }
 function sign(body,settings,choice=settings?.invite){
  const p=settings||empty, lines=[body.trim(),p.signature];
  if((choice==='group'||choice==='both')&&cleanLink(p.group,'group'))lines.push('Únete a mi grupo de clientes 👇\n'+cleanLink(p.group,'group'));
  if((choice==='channel'||choice==='both')&&cleanLink(p.channel,'channel'))lines.push('Sigue mi canal para recibir ofertas 👇\n'+cleanLink(p.channel,'channel'));
  return lines.filter(Boolean).join('\n\n');
 }
 const valid=(account,token)=>token&&root.PTHSecureData?.token()===token&&
  (!root.PTHSecureData.accountId?.()||root.PTHSecureData.accountId()===account);
 async function request(account,action,extra={},token=root.PTHSecureData.token()){
  if(!account||!valid(account,token))throw Error('La sesión cambió.');
  const response=await fetch('https://ljqwaovevfatkiigirhf.supabase.co/functions/v1/studio-library',{
   method:'POST',redirect:'error',cache:'no-store',signal:AbortSignal.timeout(12000),
   headers:{Authorization:'Bearer '+token,'Content-Type':'application/json'},
   body:JSON.stringify({...extra,action,account})
  });
  if(!response.ok)throw Object.assign(Error(response.status===409?'Tu cuenta cambió en otra ventana. Vuelve a cargar antes de guardar.':'No se pudo consultar tu cuenta.'),{status:response.status});
  const result=await response.json();
  if(!valid(account,token)||!Number.isSafeInteger(result?.revision))throw Error('No se pudo verificar la cuenta.');
  return {...result,preferences:{...empty,...result.preferences}};
 }
 async function profile(form,owner,active,lock){
  if(form.dataset.loading)return;
  form.dataset.loading='1';
  form.innerHTML='<p role="status" style="padding:16px">Consultando tu cuenta…</p>';
  const reload=()=>{delete form.dataset.loading;profile(form,owner,active,lock)};
  let data;
  try{data=await request(owner.id,'preferences',{},owner.token)}
  catch{
   if(!active())return;
   form.innerHTML='<p role="status" style="padding:16px">No se pudieron cargar tus preferencias.</p><footer><button type="button">Reintentar</button></footer>';
   form.querySelector('button').onclick=reload;return;
  }
  if(!active())return;
  form.innerHTML='<fieldset class="sp-edit"><p>Los enlaces son opcionales. Quien reciba la oferta podrá compartirlos con otras personas.</p>'+
   '<label>Grupo de clientes<input name="group" type="url" autocomplete="off" maxlength="512" placeholder="https://chat.whatsapp.com/…"></label>'+
   '<label>Canal de WhatsApp<input name="channel" type="url" autocomplete="off" maxlength="512" placeholder="https://whatsapp.com/channel/…"></label>'+
   '<label>Invitación en mis ofertas<select name="invite"></select></label>'+
   '<label>Firma comercial<input name="signature" maxlength="120" placeholder="Ej. Escríbeme para coordinar la entrega"></label>'+
   '<label>Al tocar WhatsApp<select name="format"><option value="card">Tarjeta + texto</option><option value="text">Solo texto</option><option value="story">Story rápida</option></select></label>'+
   '<label>Estilo del mensaje<select name="tone"><option value="short">Breve</option><option value="detail">Detallado</option><option value="promo">Promocional</option></select></label>'+
   '<p>Elige tus diseños en Magic Studio o al compartir. Estas preferencias se aplican a ofertas, sin modificar recibos ni pedidos.</p></fieldset>'+
   '<footer><p role="status"></p><button type="button" hidden>Recargar</button><button type="submit">Guardar en mi cuenta</button></footer>';
  const f=form.elements,status=form.querySelector('[role=status]'),retry=form.querySelector('[type=button]'),submit=form.querySelector('[type=submit]');
  const read=()=>Object.fromEntries(Object.keys(empty).map(k=>[k,k==='group'||k==='channel'?cleanLink(f[k].value,k):f[k].value.trim()]));
  const populate=()=>{choices(f.invite,data.preferences);for(const key of Object.keys(empty))f[key].value=data.preferences[key]};
  populate();retry.onclick=reload;
  form.oninput=e=>{
   status.textContent='';
   if(['group','channel'].includes(e.target.name)){
    e.target.setCustomValidity('');choices(f.invite,read(),f.invite.value);
   }
  };
  form.onsubmit=async e=>{
   e.preventDefault();if(!active()||submit.disabled)return;
   const preferences=read();
   for(const key of ['group','channel'])if(preferences[key]===null){
    f[key].setCustomValidity(key==='group'?'Pega la invitación de chat.whatsapp.com.':'Pega un enlace de whatsapp.com/channel/.');f[key].reportValidity();return;
   }
   if(/[<>\u0000-\u001f\u202a-\u202e\u2066-\u2069]/.test(preferences.signature)){status.textContent='Revisa los símbolos de la firma.';return;}
   lock(true);form.querySelector('fieldset').disabled=submit.disabled=true;status.textContent='Guardando…';
   try{
    const res=await request(owner.id,'savePreferences',{revision:data.revision,preferences},owner.token);
    if(!active())return;
    if(!res.saved)throw Error();
    data={revision:res.revision,preferences};populate();status.textContent='Guardado en tu cuenta.';
   }catch(err){
    retry.hidden=err.status!==409;
    status.textContent=err.status===409?err.message:'No se guardó. Revisa tu conexión e inténtalo de nuevo.';
   }finally{if(active()){lock(false);form.querySelector('fieldset').disabled=submit.disabled=false}}
  };
 }
 root.PTHOffers={empty,profile,request,choices,sign,cleanLink};
})(window);
