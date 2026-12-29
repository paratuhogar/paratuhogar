// Campaign state stays on this device.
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
 if(signal?.aborted||document.querySelector('dialog.pth-posventa-intro[open]'))return;
 if(!document.getElementById('pth-posventa-intro-styles')){
  document.head.append(Object.assign(document.createElement('link'),{id:'pth-posventa-intro-styles',rel:'stylesheet',href:'/css/aftercare-intro.css?v=20261229-posventa3'}));
 }
 const box=document.createElement('dialog');
 box.className='pth-posventa-intro';
 box.setAttribute('aria-label',title);
 box.innerHTML='<button type="button" class="pf-close" aria-label="Cerrar" data-close>×</button>'+content;
 const close=()=>box.close();
 signal?.addEventListener('abort',close,{once:true});
 box.onclose=()=>{
  signal?.removeEventListener('abort',close);
  box.remove();
 };
 box.addEventListener('click',e=>{if(e.target.closest('[data-close]'))close()});
 document.body.append(box);
 box.showModal();
 return box;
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
   <button data-explore>Explorar Posventa</button>
   <button data-close>Ahora no</button>
   <small>Accede cuando quieras desde Mi tienda y ventas → Posventa.</small>
  </div>`,account.campaign.signal);
 if(!box)return;
 box.querySelector('h2').focus({preventScroll:true});
 first(account.id,'aviso',true);
 box.querySelector('[data-explore]').onclick=()=>{box.close();if(current())window.openAftercare()};
}
