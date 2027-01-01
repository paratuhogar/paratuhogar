/* The catalogue and quick Stories never load this module. */
(function(root) {
 'use strict';
 const D=root.PTHStudioDesigns,J=root.PTHStudioJobs,A=root.PTHStudioArt;
 const node=(tag,text)=>Object.assign(document.createElement(tag),{textContent:text});
 const copy=value=>JSON.parse(JSON.stringify(value));
 const customized=s=>Number.isInteger(s.room);
 const fields=['store','cta','font','banner','paper','category','png','folders','affiliate','qr','badges'];
 const ranges={photoSize:['Tamaño del producto',60,100],title:['Título',28,85],price:['Precio',40,129],phone:['Teléfono',18,40],action:['Llamada a la acción',21,48]};
 const parts={qr:'Código QR',category:'Categoría o número',photo:'Fotografía',title:'Título',price:'Precio',cta:'Firma y contacto',badge:'Etiqueta',conditions:'Condiciones',facts:'Características'};
 const versions=['story','portrait','square'];
 const toggle=(key,label)=>'<label class="pth-studio-check"><input type="checkbox" data-edit="'+key+'">'+label+'</label>';
 const button=(key,label)=>'<button type="button" data-ms="'+key+'">'+label+'</button>';
 const metricURL='https://ljqwaovevfatkiigirhf.supabase.co/functions/v1/studio-insights';
 const defaults=A.defaults;
 class Editor {
  constructor(app) {
   this.app=app;this.$=sel=>app.node(sel);this.ms=k=>this.$('[data-ms="'+k+'"]');this.field=k=>this.$('[data-edit="'+k+'"]');
   const $=this.$,controls=$('.pth-studio-controls-body');
   $('[data-format]').add(new Option('Feed vertical · 1080 × 1350','portrait'));
   $('[data-mode]').add(new Option('Carrusel · 2 a 10 tarjetas','carousel'));
   controls.insertAdjacentHTML('afterbegin','<div class="ms-tabs" role="group" aria-label="Nivel de edición">'+
    ['Básico','Personalizado','Avanzado'].map((label,i)=>button('level'+i,label)).join('')+'</div>');
   controls.querySelector('fieldset').insertAdjacentHTML('beforeend',toggle('affiliate','Enlace bajo la tienda')+toggle('qr','Código QR')+toggle('badges','Etiquetas verificadas'));
   controls.querySelector('fieldset').insertAdjacentHTML('beforebegin',
    '<section class="ms-brand"><div class="ms-official"><img src="/icons/icon-192.png" crossorigin="anonymous" width="48" height="48" alt=""><div><strong>Para Tu Hogar</strong><span>Nombre y logo fijos en todas las tarjetas</span></div></div>'+
    '<h3>Mi firma</h3><label>Nombre del comercial o negocio (opcional)<input data-edit="store" maxlength="42" placeholder="Junto al contacto"></label>'+
    '<label>Mensaje<input data-edit="cta" maxlength="42" placeholder="Escríbeme"></label><p class="pth-studio-hint" data-contact></p>'+
    '<div class="ms-custom"><label>Logo personal · PNG, JPG o WebP<input data-ms="upload" type="file" accept="image/png,image/jpeg,image/webp"></label>'+button('unlogo','Quitar logo personal')+
    '<div class="ms-colors"><label>Franja<input type="color" data-edit="banner"></label><label>Fondo<input type="color" data-edit="paper"></label><label>Categoría<input type="color" data-edit="category"></label></div>'+
    '<label>Tipografía<select data-edit="font"><option value="manrope">Manrope</option><option value="system">Sistema</option><option value="arial">Arial</option><option value="courier">Courier New</option><option value="georgia">Georgia</option><option value="impact">Impact</option><option value="trebuchet">Trebuchet</option></select></label></div>'+
    button('brand','Guardar mi firma y estilo')+button('favorite','Usar mi estilo')+'<p class="pth-studio-hint">Al guardar el estilo, se usará también al compartir. La Story y la tarjeta tienen favoritos independientes.</p></section>'+
    '<section class="ms-custom"><h3>Tamaño por variante</h3>'+Object.entries(ranges).map(([key,[label,min,max]])=>'<label>'+label+' <output data-value="'+key+'"></output><input type="range" min="'+min+'" max="'+max+'" data-edit="'+key+'"></label>').join('')+
    '<div class="ms-buttons">'+button('apply','Aplicar a todas')+button('reset','Restaurar variante')+button('undo','Deshacer')+'</div></section>'+
    '<section class="ms-advanced"><h3>Posición</h3><label>Elemento<select data-ms="part"></select></label><div class="ms-buttons">'+['←','↑','↓','→'].map((l,i)=>button('move'+i,l)).join('')+button('center','Restablecer posición')+'</div><p class="pth-studio-hint">Arrastra sobre la tarjeta o usa las flechas del teclado con la vista enfocada.</p></section>'+
    '<section><h3>Mis diseños</h3><label>Nombre<input maxlength="40" data-ms="name" placeholder="Ej. Promoción del viernes"></label>'+button('save','Guardar diseño')+
    '<label>Diseños guardados<select data-ms="templates"></select></label><div class="ms-buttons">'+button('use','Usar')+button('duplicate','Duplicar')+button('delete','Eliminar')+button('update','Actualizar diseño')+'</div></section>');
   controls.querySelector('fieldset').insertAdjacentHTML('afterend','<section><h3>Descarga</h3>'+toggle('png','PNG sin pérdida · más pesado')+toggle('folders','ZIP por categoría en Serie')+'<p class="pth-studio-hint">Se usa JPG por defecto. Cada carrusel se guarda en orden.</p></section>');
   $('[data-select-all]').insertAdjacentHTML('afterend',button('all','Generar mi catálogo'));
   $('[data-preview]').insertAdjacentHTML('beforebegin','<div data-ms="pick"><label>Tarjeta en pantalla<select data-ms="active"></select></label><div data-ms="photos" class="ms-photos"></div>'+button('frame','Ajustar encuadre')+'</div>');
   $('[data-preview]').insertAdjacentHTML('afterend','<div class="ms-buttons ms-preview-tools">'+button('compare','Ver original')+button('singleCopy','Copiar anuncio de WhatsApp')+button('link','Copiar enlace')+'</div>');
   $('.pth-studio-review-list').insertAdjacentHTML('beforeend','<section class="ms-stats"><h3>Mis publicaciones</h3>'+button('stats','Ver estadísticas')+'<p class="pth-studio-hint">Visitas con permiso y pedidos confirmados desde el enlace. La conversión mide el porcentaje de visitas con pedido.</p><div data-ms="metrics" aria-live="polite"></div></section>');
   $('[data-download]').insertAdjacentHTML('beforebegin','<select data-ms="volume" aria-label="Parte del ZIP" hidden></select>');
   $('[data-copy]').textContent='Copiar todos los anuncios';
   this.theme=$('[data-theme]');this.format=$('[data-format]');this.holder=$('[data-preview]');
   this.profile={};this.data={variants:{},brand:{},templates:[],photos:{},history:[]};
   this.style=this.get();this.level(0);this.sync();
   this.bind();
   $('.pth-studio-actions').insertAdjacentHTML('afterbegin','<nav class="ms-jump" aria-label="Ir a una sección">'+button('design','Diseño')+button('choose','Productos')+button('preview','Vista previa')+'</nav>');
   this.workspace=new root.PTHStudioWorkspace(this);
   root.PTHGallery?.mount(this);
   $('.ms-looks h3').insertAdjacentHTML('afterend',button('mobileFrame','Encuadrar'));
   this.ms('frame').onclick=this.ms('mobileFrame').onclick=()=>{
    const product=app.selectedProducts().find(p=>J.id(p)===this.current);
    if(!product||this.original||app.preparing||app.sharing)return;
    root.PTHStudioFrame.edit(app,product,app.options(),()=>{app.changed();app.preview()});
   };
   new MutationObserver(()=>{const s=$('[data-status]');s.classList.toggle('ms-hint-only',s.textContent==='Selecciona equipos y revisa el diseño.')})
    .observe($('[data-status]'),{childList:true});
   this.ms('design').onclick=()=>{$('[data-controls-details]').open=true;$('.pth-studio-controls').scrollIntoView();};
   this.ms('choose').onclick=()=>$('.pth-studio-picker').scrollIntoView();
   this.ms('preview').onclick=()=>$('.pth-studio-review').scrollIntoView();
   $('.pth-studio-actions .pth-studio-hint').textContent='Elige el destino al compartir. Copia el anuncio para enviar también el enlace pulsable.';
   $('.pth-studio-controls-body > .pth-studio-hint').textContent='Serie crea una tarjeta por equipo. Carrusel permite ordenarlas. Los demás grupos reúnen los productos en una imagen.';
  }
  key() {return this.theme.value+'.'+this.format.value;}
  get() {return {...defaults(this.theme.value,this.format.value,this.data.brand),...this.data.variants[this.key()]};}
  load() {
   const key=this.app.storageKey+'_editor_v1';
   if(key===this.storage)return;
   if(this.storage&&key!==this.storage){this.app.expire();return}
   this.storage=key;
   try {
    const data=JSON.parse(localStorage.getItem(key));
    if(data?.variants && data.brand && Array.isArray(data.templates) && Array.isArray(data.history) && data.photos)this.data=data;
   } catch {}
   const [theme,format]=(this.data.favorite||'').split('.');
   if(Object.hasOwn(D.themes,theme)&&versions.includes(format)){this.theme.value=theme;this.format.value=format;}
   // Older designs stored the shop name and its position as editable fields.
   for(const style of [this.data.brand,...Object.values(this.data.variants),...this.data.templates.map(t=>t.style)]){
    if(!style)continue;
    if(/^para\s*tu\s*hogar$/i.test(D.clean(style.store)))style.store='';
    if(style.offsets){delete style.offsets.brand;delete style.offsets.logo;}
   }
   this.style=this.get();this.sync();
   this.library?.close();
   this.library=new root.PTHStudioLibrary(this);
   this.workspace.start();
   this.$('[data-contact]').textContent=this.app.profile.telefono?'WhatsApp verificado · '+this.app.profile.telefono:'Tu perfil no tiene un teléfono de contacto.';
  }
  expire() {
   root.PTHStudioFrame.close(this.app);this.app.host.querySelector('.ms-library-dialog')?.close();this.library?.close();this.preferences=null;this.workspace.expire();
   this.storage=null;this.data={variants:{},brand:{},templates:[],photos:{},history:[]};
   this.app.host.querySelector('.pth-studio-layout').hidden=true;
   this.ms('metrics').replaceChildren();this.previous=this.applied=this.drag=null;this.style=this.get();this.sync();
  }
  persist() {
   if(!this.storage||this.app.expired)return false;
   return this.library.save();
  }
  level(n) {
   this.n=n;this.app.host.dataset.level=n;
   for(let i=0;i<3;i++)this.ms('level'+i).setAttribute('aria-pressed',String(n===i));
   this.holder.tabIndex=n===2?0:-1;
   this.holder.setAttribute('aria-label','Vista previa de la tarjeta');
   if(n===2)this.updateParts();
  }
  sync(){
   for(const label of this.app.host.querySelectorAll('.ms-cutout')){
    label.hidden=customized(this.style);
    label.firstChild.checked=!!this.style.cutout;
   }
   for(const b of this.app.host.querySelectorAll('.ms-classic'))b.hidden=!customized(this.style);
   for(const b of this.app.host.querySelectorAll('.ms-official-button')){
    const selected=Number.isInteger(this.style.room);
    b.setAttribute('aria-pressed',String(selected));
    b.textContent=selected?'ParaTuHogar · '+root.PTHOfficial.rooms[this.style.room]:'ParaTuHogar';
   }
   for(const input of this.app.host.querySelectorAll('[data-edit],[data-option]')){
    const key=input.dataset.edit||input.dataset.option;
    if(input.type==='checkbox')input.checked=!!this.style[key];else input.value=this.style[key];
    if(ranges[key])this.$('[data-value="'+key+'"]').value=input.value+(key==='photoSize'?'%':' px');
   }
   this.ms('unlogo').hidden=!this.style.logo;
   this.ms('favorite').disabled=!this.data.favorite;
   this.ms('undo').disabled=!this.previous;
   const current=this.ms('templates').selectedOptions[0]?.dataset.id;
   this.ms('templates').replaceChildren(...this.data.templates.map((t,i)=>{
    const option=new Option(t.name,i);option.dataset.id=t.id||'';option.selected=!!current&&current===t.id;return option;
   }));
   for(const k of ['templates','use','delete','duplicate','update'])this.ms(k).disabled=!this.data.templates.length;
  }
  rememberClassic(){
   const key=this.key(),old=this.data.variants[key];
   if(customized(this.style)&&old&&!customized(old)){
    this.data.classics??={};this.data.classics[key]=copy(old);
   }
  }
  save(sync=true){
   this.rememberClassic();
   this.data.variants[this.key()]=copy(this.style);
   this.original=false;this.persist();if(sync)this.sync();
   this.app.changed();this.app.preview();
  }
  snapshot(){this.previous=copy(this.style);this.ms('undo').disabled=false;}
  extend(o){
   const style=this.original?defaults(o.theme,this.format.value):this.style;
   const host=this.workspace?.campaignFields;
   const channel=host?.querySelector('select').value;
   const campaign=channel?{channel,title:host.querySelector('input').value.trim()}:null;
   return {...o,campaign,...Object.fromEntries(['showPrice','showPhone','showWarranty','showDelivery'].map(k=>[k,style[k]])),
    format:this.format.value,frames:this.original?{}:root.PTHStudioFrame.read(o.gestorId),preferences:this.preferences,style:{...style,store:D.clean(style.store),cta:D.clean(style.cta)||'Consulta este equipo'},photos:{...this.data.photos}};
  }
  focus(products,o){
   const active=this.ms('active'),series=['series','single','carousel'].includes(o.mode);
   const current=products.find(p=>J.id(p)===this.current)||products[0];
   this.ms('frame').hidden=this.ms('mobileFrame').hidden=!current||!!this.original;
   this.ms('pick').hidden=!current;this.ms('compare').hidden=!current;
   this.workspace?.preview(current,this.original);
   this.ms('compare').textContent=this.original?'Volver a mi diseño':'Ver original';
   if(!current)return;
   this.current=J.id(current);
   const index=series?products.indexOf(current):0;
   if(!this.drag) {
    active.replaceChildren(...products.map((p,i)=>new Option((i+1)+' · '+p.nombre,J.id(p))));
    active.value=this.current;
    const photos=this.ms('photos');photos.replaceChildren();
    const list=A.photos(current);
    if(list.length>1)list.forEach((url,i)=>{
     const b=node('button',''),img=new Image();img.alt='Foto '+(i+1);img.src=D.imageURL(url);
     b.type='button';b.setAttribute('aria-pressed',String(url===(list.includes(o.photos[this.current])?o.photos[this.current]:list[0])));
     b.append(img);b.onclick=()=>{this.data.photos[this.current]=url;this.save(false);};photos.append(b);
    });
   }
   this.publication=this.app.batch.ready?.publications?.[index];
   this.workspace?.caption(this.publication);
   o.publication=this.publication||{index,count:products.length};
   return current;
  }
  describe(caption,o){
   caption.textContent=this.original?'Vista original de la plantilla':o.publication.link?'Lista para compartir · '+o.publication.link:'El enlace de cada tarjeta se crea al preparar.';
  }
  archive(ready) {
   return ready.archives[Number(this.ms('volume').value)||0];
  }
  advance(ready) {
   const select=this.ms('volume'),index=Number(select.value);
   if(ready.archives.length<2)return;
   const next=index+1;
   if(next<ready.archives.length)select.value=String(next);
   this.app.message('Descarga iniciada del ZIP '+next+' de '+ready.archives.length+(next<ready.archives.length?'. Ya puedes descargar la parte siguiente.':'.'));
  }
  buttons(ready,busy){
   this.workspace?.refresh(ready,busy);
   if(this.ms('mobileFrame'))this.ms('frame').disabled=this.ms('mobileFrame').disabled=!!busy;
   this.ms('volume').hidden=!ready||this.app.batch.ready.archives.length<2;
   this.ms('all').disabled=!!busy||!this.app.products.length;
   for(const key of ['link','singleCopy'])this.ms(key).hidden=!ready;
   for(const attr of ['prepare','share','copy','download'])this.$('[data-'+attr+']').disabled ||= !!this.original;
   if(ready) this.$('[data-progress]').hidden=true;
   if(!ready && this.publication && !this.app.batch.ready)this.publication=null;
  }
  order(label,p){
   if(this.$('[data-mode]').value!=='carousel')return;
   const ids=[...this.app.selected],i=ids.indexOf(J.id(p));
   for(const delta of [-1,1]){
    const b=node('button',delta<0?'↑':'↓');b.type='button';b.disabled=!ids[i+delta];
    b.setAttribute('aria-label',(delta<0?'Adelantar ':'Retrasar ')+p.nombre);
    b.onclick=()=>{
     [ids[i],ids[i+delta]]=[ids[i+delta],ids[i]];
     this.current=J.id(p);this.app.selected=new Set(ids);this.app.changed();this.app.render();
    };label.append(b);
   }
  }
  record(result){
   this.ms('volume').replaceChildren(...result.archives.map((_,i)=>new Option('ZIP '+(i+1)+' de '+result.archives.length,i)));
   const entries=result.publications.map(({name,id,link})=>({name,id,link,at:Date.now()}));
   this.data.history=[...entries,...this.data.history].slice(0,2000);this.persist();
   this.ms('metrics').replaceChildren();this.workspace.prepared();
  }
  async metrics(){
   const result=this.ms('metrics'),key=this.storage;
   if(!key||this.app.expired)return;
   this.ms('stats').disabled=true;result.textContent='Consultando tus publicaciones…';
   try{
    const response=await fetch(metricURL,{method:'POST',headers:{'Content-Type':'application/json',Authorization:'Bearer '+J.scope()},
     body:JSON.stringify({action:'stats'}),signal:AbortSignal.timeout(15000)});
    if(!response.ok)throw Error();
    const {rows}=await response.json();
    if(this.storage!==key)return;
    const entries=new Map(rows.map(r=>[r.publication,r]));
    for(const item of this.data.history)if(!entries.has(item.id))entries.set(item.id,{name:item.name,visits:0,orders:0,conversions:0,created_at:new Date(item.at).toISOString(),slug:item.link.split('=')[1]});
    result.replaceChildren();
    if(!entries.size)result.textContent='Todavía no has preparado publicaciones.';
    const totals=new Map();
    for(const r of rows){
     if(!r.name)continue;
     const item=totals.get(r.name)||{name:r.name,visits:0,orders:0};
     item.visits+=Number(r.visits);item.orders+=Number(r.orders);totals.set(r.name,item);
    }
    if(totals.size){
     const sort=node('select',''),ranking=node('div','');
     sort.setAttribute('aria-label','Ordenar productos compartidos');
     sort.add(new Option('Más visitas','visits'));sort.add(new Option('Más pedidos','orders'));
     const draw=()=>{
      ranking.replaceChildren();
      const other=sort.value==='orders'?'visits':'orders';
      for(const item of [...totals.values()].sort((a,b)=>b[sort.value]-a[sort.value]||b[other]-a[other])){
       const line=node('article','');
       line.append(node('strong',item.name),node('div',item.visits+' visitas · '+item.orders+' pedidos'));
       ranking.append(line);
      }
     };
     sort.onchange=draw;draw();
     result.append(node('h3','Productos compartidos'),node('small','Visitas con consentimiento y pedidos verificados desde tus enlaces.'),sort,ranking,node('h3','Por publicación'));
    }
    for(const r of [...entries.values()].sort((a,b)=>Date.parse(b.created_at)-Date.parse(a.created_at))){
     const row=node('article',''),pct=r.visits?Math.round(r.conversions*1000/r.visits)/10:0;
     row.append(node('strong',r.name||'Selección'),node('small',new Date(r.created_at).toLocaleDateString('es')+' · '+r.slug),
      node('div',r.visits+' visitas · '+r.orders+' pedidos · '+pct+'%'));
     if(/^[a-z0-9]{7}$/.test(r.slug)){
      const apply=node('a','Enviar a recompensas');apply.href='/#premiar='+r.slug;
      apply.target='_blank';apply.rel='noopener';row.append(apply);
     }
     result.append(row);
    }
   }catch{if(key===this.storage)result.textContent='No se pudieron consultar las estadísticas. Vuelve a intentarlo.';}
   finally{this.ms('stats').disabled=false;}
  }
  async logo(file){
   if(!file)return;
   const key=this.storage;
   try {
    if(!/^image\/(png|jpeg|webp)$/.test(file.type)||file.size>5*1024*1024)throw Error();
    const image=await createImageBitmap(file),ratio=Math.min(1,240/Math.max(image.width,image.height)),c=document.createElement('canvas');
    c.width=Math.max(1,Math.round(image.width*ratio));c.height=Math.max(1,Math.round(image.height*ratio));
    c.getContext('2d').drawImage(image,0,0,c.width,c.height);image.close();
    if(!key||key!==this.storage)return;
    this.snapshot();this.style.logo=c.toDataURL('image/webp',.9);this.save();
   }catch{this.app.message('Elige una imagen PNG, JPG o WebP de hasta 5 MB.',true);}
   finally{this.ms('upload').value='';}
  }
  async clipboard(field){
   if(!this.app.batch.valid()||!this.publication)return;
   const value=this.publication[field];
   try{await navigator.clipboard.writeText(value);this.app.message('Copiado. Ya puedes pegarlo en WhatsApp.');}
   catch{const input=node('textarea',value);this.holder.append(input);input.select();this.app.message('Selecciona y copia el texto bajo la tarjeta.');}
  }
  updateParts(){
   const select=this.ms('part'),last=select.value;
   const ids=(this.holder.querySelector('canvas')?.regions||[]).map(b=>b.id);
   select.replaceChildren(...ids.map(id=>new Option(parts[id]||'Equipo '+(Number(id.slice(4))+1),id)));
   select.value=ids.includes(last)?last:ids.includes('photo')?'photo':ids[0];
  }
  move(x,y,reset=false){
   if(this.n!==2||this.original)return;
   const id=this.ms('part').value,part=this.holder.querySelector('canvas')?.regions?.find(r=>r.id===id);
   if(!part)return;
   this.snapshot();this.style.offsets[id]=reset?[0,0]:A.position(part,[part.dx+x,part.dy+y]);this.save(false);
  }
  bind(){
   const {$,ms,app}=this,on=(key,fn)=>ms(key).onclick=fn;
   for(let i=0;i<3;i++)on('level'+i,()=>this.level(i));
   app.host.addEventListener('change',event=>{
    const input=event.target;
    if(input===this.theme||input===this.format){
     if(this.library)this.library.touched=true;
     const current=this.style;
     this.original=false;this.previous=null;this.style=this.get();
     if(input===this.format&&customized(current)){this.style={...current,offsets:{}};this.rememberClassic();this.data.variants[this.key()]=copy(this.style);this.persist();}
     this.sync();
    }else if(input.dataset.option){
     this.snapshot();this.style[input.dataset.option]=input.checked;this.data.variants[this.key()]=copy(this.style);this.original=false;this.persist();
    }
   },true);
   for(const input of app.host.querySelectorAll('[data-edit]')){
    const k=input.dataset.edit;
    input.addEventListener('input',()=>{
     this.snapshot();this.style[k]=input.type==='checkbox'?input.checked:ranges[k]?Number(input.value):input.value;
     if(ranges[k])this.$('[data-value="'+k+'"]').value=input.value+(k==='photoSize'?'%':' px');
     this.save(false);
    });
   }
   on('all',()=>{
    if(!app.products.length||app.expired)return;
    this.original=false;this.workspace.generatingAll();$('[data-mode]').value='series';app.modeUI();app.select(app.products);app.prepare(0);
   });
   ms('active').onchange=e=>{this.current=e.target.value;app.preview();};
   ms('upload').onchange=e=>this.logo(e.target.files[0]);
   on('unlogo',()=>{this.snapshot();delete this.style.logo;this.style.logo='';this.save();});
   on('brand',()=>{
    this.data.variants[this.key()]=copy(this.style);
    this.data.favorite=this.key();this.data.savedStyle=copy(this.style);
    this.data.presets??={};
    this.data.presets[this.format.value==='story'?'story':'card']={key:this.key(),style:copy(this.style)};
    this.data.brand=Object.fromEntries([...fields,'logo','showPhone'].map(k=>[k,this.style[k]]));
    ms('favorite').disabled=false;
    if(this.persist())app.message('Estilo guardado para compartir. Revisa el estado de sincronización.');
   });
   on('favorite',()=>{
    if(!this.data.favorite)return;
    [this.theme.value,this.format.value]=this.data.favorite.split('.');
    this.style=this.get();this.snapshot();this.style=copy(this.data.savedStyle||this.style);
    this.save();app.message('Estilo favorito aplicado.');
   });
   on('reset',()=>{this.snapshot();this.style=defaults(this.theme.value,this.format.value);this.style.logo='';this.save();});
   on('undo',()=>{if(this.previous){this.style=this.previous;this.previous=null;this.save();}});
   on('apply',()=>{
    const before=copy(this.data.variants);
    for(const theme of Object.keys(D.themes))for(const format of versions){
     const key=theme+'.'+format;
     this.data.variants[key]={...this.style,offsets:before[key]?.offsets||{}};
    }
    this.applied=before;ms('revert').hidden=false;
    if(this.persist())app.message('Estilo aplicado a las 12 variantes. Se mantienen sus posiciones.');
   });
   ms('apply').insertAdjacentHTML('afterend',button('revert','Deshacer en todas'));ms('revert').hidden=true;
   on('revert',()=>{this.data.variants=this.applied;this.style=this.get();this.save();ms('revert').hidden=true;});
   on('save',()=>{
    const name=ms('name').value.trim();
    if(!name){ms('name').focus();return app.message('Escribe un nombre para guardar el diseño.',true);}
    this.data.templates.unshift({id:crypto.randomUUID(),at:Date.now(),name,key:this.key(),style:copy(this.style)});
    if(this.persist()){ms('name').value='';app.message('Diseño guardado en este dispositivo.');}this.sync();ms('templates').value='0';
   });
   on('duplicate',()=>{
    const t=this.data.templates[ms('templates').value];if(!t)return;
    this.data.templates.unshift({...copy(t),id:crypto.randomUUID(),at:Date.now(),name:('Copia de '+t.name).slice(0,40)});
    this.persist();this.sync();ms('templates').value='0';ms('name').value=this.data.templates[0].name;
    app.message('Copia creada.');
   });
   on('update',()=>{
    const t=this.data.templates[ms('templates').value];if(!t)return;
    if(!root.confirm('¿Actualizar «'+t.name+'» con la variante actual?'))return;
    t.style=copy(this.style);t.name=ms('name').value.trim()||t.name;t.key=this.key();t.at=Date.now();
    this.persist();this.sync();ms('name').value='';app.message('Diseño actualizado.');
   });
   ms('templates').onchange=()=>{ms('name').value=''};
   on('use',()=>{
    const template=this.data.templates[ms('templates').value];if(!template)return;
    [this.theme.value,this.format.value]=template.key.split('.');
    this.style=this.get();this.snapshot();this.style=copy(template.style);this.save();ms('name').value=template.name;this.workspace.used();
   });
   on('delete',()=>{
    const index=ms('templates').value;if(index==='')return;
    ms('name').value='';const [removed]=this.data.templates.splice(Number(index),1);
    this.persist();this.sync();app.message('Diseño eliminado.');
    ms('recover').hidden=false;on('recover',()=>{this.data.templates.unshift(removed);this.persist();this.sync();ms('recover').hidden=true;});
   });
   ms('delete').insertAdjacentHTML('afterend',button('recover','Recuperar'));ms('recover').hidden=true;
   on('compare',()=>{this.original=!this.original;app.preview();app.buttons();});
   on('singleCopy',()=>this.clipboard('text'));on('link',()=>this.clipboard('link'));on('stats',()=>this.metrics());
   const moves=[[-8,0],[0,-8],[8,0],[0,8]];
   moves.forEach((d,i)=>on('move'+i,()=>this.move(...d)));on('center',()=>this.move(0,0,true));
   this.holder.onkeydown=e=>{
    const d=moves[['ArrowLeft','ArrowUp','ArrowRight','ArrowDown'].indexOf(e.key)];
    if(d&&this.n===2){e.preventDefault();this.move(...d);}
   };
   this.holder.onpointerdown=e=>{
    if(this.n!==2||this.original||!e.target.regions||this.drag)return;
    const rect=e.target.getBoundingClientRect(),scale=1080/rect.width,x=(e.clientX-rect.left)*scale,y=(e.clientY-rect.top)*scale;
    const part=[...e.target.regions].reverse().find(r=>x>=r.x+r.dx && x<=r.x+r.dx+r.w && y>=r.y+r.dy && y<=r.y+r.dy+r.h);
    if(!part)return;
    this.holder.setPointerCapture(e.pointerId);ms('part').value=part.id;
    this.snapshot();this.drag={part,scale,x:e.clientX,y:e.clientY,pointer:e.pointerId};
   };
   this.holder.onpointermove=e=>{
    const d=this.drag;if(!d||e.pointerId!==d.pointer)return;
    const r=d.part;
    this.style.offsets[r.id]=A.position(r,[r.dx+(e.clientX-d.x)*d.scale,r.dy+(e.clientY-d.y)*d.scale]);
    if(!this.frame)this.frame=requestAnimationFrame(()=>{this.frame=null;if(this.drag)app.preview();});
   };
   this.holder.onlostpointercapture=()=>{
    if(!this.drag)return;
    this.drag=null;this.save(false);
   };
  }
 }
 root.PTHStudioEditor=Editor;
})(window);
