import {$,api,esc,valid,money,panel,copy,whatsapp,photo,shortStore} from './sales-api.mjs';
export async function action(btn,{owner,items,track,active}){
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
    }else url=owner?await shortStore({id:owner}):location.origin+'/';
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
  const rows=[...items].map(([id,qty])=>({p:productosRaw.find(x=>String(x.id)===id),qty}));
  const ok=rows.every(({p})=>valid(p)&&Number.isFinite(Number(p.precio)));
  const existing=cart.length;
  show('Revisar cotización',rows.map(({p,qty})=>'<p>'+qty+' × '+esc(p?.nombre||'Equipo retirado')+' · '+(valid(p)?money(qty*p.precio):'Agotado')+'</p>').join('')+
   (ok?'<b>Equipos · '+money(rows.reduce((n,r)=>n+r.p.precio*r.qty,0))+'</b>':'<p>Consulta a tu comercial antes de continuar. Algún equipo ya no está disponible.</p>')+
   '<p>Mensajería según la zona. Comprueba el total antes de confirmar. Pago al recibir.</p>'+
   (existing?'<p>Ya tienes equipos en el carrito. Se conservarán las cantidades que sean mayores.</p>':'')+
   '<button class="primary" '+(ok?'':'disabled')+'>Añadir y revisar pedido</button>');
  $('.primary',box).onclick=()=>{
   const err=t=>$('[role=status]',box).textContent=t;
   if(!ok||isGestorCatalogMode()||window.PTHPendingCheckoutUI?.cartLocked()||!document.body.classList.contains('sf-customer'))return err('Comprueba el estado del pedido.');
   if(rows.some(({p})=>!productosRaw.includes(p)||!valid(p)))return err('El catálogo cambió. Reabre la cotización.');
   if(new Set([...cart,...rows.map(r=>r.p)].map(p=>PTHCheckoutForm.isWholesale(p))).size>1)return err('Separa los pedidos mayoristas y minoristas.');
   const old=selectedProduct;
   try{
    for(const {p,qty} of rows){
     selectedProduct=p;
     const existing=cart.find(x=>x.nombre===p.nombre)?.qty||0;
     if(existing<qty)addItemToCart(false,true,qty-existing);
    }
   }finally{selectedProduct=old}
   box.close();toggleCartModal(true);
  };
 }
}
