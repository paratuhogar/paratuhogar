import {$,api,esc,valid,money,panel,copy,whatsapp,photo,shortStore} from './sales-api.mjs';
export async function action(btn,{owner,items,proposal,accept,track,active}){
 const mode=btn.dataset.intent;
 if(mode==='reviews'){$('#store-voices')?.scrollIntoView({block:'center'});return}
 const box=panel('Para Tu Hogar');box.id='store-dialog';
 const show=(title,html)=>{
  box.innerHTML='<header><h2>'+esc(title)+'</h2><button aria-label="Cerrar">✕</button></header><main>'+html+'<p role="status"></p></main>';
  $('header button',box).onclick=()=>box.close();
 };
 if(btn.dataset.proof){
  show('Compra verificada','<div class="sh-proof">Cargando imagen…</div>');
  try{photo($('.sh-proof',box),await api('image',{id:btn.dataset.proof,owner}))}catch{$('.sh-proof',box).textContent='Esta imagen ya no está disponible.'}
 }else if(mode==='interest'){
  const product=btn.dataset.wait?selectedProduct:null;
  const waiting=productosRaw.filter(p=>!valid(p));
  show(product?'Avísame cuando vuelva':'¿Qué equipo buscas?','<form><label>Equipo o modelo *<input name="model" maxlength="160" required minlength="3" value="'+esc(product?.nombre||'')+'"></label><label>Tu WhatsApp *<input type="tel" name="phone" maxlength="22" required></label><label class="check"><input type="checkbox" required>Autorizo a '+(owner?'mi comercial':'Para Tu Hogar')+' a contactarme solo por esta consulta. La solicitud quedará disponible hasta 30 días.</label><button class="primary">Solicitar ayuda</button></form>');
  if(!product&&waiting.length){
   const f=$('form',box);
   f.insertAdjacentHTML('afterbegin','<label>Avísame cuando vuelva<select name="waiting"><option value="">Otro equipo</option>'+waiting.map(p=>'<option value="'+esc(p.id)+'">'+esc(p.nombre)+'</option>').join('')+'</select></label>');
   f.waiting.onchange=()=>{f.model.value=productosRaw.find(p=>String(p.id)===f.waiting.value)?.nombre||'';f.model.readOnly=!!f.waiting.value};
  }
  $('form',box).onsubmit=async e=>{
   e.preventDefault();const f=e.target;$('.primary',f).disabled=true;
   try{await api('interest',{owner,request:f.model.value,phone:f.phone.value,permission:true,product:product?String(product.id):f.waiting?.value||undefined});
    show('Solicitud recibida','<p>Tu consulta queda pendiente de atención. No has realizado un pedido.</p>')}
   catch(error){$('.primary',f).disabled=false;$('[role=status]',box).textContent=error.message}
  };
 }else if(mode==='recommend'||mode==='share-product'){
  const product=mode==='share-product'?productosRaw.find(p=>String(p.id)===btn.dataset.product):null;
  const title=product?'Compartir producto':'Compartir tienda';
  const ready=()=>{
   if(!box.open)return false;
   if(!active()||(mode==='share-product'&&!product)){box.close();return false}
   return true;
  };
  async function prepare(){
   if(!ready())return;
   show(title,'<p>Preparando enlace…</p>');
   let url;
   try{
    if(product){
     const target=new URL(getPermanentProductUrl(product),'https://paratuhogar.org').href;
     url=owner?await PTHShortLinks.shorten(PTHAffiliate.link(target,{id:owner}),{expectedRef:owner}):target;
    }else url=owner?await shortStore({id:owner},{aftercare:PTHAffiliate.aftercare?.()&&PTHAffiliate.checkoutReference()===owner}):location.origin+'/';
   }
   catch{
    if(!ready())return;
    show('No se pudo preparar el enlace','<button class="primary">Reintentar</button>');
    $('.primary',box).onclick=prepare;return;
   }
   if(!ready())return;
   const name=product?product.nombre+' · Para Tu Hogar':'Te recomiendo *Para Tu Hogar*. Puedes consultar los equipos y pagar al recibir.';
   const text=name+'\n'+url;
   show(title,'<p>'+esc(text)+'</p><button class="primary">Compartir por WhatsApp</button><button class="link">Copiar enlace</button><button class="copy">Copiar mensaje</button>'+
    (navigator.share?'<button class="native">Compartir en otra aplicación</button>':''));
   $('.primary',box).onclick=()=>{if(ready()){track('recommend',product);whatsapp(text)}};
   for(const [selector,value] of [['.link',url],['.copy',text]]){
    $(selector,box).onclick=async()=>{if(ready()){await copy(value);$('[role=status]',box).textContent=selector==='.link'?'Enlace copiado':'Mensaje copiado'}};
   }
   if(navigator.share)$('.native',box).onclick=async()=>{
    if(!ready())return;
    try{await navigator.share({title:product?.nombre||'Para Tu Hogar',text:name,url})}
    catch(error){if(error.name!=='AbortError')$('[role=status]',box).textContent='Puedes copiar el enlace y pegarlo en otra aplicación.'}
   };
  }
  await prepare();
 }else if(mode==='quote'){
  show('Revisar cotización','<p>Preparando tu propuesta…</p>');
  try{
   const {review}=await import('./quote-review.mjs');
   if(active()&&box.open)review(box,proposal,active,accept);
  }catch{
   if(box.open)show('Revisar cotización','<p>No pudimos abrir la propuesta. Comprueba tu conexión y vuelve a intentarlo.</p>');
  }
 }
}
