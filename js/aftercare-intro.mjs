// Campaign state stays on this device. Never put account details in the shared URL.
const film='/assets/posventa/una-venta.mp4';
const memory=new Set();
export function first(id,kind,mark=false){
 const key='pth_posventa_v1:'+kind+':'+id;
 if(memory.has(key))return false;
 try{
  if(localStorage.getItem(key))return false;
  if(mark)localStorage.setItem(key,'1');
 }catch{}
 if(mark)memory.add(key);
 return true;
}
function modal(title,content,signal){
 if(signal?.aborted||document.querySelector('dialog.pth-film[open]'))return;
 if(!document.getElementById('pth-film-styles')){
  document.head.append(Object.assign(document.createElement('link'),{id:'pth-film-styles',rel:'stylesheet',href:'/css/aftercare-intro.css'}));
 }
 const box=document.createElement('dialog');
 box.className='pth-film';
 box.setAttribute('aria-label',title);
 box.innerHTML='<button type="button" class="pf-close" aria-label="Cerrar" data-close>×</button>'+content;
 const close=()=>box.close();
 signal?.addEventListener('abort',close,{once:true});
 box.onclose=()=>{
  signal?.removeEventListener('abort',close);
  const video=box.querySelector('video');
  if(video){video.pause();video.removeAttribute('src');video.load()}
  box.remove();
 };
 box.addEventListener('click',e=>{if(e.target.closest('[data-close]'))close()});
 document.body.append(box);
 box.showModal();
 return box;
}
export function watch(signal){
 const link='https://paratuhogar.org'+film;
 const share='Una venta, mil oportunidades. Mira cómo atender a tus clientes después de la entrega en Para Tu Hogar. '+link;
 const box=modal('Una venta, mil oportunidades',`
  <div class="pf-player">
   <strong>Posventa · 45 segundos</strong>
   <video controls playsinline preload="none" aria-label="Una venta, mil oportunidades. Vídeo con voz y subtítulos"></video>
   <p role="status" hidden></p>
   <div><a href="${film}" download="Para-Tu-Hogar-Posventa.mp4">Guardar vídeo</a>
   <a target="_blank" rel="noopener noreferrer" href="https://wa.me/?text=${encodeURIComponent(share)}">Compartir por WhatsApp</a></div>
   <small>Material para el equipo de ventas</small>
  </div>`,signal);
 if(!box)return;
 const video=box.querySelector('video'),status=box.querySelector('p');
 video.onerror=()=>{
  if(!box.open)return;
  status.hidden=false;
  status.textContent='No se pudo cargar el vídeo. Comprueba la conexión y vuelve a abrirlo.';
 };
 video.src=film;
 video.play().catch(()=>{}); // Native controls remain available if autoplay is restricted.
}
export function announce(account,current){
 if(!current()||!first(account.id,'aviso'))return;
 const box=modal('Una venta, mil oportunidades',`
  <div class="pf-hero">
   <small>NUEVO EN POSVENTA</small>
   <h2 tabindex="-1">Una venta,<br>mil oportunidades</h2>
   <svg viewBox="0 0 120 102" aria-hidden="true"><g fill="none" stroke="#ffd26e" stroke-width="4" stroke-linecap="round"><path d="M21 19v12m-6-6h12M94 10v10m-5-5h10M108 68v10m-5-5h10"/></g><path d="M14 38Q14 30 23 30H79Q88 30 88 39V73Q88 82 79 82H40L20 96V82Q14 82 14 75Z" fill="white"/><path d="M51 71C16 53 43 34 51 49C59 34 86 53 51 71Z" fill="#007c65"/><circle cx="85" cy="38" r="18" fill="#81f4cd"/><path d="m77 38 6 6 11-13" fill="none" stroke="#123667" stroke-width="4"/></svg>
  </div>
  <div class="pf-body">
   <p>Cuando se confirme una entrega o recogida, verás tu comisión. Aprovecha ese momento para cuidar a tu cliente.</p>
   <ul><li>Agradece la compra por WhatsApp.</li><li>Comparte tu tienda o pide una opinión.</li><li>Programa un recordatorio y resuelve dudas.</li></ul>
   <button class="pf-play" data-play>▶ Ver cómo funciona · 45 s · 1,5 MB</button>
   <button data-explore>Explorar Posventa</button>
   <button data-close>Ahora no</button>
   <small>Vuelve a verlo en Academia → Novedades.</small>
  </div>`,account.campaign.signal);
 if(!box)return;
 box.querySelector('h2').focus({preventScroll:true});
 first(account.id,'aviso',true);
 box.querySelector('[data-play]').onclick=()=>{
  box.close();
  if(current())watch(account.campaign.signal);
 };
 box.querySelector('[data-explore]').onclick=()=>{box.close();if(current())window.openAftercare()};
}
