import {canTest,canRequest} from '../supabase/functions/secure-data/service-model.mjs?v=20261213-6';

const auth=window.PTHSecureData,host=document.querySelector('#app'),account=document.querySelector('#account');
const navigation=document.getElementById('navigation');
const paths={
  user:'M20 21v-2a5 5 0 00-5-5H9a5 5 0 00-5 5v2M16 7a4 4 0 11-8 0 4 4 0 018 0',
  lock:'M5 10h14v11H5zM8 10V7a4 4 0 018 0v3m-4 4v3',
  eye:'M2 12q10-16 20 0-10 16-20 0M15 12a3 3 0 11-6 0 3 3 0 016 0',
  exit:'M9 3H4v18h5m0-9h12m-5-5 5 5-5 5',
  arrow:'M4 12h16m-6-6 6 6-6 6',
  home:'M3 12 12 3l9 9m-16-1v10h5v-6h4v6h5V11',
  check:'M5 12l4 4 10-10',
  add:'M5 12h14M12 5v14',
  remove:'M5 12h14',
  receipt:'M5 3h14v18l-3.5-2L12 21l-3.5-2L5 21zM9 8h6m-6 4h6',
  list:'M8 5H5v16h14V5h-3M9 3h6v4H9zM9 12h6m-6 4h4',
  settings:'M3 7h5m4 0h9M3 17h9m4 0h5M12 7a2 2 0 11-4 0 2 2 0 014 0m4 10a2 2 0 11-4 0 2 2 0 014 0',
  reset:'M3 4v6h6M4 10a8.5 8.5 0 118 11 9 9 0 01-8-5',
  info:'M22 12a10 10 0 11-20 0 10 10 0 0120 0M12 16v-5m0-4v.5',
  search:'M17 10a7 7 0 11-14 0 7 7 0 0114 0m-2 5 6 6',
  up:'M6 15l6-6 6 6',
  next:'M9 6l6 6-6 6',
  back:'M20 12H4m6-6-6 6 6 6',
  pin:'M12 22S4 14 4 10a8 8 0 1116 0c0 4-8 12-8 12zm3-12a3 3 0 11-6 0 3 3 0 016 0',
  calendar:'M3 6h18v15H3zM3 10h18M7 3v5m10-5v5',
  clock:'M22 12a10 10 0 11-20 0 10 10 0 0120 0M12 6v6l4 2',
  close:'M5 5l14 14M5 19 19 5',
  grid:'M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zm11 0h7v7h-7z'
};
const icon=key=>`<svg class="ico" viewBox="0 0 24 24" aria-hidden="true"><path d="${paths[key]}"/></svg>`;
const local=location.hostname==='127.0.0.1';
const denied=local?'Prueba reservada a administración.':'Esta cuenta no tiene acceso a los servicios.';
const badge=document.querySelector('.badge');
const roleFor=profile=>canTest(profile)?(local?'demo':location.hash==='#gestion'?'manage':'settings'):
  !local&&canRequest(profile)?'seller':null;
let currentMode;
let epoch=0,currentToken=null,unmount;
function clear(){
  unmount?.();unmount=null;
  badge.textContent=local?'Prueba':'Servicios';
  epoch++;currentToken=null;account.replaceChildren();host.replaceChildren();navigation.replaceChildren();
  host.hidden=navigation.hidden=account.hidden=false;
}
function signedOut(message=''){
  clear();
  host.innerHTML=`<div class="entry">
    <img class="entry-image" src="assets/services/home.webp" alt="" width="2172" height="724">
    <section class="access">
      <div class="eyebrow">${icon('lock')} ${local?'Solo administración':'Zona de gestores'}</div>
      <h1>Servicios para <span>tu hogar.</span></h1>
      <p>Entra con tu cuenta de ParaTuHogar para acceder a los servicios.</p>
      <form autocomplete="on" method="post">
        <div><label for="login-name">Teléfono o usuario</label><div class="login-field">${icon('user')}<input id="login-name" name="username" required autocomplete="username" maxlength="200" placeholder="Tu número o nombre de usuario"></div></div>
        <div><label for="login-pass">Contraseña</label><div class="login-field">${icon('lock')}<input id="login-pass" name="password" required autocomplete="current-password" type="password" maxlength="512" placeholder="Tu contraseña">
        <button type="button" aria-label="Mostrar contraseña" id="reveal">${icon('eye')}</button></div></div>
        <div class="error" role="alert"></div>
        <button class="primary" type="submit">Entrar ${icon('arrow')}</button>
      </form>
      <p class="note">${icon('info')} ${local?'Prueba local. Usa datos ficticios. Los pedidos se borran al detener el servidor.':'Acceso para gestores y administradores con una cuenta activa.'}</p>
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
  if(!profile)return signedOut();
  const mode=roleFor(profile);
  if(!mode){
    if(local)void auth.logout();
    return signedOut(denied);
  }
  const scope=++epoch,token=auth.token();
  currentMode=mode;
  currentToken=token;
  const active=()=>scope===epoch&&token===auth.token()&&!!token;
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
      mode==='seller'?await request({operation:'portal'}):{};
    if(mode==='settings')Object.assign(config,await request({operation:'publication'}));
    if(!active())return;
    const {mount}=await import('./service-ui.mjs?v=20261213-6');
    if(!active())return;
    account.innerHTML=`<span class="avatar"></span><span class="identity"></span>${local?
      '<button aria-label="Cerrar sesión" title="Cerrar sesión">'+icon('exit')+'</button>':
      '<a href="index.html" aria-label="Volver al panel" title="Volver al panel">'+icon('home')+'</a>'}`;
    account.querySelector('.avatar').textContent=String(profile.nombre).trim().split(/\s+/).slice(0,2).map(word=>word[0]).join('').toUpperCase();
    account.querySelector('.identity').textContent=profile.nombre;
    if(local)account.querySelector('button').onclick=()=>{signedOut();void auth.logout();};
    const root=document.createElement('div');
    host.replaceChildren(root);
    badge.textContent={demo:'Prueba',settings:'Ajustes',seller:'Gestor',manage:'Gestión'}[mode];
    unmount=mount(root,{request,config,local,mode,navigation,icon});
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
  if(currentToken&&auth.token()!==currentToken)signedOut('La sesión cambió. Vuelve a entrar.');
});
window.addEventListener('pagehide',clear);
window.addEventListener('pageshow',e=>{if(e.persisted)void start();});
window.addEventListener('offline',()=>unavailable('Vuelve a conectarte para comprobar tu cuenta.'));
document.addEventListener('visibilitychange',async()=>{
  if(!currentToken)return;
  host.hidden=navigation.hidden=account.hidden=true;
  if(document.hidden)return;
  const scope=epoch;
  try{
    const profile=await auth.refresh();
    if(scope===epoch&&roleFor(profile)!==currentMode)signedOut(denied);
    else if(scope===epoch&&currentMode==='seller'&&host.querySelector('.locked-services')){
      const {data}=await auth.servicePilot({operation:'portal'});
      if(scope===epoch&&Object.keys(data?.published||{}).length)location.reload();
    }
  }catch(error){if(scope===epoch)unavailable(error.message);}
  finally{if(!document.hidden)host.hidden=navigation.hidden=account.hidden=false;}
});
void start();
