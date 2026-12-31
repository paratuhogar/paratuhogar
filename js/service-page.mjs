import {icon,serviceTitle} from './service-icons.mjs?v=20261222-marca1';
import {canTest,canRequest} from '../supabase/functions/secure-data/service-model.mjs?v=20261215-clima1';

const auth=window.PTHSecureData,host=document.querySelector('#app'),account=document.querySelector('#account');
const navigation=document.getElementById('navigation');
const local=location.hostname==='127.0.0.1';
const denied=local?'Prueba reservada a administración.':'Esta cuenta no tiene acceso a los servicios.';
const badge=document.querySelector('.badge');
const roleFor=profile=>canTest(profile)?(local?'demo':['#gestion','#cliente'].includes(location.hash)?'seller':'settings'):
  !local&&canRequest(profile)?'seller':null;
let currentMode;
let epoch=0,currentToken=null,unmount;
function clear(){
  unmount?.();unmount=null;
  badge.textContent=local?'Prueba':'Servicios';
  epoch++;currentToken=null;currentMode=null;account.replaceChildren();host.replaceChildren();navigation.replaceChildren();
  host.inert=navigation.inert=account.inert=false;
}
function signedOut(message=''){
  clear();
  host.innerHTML=`<div class="entry">
    <img class="entry-image" src="assets/services/home.webp" alt="" width="2172" height="724">
    <section class="access">
      <div class="eyebrow">${icon('lock')} ${local?'Solo administración':'Zona de comerciales'}</div>
      ${serviceTitle}
      <p>Entra con tu cuenta de ParaTuHogar para acceder a los servicios.</p>
      <form autocomplete="on" method="post">
        <div><label for="login-name">Teléfono o usuario</label><div class="login-field">${icon('user')}<input id="login-name" name="username" required autocomplete="username" maxlength="200" placeholder="Tu número o nombre de usuario"></div></div>
        <div><label for="login-pass">Contraseña</label><div class="login-field">${icon('lock')}<input id="login-pass" name="password" required autocomplete="current-password" type="password" maxlength="512" placeholder="Tu contraseña">
        <button type="button" aria-label="Mostrar contraseña" id="reveal">${icon('eye')}</button></div></div>
        <div class="error" role="alert"></div>
        <button class="primary" type="submit">Entrar ${icon('arrow')}</button>
      </form>
      <p class="note">${icon('info')} ${local?'Prueba local. Usa datos ficticios. Los pedidos se borran al detener el servidor.':'Acceso para comerciales y administradores con una cuenta activa.'}</p>
    </section></div>`;
  const form=host.querySelector('form'),error=form.querySelector('.error');
  const reveal=form.querySelector('#reveal'),password=form.elements.password,submit=form.querySelector('[type=submit]');
  function showPassword(show){
    password.type=show?'text':'password';
    reveal.setAttribute('aria-label',show?'Ocultar contraseña':'Mostrar contraseña');
    reveal.classList.toggle('revealed',show);
  }
  reveal.onclick=()=>showPassword(password.type==='password');
  error.textContent=message;
  form.onsubmit=async e=>{
    e.preventDefault();
    const scope=epoch;
    if(form.inert)return;
    form.inert=true;error.textContent='';showPassword(false);submit.textContent='Verificando la cuenta…';
    try{
      const profile=await auth.login(form.elements.username.value,form.elements.password.value);
      if(epoch===scope)await open(profile);
    }catch(err){if(epoch===scope)error.textContent=err.message;}
    finally{password.value='';form.inert=false;submit.innerHTML='Entrar '+icon('arrow');}
  };
}
async function open(profile){
  const customer=!local&&!profile&&location.hash==='#cliente';
  if(!customer&&!profile)return signedOut();
  const mode=customer?'customer':roleFor(profile);
  if(!mode){
    if(local)void auth.logout();
    return signedOut(denied);
  }
  const scope=++epoch,token=auth.token();
  currentMode=mode;
  currentToken=token;
  const active=()=>scope===epoch&&token===auth.token()&&(customer||!!token);
  async function request(body){
    if(!active())throw Error('La sesión cambió.');
    const {data,error}=await auth.servicePilot(body);
    if(!active())throw Error('La sesión cambió.');
    if(error){
      if([401,403].includes(error.status)||error.code==='SESSION_CHANGED')signedOut(denied);
      throw Object.assign(Error(error.message),{status:error.status});
    }
    return data;
  }
  host.innerHTML='<p role="status">Cargando servicios…</p>';
  try{
    const config=mode==='demo'||mode==='settings'?await request({operation:'config'}):
      await request(customer?{operation:'public_catalog'}:{operation:'portal',includeZones:true});
    if(mode==='settings')Object.assign(config,await request({operation:'publication'}));
    if(!active())return;
    const {mount}=await import('./service-ui.mjs?v=20261231-ayuda1');
    if(!active())return;
    let guide;
    if(customer){
      account.innerHTML='<a href="index.html" aria-label="Volver a la tienda" title="Volver a la tienda">'+icon('home')+'</a>';
    }else{
      account.innerHTML=`<span class="avatar"></span><span class="identity"></span>${local?
        '<button aria-label="Cerrar sesión" title="Cerrar sesión">'+icon('exit')+'</button>':
        '<a href="index.html" aria-label="Volver al panel" title="Volver al panel">'+icon('home')+'</a>'}`;
      account.querySelector('.avatar').textContent=String(profile.nombre).trim().split(/\s+/).slice(0,2).map(word=>word[0]).join('').toUpperCase();
      account.querySelector('.identity').textContent=profile.nombre;
      if(mode==='seller'){
        const help=document.createElement('button');help.type='button';help.textContent='?';
        help.setAttribute('aria-label','Ayuda de servicios');help.setAttribute('aria-haspopup','dialog');
        guide=async(trigger,contextStep)=>{
          const current=()=>active()&&auth.accountId()===profile.id?profile.id:null;
          if(!current())return;
          try{await (await import('./academy.mjs?v=20261231-ayuda1')).open({id:profile.id,current,trigger,scope:'servicios',focus:'servicios',contextStep})}
          catch{if(active())alert('No pudimos abrir la guía. Revisa tu conexión.')}
        };
        help.onclick=()=>guide(help);
        account.prepend(help);
      }
      if(local)account.querySelector('button').onclick=()=>{signedOut();void auth.logout();};
    }
    const root=document.createElement('div');
    host.replaceChildren(root);
    badge.textContent={demo:'Prueba',settings:'Ajustes',seller:'Comercial',customer:'Cliente'}[mode];
    unmount=mount(root,{request,config,local,mode,navigation,active,guide,sellerPhone:mode==='seller'?profile.telefono:null});
    if(customer){
      const ref=new URLSearchParams(location.search).get('ref');
      if(/^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/i.test(ref)){
        // Resolve only the public profile. Never use a phone from the query string.
        auth.publicSeller(ref).then(({data,error})=>{
          if(!active()||error||!data?.telefono)return;
          let phone=String(data.telefono).replace(/\D/g,'');
          if(phone.length===8)phone='53'+phone;
          if(!/^\d{9,15}$/.test(phone))return;
          account.querySelector('a').href='index.html?ref='+encodeURIComponent(ref);
          unmount.setAdvisor({name:data.name,phone});
        }).catch(()=>{ /* The public catalogue is independent of the optional contact. */ });
      }
    }
  }catch(error){
    if(active())unavailable(error.message);
  }
}
function unavailable(message){
  clear();
  host.innerHTML='<section class="access panel"><h1>Acceso pendiente</h1><p role="alert"></p><button class="primary">Volver a comprobar</button></section>';
  host.querySelector('p').textContent=message;
  host.querySelector('button').onclick=()=>location.reload();
}
async function start(){
  const scope=epoch;
  try{
    const profile=await auth.refresh();
    if(scope===epoch)await open(profile);
  }catch(error){if(scope===epoch)auth.token()?unavailable(error.message):signedOut(error.message);}
}
window.addEventListener('pth:session-changed',()=>{
  if(currentToken)signedOut('La sesión cambió. Vuelve a entrar.');
});
window.addEventListener('storage',()=>{
  if(currentMode==='customer'&&auth.token()){clear();void start();return;}
  if(currentToken&&auth.token()!==currentToken)signedOut('La sesión cambió. Vuelve a entrar.');
});
window.addEventListener('pagehide',clear);
window.addEventListener('pageshow',e=>{if(e.persisted)void start();});
window.addEventListener('offline',()=>unavailable('Vuelve a conectarte para comprobar tu cuenta.'));
document.addEventListener('visibilitychange',async()=>{
  if(currentMode==='customer'&&!document.hidden){await unmount?.refreshPortal?.();return;}
  if(!currentToken)return;
  host.inert=navigation.inert=account.inert=true;
  if(document.hidden)return;
  const scope=epoch;
  try{
    const profile=await auth.refresh();
    if(scope===epoch&&roleFor(profile)!==currentMode)signedOut(denied);
    else if(scope===epoch)await unmount?.refreshPortal?.();
  }catch(error){if(scope===epoch)unavailable(error.message);}
  finally{if(!document.hidden&&scope===epoch)host.inert=navigation.inert=account.inert=false;}
});
void start();
