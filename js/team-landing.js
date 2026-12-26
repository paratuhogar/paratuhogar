'use strict';
(()=>{
 const byId=id=>document.getElementById(id);
 const owner=window.PTHGestorInvitation?.current();
 const registrations=document.querySelectorAll('.register-link');
 const notice=byId('notice');
 const trial=byId('trial-name');
 const dialog=document.querySelector('dialog');
 byId('customize').onclick=()=>dialog.showModal();
 dialog.querySelector('form').onsubmit=()=>{
  const name=trial.value.trim()||'Mi tienda';
  byId('trial-person').textContent=name;
  document.querySelector('.screen').dataset.design=byId('trial-style').selectedIndex;
  byId('customize').firstChild.textContent=trial.value.trim()?'Cambiar mi tienda ':'Probar con mi nombre ';
  byId('customize').setAttribute('aria-label',name+'. '+byId('customize').textContent);
 };
 const amount=byId('unit'),qty=byId('units'),total=byId('estimate');
 amount.oninput=qty.oninput=()=>{
  const value=amount.value.trim().replace(',','.');
  const valid=/^\d{1,6}(\.\d{1,2})?$/.test(value)&&Number(value)<=100000&&qty.value&&qty.validity.valid;
  total.textContent=!value?'— USD':valid?(Number(value)*qty.valueAsNumber).toFixed(2)+' USD':'Revisa las cantidades';
 };
 function message(text){
  notice.textContent=text;
  notice.hidden=false;
 }
 if(!owner){
  message('Abre el enlace que te envió tu comercial para solicitar acceso a su equipo.');
  for(const link of registrations){link.textContent='Ver catálogo';link.href='index.html';}
  return;
 }
 const src=new URLSearchParams(location.search).get('canal');
 const channel=/^(estado|facebook|directo|grupo\d{0,3}|telegram|clasificados|seguimiento|reactivar|pagina|qr)(?:-[1-8]-[1-4])?$/.test(src)?src:'pagina';
 try{sessionStorage.setItem('pth-channel:'+owner,channel);}catch{}
 for(const link of registrations)link.href='index.html?registro=comercial';
 PTHGestorInvitation.carry(document);
 async function verify(){
  let profile;
  try{
   profile=await PTHGestorInvitation.verify(PTHSecureData.publicInvitationClient);
  }catch{
   message('No pudimos comprobar tu invitación. Revisa la conexión o pide otro enlace a tu comercial. Al registrarte volveremos a comprobarlo.');
   return;
  }
  byId('host').textContent=(profile.nombre_publico||profile.nombre)+' te invita a su equipo';
  const tel=String(profile.telefono||'').replace(/\D/g,'');
  if(/^\d{8,15}$/.test(tel)){
   const link=byId('contact');
   link.href='https://wa.me/'+(tel.length===8?'53':'')+tel+'?text='+encodeURIComponent('Hola, me interesa vender con Para Tu Hogar. ¿Cómo se acuerdan las comisiones y las fechas de pago?');
   link.removeAttribute('aria-hidden');
  }
  const key='pth-visit:'+owner+':'+channel;
  try{
   if(sessionStorage.getItem(key))return;
   const result=await PTHSecureData.team({operation:'visit',owner,channel});
   if(!result.error)sessionStorage.setItem(key,'1');
  }catch{/* El recuento es opcional. */}
 }
 verify();
 // Defer the existing public reviews until the visitor reaches the calculator.
 if('IntersectionObserver' in window){
  const observer=new IntersectionObserver(async entries=>{
   if(!entries.some(entry=>entry.isIntersecting))return;
   observer.disconnect();
   try{
    const {api,photo}=await import('./sales-api.mjs');
    const {reviews}=await api('stories');
    for(const item of reviews){
     if(/gestor/i.test(item.alias+' '+item.quote))continue;
     const review=document.createElement('article'),name=document.createElement('h3'),quote=document.createElement('p');
     name.textContent=item.alias;quote.textContent=item.quote;
     review.append(name,quote);document.querySelector('.reviews').append(review);
     byId('stories').hidden=false;
     if(item.photo){
      const box=document.createElement('div');review.prepend(box);
      api('image',{id:item.id}).then(url=>photo(box,url)).catch(()=>{});
     }
    }
   }catch{/* Sin reseñas públicas disponibles. */}
  });
  observer.observe(byId('comision'));
 }
})();
