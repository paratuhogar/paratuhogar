/* One seller, one verified selection. No catalogue or checkout state is changed. */
(function(root){
 'use strict';
 const D=root.PTHStudioDesigns,J=root.PTHStudioJobs,A=root.PTHStudioArt,F=root.PTHOffers;
 const el=(tag,text)=>Object.assign(document.createElement(tag),{textContent:text});
 const normalize=s=>s.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
 let active;
 class QuickStory {
  constructor(dialog,client,{productId='',productName='',onUsage=()=>{},whatsapp=false}={}){
   this.dialog=dialog;this.client=client;this.onUsage=onUsage;
   this.ids=productId?[String(productId)]:[];this.requestedName=productName;
   this.whatsapp=whatsapp;this.kind=whatsapp?'card':'story';
   this.products=[];this.selection=[];this.limit=40;this.links=new Map();
   this.token=J.scope();this.batch=new J.Batch();this.epoch=0;this.downloadURLs=new Set();
   this.build();
   this.sessionListener=()=>{if(this.token&&(this.token!==J.scope()||this.profile))this.expire()};
   this.storageListener=event=>{if(['pth_secure_token','pth_session'].includes(event.key)||event.key===null)this.sessionListener()};
   root.addEventListener('pth:session-changed',this.sessionListener);root.addEventListener('storage',this.storageListener);
   this.prepare();
  }
  node(selector){return this.dialog.querySelector(selector)}
  build(){
   this.dialog.innerHTML=`<header><div><small>Para Tu Hogar</small><h1 id="qs-title">${this.whatsapp?'Compartir por WhatsApp':'Story rápida'}</h1></div><button data-close aria-label="Cerrar">✕</button></header>
   <div class="qs-scroll">
    <div class="qs-format" role="group" aria-label="Formato"><button data-kind="card">Tarjeta + texto</button><button data-kind="text">Solo texto</button><button data-kind="story">Story rápida</button></div>
    <section class="qs-selector"><div class="qs-line"><h2 data-name>Comprobando el equipo…</h2><b data-price></b></div>
    <details data-picker><summary>Cambiar o añadir equipos</summary>
     <div class="qs-line"><input data-search aria-label="Buscar equipo" placeholder="Nombre o modelo" type="search"><button data-multi aria-pressed="false">Varios</button></div>
     <div data-products></div><button data-more hidden>Ver más equipos</button><button data-apply hidden>Usar selección</button>
    </details></section>
    <div class="qs-grid"><section class="qs-visual">
     <div data-preview></div>
     <div class="qs-line qs-style"><div><strong data-style></strong><small data-source></small></div><button data-frame>Encuadrar</button><button data-design aria-expanded="false">Cambiar</button></div>
     <div data-styles hidden>
      <label>Mis diseños<select data-templates></select></label><div data-themes></div>
      <label class="qs-box"><input type="checkbox" data-qr> Incluir código QR</label>
      <button data-pin>Usar siempre en este formato</button><p data-saved role="status"></p>
     </div>
    </section>
    <section class="qs-message">
     <div class="qs-line"><label for="qs-caption">Mensaje para el cliente</label><button data-edit>Editar</button></div>
     <div class="qs-bubble"><div class="qs-snippet"><p data-caption></p><textarea id="qs-caption" rows="6" hidden></textarea><p data-invitation></p></div></div>
     <button data-expand aria-expanded="false" hidden>Ver mensaje completo</button>
     <label class="qs-line" data-invites>Invitación<select data-invite></select></label>
     <label class="qs-line">Redacción<select data-tone><option value="short">Breve</option><option value="detail">Detallada</option><option value="promo">Promocional</option></select></label>
     <label class="qs-box" data-with><input type="checkbox" data-include> Compartir también el texto</label>
    </section></div>
   </div>
   <footer><p data-status aria-live="polite" role="status"></p><button data-share></button><button data-retry hidden>Reintentar</button>
    <div class="qs-actions"><button data-copy>Copiar texto</button><button data-download>Descargar imagen</button></div></footer>`;
   this.dialog.setAttribute('aria-labelledby','qs-title');
   const $=sel=>this.node(sel);
   $('[data-include]').checked=this.whatsapp;
   $('[data-close]').onclick=()=>this.close();
   this.dialog.oncancel=e=>{e.preventDefault();this.close()};
   for(const [key,theme] of Object.entries(D.themes)){
    const b=el('button',theme.name);b.dataset.theme=key;
    b.onclick=()=>{this.setStyle({key:key+'.'+this.format});this.prepare()};
    $('[data-themes]').append(b);
   }
   for(const b of this.dialog.querySelectorAll('[data-kind]'))b.onclick=()=>{
    if(!this.library||b.dataset.kind===this.kind)return;
    this.kind=b.dataset.kind;
    if(!this.manualTone&&!this.edited)$('[data-tone]').value=F.tone(this.prefs,this.kind==='text'?'short':'detail');
    if(this.kind==='card')$('[data-include]').checked=true;
    this.chooseDefault();this.prepare(true);
   };
   $('[data-templates]').onchange=e=>{this.setStyle(this.designs[e.target.value]);this.prepare()};
   $('[data-qr]').onchange=e=>{this.style.qr=e.target.checked;this.custom=true;this.prepare(true)};
   $('[data-pin]').onclick=()=>this.pin();
   $('[data-frame]').onclick=()=>{
    if(!this.ready()||this.kind==='text')return;
    const strip=$('[data-preview]'),index=Math.round(strip.scrollLeft/(strip.clientWidth||1));
    root.PTHStudioFrame.edit(this,this.selection[index],this.options(),async()=>{
     await this.prepare(true);
     if(this.ready())strip.scrollLeft=index*strip.clientWidth;
    });
   };
   $('[data-design]').onclick=e=>{
    const panel=$('[data-styles]');panel.hidden=!panel.hidden;
    e.currentTarget.setAttribute('aria-expanded',String(!panel.hidden));e.currentTarget.textContent=panel.hidden?'Cambiar':'Listo';
    if(!panel.hidden)panel.scrollIntoView({block:'nearest'});
   };
   $('[data-search]').oninput=()=>{this.limit=40;this.renderPicker()};
   $('[data-more]').onclick=()=>{this.limit+=40;this.renderPicker()};
   $('[data-multi]').onclick=()=>{this.multiple=!this.multiple;this.draft=new Set(this.ids);this.renderPicker()};
   $('[data-picker]').ontoggle=e=>{
    if(e.target.open){this.draft=new Set(this.ids);this.multiple=this.ids.length>1;this.renderPicker();this.fillPicker()}
   };
   $('[data-apply]').onclick=()=>this.select([...this.draft]);
   $('[data-retry]').onclick=()=>this.prepare();
   $('[data-share]').onclick=()=>this.share();
   $('[data-download]').onclick=()=>this.download();
   $('[data-copy]').onclick=()=>this.copy();
   $('[data-expand]').onclick=()=>{
    const expanded=$('.qs-bubble').classList.toggle('full');
    $('[data-expand]').textContent=expanded?'Ver menos':'Ver mensaje completo';
    $('[data-expand]').setAttribute('aria-expanded',String(expanded));
   };
   $('[data-edit]').onclick=()=>{
    const input=$('#qs-caption');input.hidden=!input.hidden;$('[data-caption]').hidden=!input.hidden;
    $('[data-edit]').textContent=input.hidden?'Editar':'Listo';
    if(!input.hidden)input.focus();this.updateCaption();
   };
   $('#qs-caption').oninput=()=>{this.edited=true;this.updateCaption()};
   $('[data-invite]').onchange=()=>this.updateCaption();
   $('[data-include]').onchange=()=>this.buttons();
   $('[data-tone]').onchange=()=>{
    if(this.edited&&!root.confirm('¿Reemplazar tu texto editado por esta redacción?')){
     $('[data-tone]').value=this.batch.ready.copyOptions.preferences.tone;return;
    }
    this.manualTone=true;this.edited=false;this.prepare(true);
   };
   this.buttons();
  }
  message(msg,error=false){const n=this.node('[data-status]');n.textContent=msg;n.dataset.error=String(error)}
  select(ids){
   this.ids=ids;this.requestedName='';this.selection=[];this.edited=false;
   this.node('[data-picker]').open=false;this.prepare();
  }
  async fillPicker(){
   if(this.catalog||this.picking||!this.profile||this.expired)return;
   const controller=this.picking=new AbortController(),signal=controller.signal;
   const host=this.node('[data-products]');
   this.node('[data-search]').placeholder='Cargando catálogo…';
   try{
    const fresh=await J.catalogue(this.client,signal);
    if(this.expired||signal.aborted)return;
    if(this.token!==fresh.token||this.profile.id!==fresh.profile.id)return this.expire();
    this.catalog=fresh.products;this.renderPicker();
   }catch(error){
    if(this.expired||signal.aborted)return;
    if([401,403].includes(error.status))return this.expire();
    const retry=el('button','Reintentar carga del catálogo');
    retry.onclick=()=>this.fillPicker();host.replaceChildren(retry);
   }finally{
    this.picking=null;
    if(!this.expired)this.node('[data-search]').placeholder='Nombre o modelo';
   }
  }
  renderPicker(){
   const $=sel=>this.node(sel),term=normalize($('[data-search]').value.trim());
   const rows=(this.catalog||this.products).filter(p=>normalize(p.nombre+' '+p.categoria).includes(term)),host=$('[data-products]');
   const selected=this.multiple?this.draft:new Set(this.ids);
   host.replaceChildren();
   for(const p of rows.slice(0,this.limit)){
    const id=J.id(p),b=el('button',''),picked=selected.has(id);
    b.dataset.productId=id;b.setAttribute('aria-pressed',String(picked));
    b.append(el('span',(picked?'✓ ':'')+p.nombre),el('b',D.money(p.precio)));
    b.disabled=!!(this.multiple&&!picked&&selected.size>=J.MAX_FILES);
    b.onclick=()=>{
     if(this.sharing||this.expired)return;
     if(!this.multiple)return this.select([id]);
     picked?this.draft.delete(id):this.draft.add(id);
     this.renderPicker();
    };
    host.append(b);
   }
   if(!rows.length)host.append(el('p','No hay equipos con esta búsqueda.'));
   $('[data-more]').hidden=rows.length<=this.limit;
   $('[data-multi]').setAttribute('aria-pressed',String(!!this.multiple));
   $('[data-apply]').hidden=!this.multiple;
   $('[data-apply]').disabled=!selected.size;
   $('[data-apply]').textContent='Usar selección · '+selected.size+' de '+J.MAX_FILES;
  }
  async account(fresh,signal){
   if(this.token&&this.token!==fresh.token||this.profile&&this.profile.id!==fresh.profile.id){
    this.expire();throw new DOMException('Sesión cambiada','AbortError');
   }
   if(this.library)return;
   let result;
   try{result=await J.wait(F.request(fresh.profile.id,'quick',{},fresh.token),signal)}
   catch(err){
    if(err.name==='AbortError'||[401,403].includes(err.status))throw err;
    result={items:{},preferences:{...F.empty}};
    this.noLibrary=true;
   }
   J.assertScope(fresh.token,signal);
   this.library=result.items;this.revision=result.revision;this.prefs=result.preferences;
   this.kind=this.whatsapp?this.prefs.format:'story';
   this.node('[data-tone]').value=F.tone(this.prefs,this.kind==='text'?'short':'detail');
   F.choices(this.node('[data-invite]'),this.prefs);
   this.node('[data-invites]').hidden=!this.prefs.group&&!this.prefs.channel;
   this.chooseDefault();
  }
  chooseDefault(){
   const type=this.kind==='story'?'story':'card',items=this.library;
   const preferred=items['preset:'+type]||items.favorite||{key:'essential.'+(type==='card'?'square':'story')};
   const adapt=entry=>{
    const [theme,format]=entry.key.split('.');
    if((format==='story')===(type==='story'))return entry;
    const key=theme+'.'+(type==='story'?'story':'square');
    return {key,style:items['v:'+key]||{...entry.style,offsets:{}}};
   };
   this.designs=[{...adapt(preferred),name:'Mi estilo predeterminado'},
    ...Object.entries(items).filter(([k,v])=>k.startsWith('t:')&&v.key.endsWith('.story')===(type==='story')).map(([,v])=>v)];
   const select=this.node('[data-templates]');
   select.replaceChildren(...this.designs.map((v,i)=>new Option(v.name,i)));
   this.node('[data-styles]').hidden=true;this.node('[data-design]').textContent='Cambiar';
   this.node('[data-design]').setAttribute('aria-expanded','false');
   this.setStyle(this.designs[0]);
  }
  setStyle(entry){
   const [theme,format]=entry.key.split('.');
   this.theme=theme;this.format=format;
   this.style={...A.defaults(theme,format,this.library.favorite?.brand),...(entry.style||this.library['v:'+entry.key])};
   this.custom=entry!==this.designs[0];this.node('[data-templates]').selectedIndex=this.designs.indexOf(entry);
   this.node('[data-qr]').checked=this.style.qr;
   this.node('[data-saved]').textContent='';
  }
  async pin(){
   if(this.saving||!this.ready()||this.noLibrary)return;
   this.saving=true;this.pinned=false;this.buttons();
   const status=this.node('[data-saved]'),value={key:this.theme+'.'+this.format,style:structuredClone(this.style)},key='preset:'+this.kind;
   status.textContent='Guardando…';
   try{
    const res=await F.request(this.profile.id,'savePreset',{value,key,revision:this.revision},this.token);
    if(!res.saved||this.expired||this.disposed)return;
    this.revision=res.revision;this.library[key]=value;
    this.designs[0]=value;this.custom=false;this.node('[data-templates]').selectedIndex=0;
    this.pinned=true;status.textContent='Diseño guardado en tu cuenta.';
   }catch(err){if(!this.expired)status.textContent=err.status===409?'Tu cuenta cambió. Cierra y abre de nuevo antes de guardar.':'No se pudo guardar. Inténtalo de nuevo.'}
   finally{this.saving=false;if(!this.disposed&&!this.expired)this.buttons()}
  }
  options(){
   const style={...this.style,store:D.clean(this.style.store)||this.profile.nombre_publico||'',cta:D.clean(this.style.cta)||'Consulta este equipo'};
   const photos=Object.fromEntries(this.selection.map(p=>[p.id,this.library['p:'+p.id]]));
   return {theme:this.theme,format:this.format,isStory:this.kind==='story',textOnly:this.kind==='text',mode:this.ids.length>1?'series':'single',
    ...Object.fromEntries(['showPrice','showWarranty','showDelivery','showPhone'].map(k=>[k,style[k]])),
    gestorId:this.profile.id,gestorName:this.profile.nombre,gestorPhone:this.profile.telefono,allowCommissionDiscount:false,
    style,photos,frames:root.PTHStudioFrame.read(this.profile.id),quick:true,preferences:{...this.prefs,tone:this.node('[data-tone]').value}};
  }
  releasePreview(){
   clearTimeout(this.expiryTimer);
   for(const url of this.urls||[])URL.revokeObjectURL(url);
   this.urls=[];this.node('[data-preview]').replaceChildren();
  }
  buttons(){
   const $=sel=>this.node(sel),text=this.kind==='text',ready=!!this.batch.valid()&&!this.expired;
   const blocked=!!(this.expired||this.sharing||this.saving||this.disposed),canShare=ready&&(text||this.batch.canShare());
   for(const b of this.dialog.querySelectorAll('[data-kind],[data-theme],[data-templates],[data-edit],[data-tone],[data-invite],[data-include],[data-qr],[data-design]'))b.disabled=blocked||!this.library;
   for(const b of this.dialog.querySelectorAll('[data-kind]'))b.setAttribute('aria-pressed',String(b.dataset.kind===this.kind));
   for(const b of this.dialog.querySelectorAll('[data-theme]'))b.setAttribute('aria-pressed',String(this.theme===b.dataset.theme));
   this.dialog.dataset.kind=this.kind;
   $('#qs-title').textContent=this.kind==='story'?'Story rápida':'Compartir por WhatsApp';
   $('.qs-visual').hidden=text||!this.library;
   $('.qs-message').hidden=!ready;
   $('[data-with]').hidden=text;
   $('[data-pin]').disabled=blocked||!ready||this.noLibrary;
   $('[data-frame]').disabled=blocked||!ready||this.loading;
   $('[data-style]').textContent=D.themes[this.theme]?.name||'';
   $('[data-source]').textContent=this.noLibrary?'Estilo básico · sin sincronizar':this.custom?'Solo esta vez':(this.library?.favorite||this.library?.['preset:'+this.kind])?'Mi diseño guardado':'Diseño inicial';
   const progress=(selector,busy,label)=>{
    const button=$(selector);button.setAttribute('aria-busy',String(!!busy));button.textContent=label;
   };
   progress('[data-pin]',this.saving,this.saving?'Guardando…':this.pinned?'✓ Diseño guardado':'Usar siempre en este formato');
   const fileOnly=!text&&(!$('[data-include]').checked||!this.batch.canShare(this.caption));
   const preparing=this.loading&&!ready;
   $('[data-share]').hidden=!canShare&&!preparing;
   $('[data-share]').disabled=blocked||!canShare||(text&&!this.caption);
   const action=text?'Abrir WhatsApp':this.kind==='story'?'Compartir Story':fileOnly?'Compartir imagen':this.ids.length>1?'Compartir tarjetas y texto':'Compartir tarjeta y texto';
   progress('[data-share]',preparing||this.sharing,preparing?(this.phase||'Comprobando…'):this.sharing?'Compartiendo…':action);
   $('[data-download]').hidden=text||!ready;
   $('[data-download]').textContent=this.ids.length>1?'Descargar imágenes':'Descargar imagen';
   $('[data-copy]').disabled=!!(blocked||!ready||!this.caption||this.copying);
   progress('[data-copy]',this.copying,this.copying?'Copiando…':this.copied?'✓ Copiado':'Copiar texto');
   $('[data-download]').disabled=blocked||!ready;
   $('[data-retry]').hidden=!!(this.loading||blocked||ready||!this.failed);
   $('[data-retry]').disabled=blocked;
   $('.qs-actions').hidden=!ready;
   $('.qs-scroll').inert=blocked;
  }
  updateCaption(){
   const $=sel=>this.node(sel),text=$('#qs-caption').value.trim(),extra=F.sign('',this.prefs,$('[data-invite]').value);
   F.preview($('[data-caption]'),text);F.preview($('[data-invitation]'),extra);
   const caption=F.sign(text,this.prefs,$('[data-invite]').value);
   if(this.caption!==caption)this.resetCopy();
   this.caption=caption;
   $('.qs-bubble').classList.toggle('editing',!$('#qs-caption').hidden);
   this.buttons();
   requestAnimationFrame(()=>{
    if(this.expired||this.disposed)return;
    const snippet=$('.qs-snippet');
    $('[data-expand]').hidden=!$('#qs-caption').hidden||(!$('.qs-bubble').classList.contains('full')&&snippet.scrollHeight<=snippet.clientHeight+1);
   });
  }
  async prepare(reuse=false){
   if(this.disposed||this.expired||this.sharing||this.saving)return;
   const epoch=++this.epoch;
   this.controller?.abort();this.batch.cancel();this.releasePreview();
   const controller=this.controller=new AbortController(),signal=controller.signal;
   this.resetCopy();this.pinned=false;this.phase='Comprobando…';
   this.loading=true;this.failed=false;this.buttons();this.message('Comprobando precio y disponibilidad…');
   try{
    // A format change within this dialog may reuse the same recent price check.
    const only=this.ids.length>0;
    const sameSelection=only&&this.selection.length===this.ids.length&&this.selection.every((p,i)=>J.id(p)===this.ids[i]);
    const fresh=reuse&&sameSelection&&this.profile&&Date.now()-this.checkedAt<30000
     ?{profile:this.profile,products:this.products,token:this.token,verifiedAt:this.checkedAt}
     :await J.catalogue(this.client,signal,{ids:this.ids,onProfile:f=>this.account(f,signal)});
    this.checkedAt=fresh.verifiedAt;
    if(this.token&&this.token!==fresh.token||this.profile&&this.profile.id!==fresh.profile.id)return this.expire();
    J.assertScope(fresh.token,signal);
    const contact=this.profile&&JSON.stringify(this.profile);
    this.products=fresh.products;this.profile=fresh.profile;this.token=fresh.token;
    if(!only)this.catalog=fresh.products;
    else if(this.catalog){
     const current=new Map(fresh.products.map(p=>[J.id(p),p]));
     this.catalog=this.catalog.filter(p=>!this.ids.includes(J.id(p))||current.has(J.id(p))).map(p=>current.get(J.id(p))||p);
    }
    const requested=!!(this.ids.length||this.requestedName);
    if(!this.ids.length&&this.requestedName){
     const p=this.products.find(p=>p.nombre===this.requestedName);if(p)this.ids=[J.id(p)];
    }
    this.requestedName='';
    const products=this.ids.map(id=>this.products.find(p=>J.id(p)===id)).filter(Boolean);
    const $=sel=>this.node(sel);
    if(!products.length||products.length!==this.ids.length){
     this.selection=[];this.ids=products.map(J.id);this.draft=new Set(this.ids);this.multiple=!!this.ids.length;this.edited=false;
     $('[data-picker]').open=true;this.renderPicker();this.fillPicker();
     $('[data-name]').textContent='Elige equipos';$('[data-price]').textContent='';
     this.message(requested?'Un equipo ya no está disponible para tu cuenta. Revisa la selección.':'Elige un equipo para comenzar.',requested);return;
    }
    const before=this.selection.map(J.signature).join(),after=products.map(J.signature).join();
    this.selection=products.map(J.publicProduct);this.product=this.selection[0];
    $('[data-name]').textContent=products.length===1?this.product.nombre:products.length+' equipos seleccionados';
    $('[data-price]').textContent=products.length===1?D.money(this.product.precio)+' USD':'';
    this.renderPicker();
    if(before&&(before!==after||contact!==JSON.stringify(this.profile))){
     this.edited=false;this.links.clear();this.failed=true;this.message('Cambió el precio, el equipo o tu contacto. Revisa los datos y vuelve a preparar.',true);return;
    }
    this.phase=this.kind==='text'?'Preparando texto…':this.kind==='story'?'Preparando Story…':'Preparando tarjeta…';
    this.buttons();this.message('Preparando tu oferta…');
    const options=this.options();
    let qr;
    const publish=async(safe,i,n,renderSignal)=>{
     const id=J.id(safe[0])+'|'+safe[0].nombre;
     // Load the original in parallel with the link. Keep the same image for preview, edits and export.
     const assets=options.textOnly?null:A.preparePhoto(safe[0],options,renderSignal);
     if(!options.textOnly&&options.style.qr&&!root.qrcode)qr??=root.PTHAssets.load('offerQR');
     const link=A.publish(safe,{...options,client:this.client,slug:this.links.get(id)},i,n).then(pub=>{
      J.assertScope(fresh.token,renderSignal);
      if(epoch===this.epoch&&!this.expired)this.links.set(id,pub.id);
      return pub;
     });
     const [publication]=await Promise.all([link,assets,qr]);
     return publication;
    };
    const ready=await this.batch.prepare({products:this.selection,options:{...options,publish},token:this.token,
     progress:(i,n)=>{if(n>1&&epoch===this.epoch&&!this.expired){
       this.phase='Preparando '+Math.min(i+1,n)+' de '+n+'…';this.buttons();
      }}});
    if(epoch!==this.epoch||this.expired||this.disposed)return;
    for(const [i,file] of ready.files.entries()){
     const image=el('img',''),url=URL.createObjectURL(file);this.urls.push(url);
     image.src=url;image.alt='Diseño de '+products[i].nombre;
     image.onclick=()=>this.dialog.classList.toggle('qs-zoom');
     $('[data-preview]').append(image);
    }
    if(!this.edited)$('#qs-caption').value=ready.text;
    this.updateCaption();
    this.message(this.noLibrary?'No se recuperaron tus preferencias. Revisa la oferta antes de compartir.':options.textOnly?'Revisa el mensaje antes de enviarlo.':
     !this.batch.canShare()?'Descarga la imagen y adjúntala en WhatsApp.':products.length>1?'Desliza para ver los equipos y elige WhatsApp al compartir.':'Elige WhatsApp al compartir. Si falta el texto, puedes copiarlo.',this.noLibrary);
    this.expiryTimer=setTimeout(()=>{
     if(epoch!==this.epoch||this.disposed)return;
     this.batch.cancel();this.releasePreview();this.failed=true;this.message('Vuelve a comprobar el precio y la disponibilidad.');this.buttons();
    },Math.max(1,ready.at+J.MAX_AGE-Date.now()+1));
   }catch(error){
    if(epoch!==this.epoch||this.disposed||this.expired||error.name==='AbortError')return;
    controller.abort();
    if([401,403].includes(error.status))return this.expire();
    this.failed=true;this.message(error.message+' Puedes reintentar.',true);
   }finally{if(epoch===this.epoch&&!this.disposed&&!this.expired){this.loading=false;this.buttons()}}
  }
  ready(){return !this.expired&&!this.disposed&&this.batch.valid()&&!this.loading}
  share(){
   if(this.sharing||!this.ready())return;
   if(this.kind==='text'){
    if(!this.caption)return;
    root.open('https://wa.me/?text='+encodeURIComponent(this.caption),'_blank','noopener,noreferrer');
    this.onUsage('compartir',this.ids.length,this.selection);return;
   }
   const text=this.node('[data-include]').checked&&this.batch.canShare(this.caption)?this.caption:'';
   this.sharing=true;
   // Use the current click, before any asynchronous operation.
   const operation=this.batch.share(text);this.buttons();
   operation.then(()=>{
    if(this.disposed||this.expired)return;
    this.onUsage('compartir',this.ids.length,this.selection);
    this.message('Comprueba el envío en la aplicación. Si falta el texto, pulsa Copiar texto.');
   }).catch(error=>{
    if(!this.disposed&&!this.expired){
     if(text&&error.name!=='AbortError')this.node('[data-include]').checked=false;
     this.message(J.shareErrorMessage(error,{single:this.ids.length===1})+(text&&error.name!=='AbortError'?' Prueba solo la imagen y copia el texto.':''),error.name!=='AbortError');
    }
   }).finally(()=>{this.sharing=false;if(!this.disposed&&!this.expired)this.buttons()});
  }
  download(){
   if(!this.ready())return;
   for(const file of this.batch.ready.files){
    const url=URL.createObjectURL(file);this.downloadURLs.add(url);
    const a=el('a','');a.href=url;a.download=file.name;document.body.append(a);a.click();a.remove();
    setTimeout(()=>{URL.revokeObjectURL(url);this.downloadURLs.delete(url)},30000);
   }
   this.onUsage('descargar',this.ids.length,this.selection);this.message('Descarga iniciada. Adjunta los archivos en WhatsApp.');
  }
  resetCopy(){
   clearTimeout(this.copyTimer);this.copying=null;this.copied=false;
  }
  async copy(){
   if(!this.ready()||this.copying||!this.caption)return;
   this.resetCopy();
   const job=this.copying={};this.buttons();
   try{
    await navigator.clipboard.writeText(this.caption);
    if(!this.ready()||job!==this.copying)return;
    this.copied=true;this.onUsage('copiar',this.ids.length,this.selection);this.message('Texto copiado. Pégalo en WhatsApp.');
    this.copyTimer=setTimeout(()=>{this.copied=false;if(!this.expired)this.buttons()},2000);
   }catch{
    if(!this.ready()||job!==this.copying)return;
    const area=el('textarea','');area.value=this.caption;area.readOnly=true;area.setAttribute('aria-label','Texto para copiar');
    this.node('.qs-bubble [readonly]')?.remove();this.node('.qs-bubble').append(area);this.node('.qs-bubble').classList.add('full');area.select();
    area.onblur=()=>area.remove();this.message('Selecciona y copia el mensaje.');
   }finally{if(this.copying===job){this.copying=null;if(!this.expired)this.buttons()}}
  }
  expire(){
   if(this.disposed||this.expired)return;
   this.resetCopy();this.expired=true;this.loading=false;this.epoch++;this.controller?.abort();this.batch.cancel();this.releasePreview();
   root.PTHStudioFrame.close(this);this.picking?.abort();this.catalog=null;this.products=[];this.ids=[];this.selection=[];this.links.clear();
   this.product=this.profile=this.library=this.prefs=this.style=this.designs=this.caption=null;
   this.node('.qs-scroll').replaceChildren();this.node('.qs-actions').hidden=true;
   this.node('[data-share]').hidden=true;this.node('[data-retry]').hidden=true;
   this.message('La sesión cambió. Cierra y vuelve a entrar.',true);
   for(const url of this.downloadURLs)URL.revokeObjectURL(url);this.downloadURLs.clear();
  }
  close(){
   if(this.disposed)return;this.expire();this.disposed=true;
   root.removeEventListener('pth:session-changed',this.sessionListener);root.removeEventListener('storage',this.storageListener);
   this.dialog.close();this.dialog.remove();this.returnFocus?.focus();if(active===this)active=null;
  }
 }
 function open(client, options) {
  const previous = active?.dialog.contains(document.activeElement) ? active.returnFocus : document.activeElement;
  active?.close(); const dialog = el('dialog', null, ''); dialog.className='pth-quick-story-dialog'; document.body.append(dialog);
  active = new QuickStory(dialog, client, options); active.returnFocus = previous; dialog.showModal(); active.node('[data-close]').focus(); return active;
 }
 root.PTHQuickStory = { open, close: () => active?.close() };
})(window);
