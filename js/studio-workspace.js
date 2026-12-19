/* One editor and selection across phone and desktop. Move existing controls,
   including their handlers, and put them back on a wide screen. */
(function(root){
 'use strict';
 const el=(tag,text,cls)=>{const n=document.createElement(tag);if(text)n.textContent=text;if(cls)n.className=cls;return n};
 const button=(text,fn,cls)=>{const b=el('button',text,cls);b.type='button';b.onclick=fn;return b};
 const show=(n,visible)=>{n.hidden=!visible};
 const pressed=(n,active)=>n.setAttribute('aria-pressed',String(active));
 const icon=path=>'<svg aria-hidden="true" viewBox="0 0 24 24" width="19" height="19" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" fill="none"><path d="'+path+'"/></svg>';
 const symbols=['M9 4q1 7 8 8-7 1-8 8-1-7-8-8 7-1 8-8M19 2v6m-3-3h6m-2 11v5m-2.5-2.5h5',
  'M4 4h7l2 3h8v13H3V4zM7 12h10m-10 4h6',
  'M6 2h14v16H6zM3 6v15h13M9 6h8m-8 4h8m-8 4h4',
  'M3 3v18h18M8 16v-5m5 5V5m5 11V8'];
 const tabs=(parent,labels,pick)=>labels.map((text,i)=>{const b=button(text,()=>pick(i));parent.append(b);return b});
 class Workspace{
  constructor(editor){
   this.e=editor;this.app=editor.app;this.host=this.app.host;
   const {ms,$}=editor;
   this.media=root.matchMedia('(max-width: 1039px)');
   this.mobile=this.media.matches;this.anchors=[];this.page=0;this.step=0;this.tool=-1;
   this.mode=$('[data-mode]');this.actions=$('.pth-studio-actions');
   this.controls=$('.pth-studio-controls-body');
   this.heading=$('.pth-studio-heading');this.layout=$('.pth-studio-layout');
   this.heading.insertAdjacentHTML('afterend','<div class="ms-bar"><nav aria-label="Magic Studio"></nav><button data-ms="cloud" type="button" aria-live="polite" title="Volver a sincronizar">Comprobando la cuenta…</button></div><section class="ms-history" hidden><h2>Mis publicaciones</h2><p>Enlaces de tus tarjetas preparadas. Copia el enlace para volver a compartirlo.</p><div></div></section>');
   this.nav=tabs($('.ms-bar nav'),['Crear','Mis diseños','Publicaciones','Estadísticas'],i=>this.section(i));
   this.nav.forEach((n,i)=>n.insertAdjacentHTML('afterbegin',icon(symbols[i])));
   this.nav[2].setAttribute('aria-label','Mis publicaciones');
   this.historyPanel=$('.ms-history');
   this.templates=ms('templates').closest('section');this.stats=$('.ms-stats');
   this.templates.classList.add('ms-library');
   this.templates.querySelector('h3').insertAdjacentHTML('afterend','<p class="pth-studio-hint">Guarda la variante actual con un nombre. Para editar una, toca Usar y después Actualizar diseño.</p>');
   this.stats.querySelector('h3').textContent='Estadísticas';
   this.shell=el('div',null,'ms-mobile');this.layout.before(this.shell);
   this.shell.innerHTML='<nav class="ms-progress" aria-label="Pasos de creación"></nav>'+
    '<div class="ms-scroll ms-choose"><h2>Elige productos</h2><div class="ms-kinds"></div><div class="ms-mode"></div><div class="ms-products"></div><div class="ms-order"></div></div>'+
    '<div class="ms-edit"><div class="ms-formats"></div><div class="ms-stage"><button type="button" aria-label="Ampliar tarjeta" class="ms-zoom">⛶</button></div>'+
    '<div class="ms-scroll ms-tray"><div class="ms-looks"><div class="ms-row"><h3>Plantilla</h3><button type="button" class="ms-save-style">Guardar estilo</button><button type="button" class="ms-fave">☆ Mi estilo</button></div><div class="ms-themes"></div></div>'+
    '<div class="ms-tools"></div><div class="ms-panels"><div></div><div></div><div></div><div></div></div><div class="ms-sending"><h3>Lista para compartir</h3><p>Tu ganancia es privada. Elige WhatsApp al compartir o descarga las imágenes.</p><div class="ms-text"></div></div><div class="ms-photoslot"></div><div class="ms-extras"></div></div></div>'+
    '<div class="ms-scroll ms-files"></div><div class="ms-scroll ms-results"></div>';
   this.steps=tabs($('.ms-progress'),['Productos','Diseño','Compartir'],i=>this.go(i));
   this.kinds=tabs($('.ms-kinds'),['Un producto','Varios','Todo el catálogo'],i=>this.selectMode(i));
   this.formats=tabs($('.ms-formats'),['Historia','Vertical','Cuadrado'],i=>this.change(editor.format,['story','portrait','square'][i]));
   this.themes=tabs($('.ms-themes'),['Azul','Grafito','Claro','Oliva'],i=>this.change(editor.theme,editor.theme.options[i].value));
   this.themes.forEach((b,i)=>{
    const sample=el('span',null,'ms-sample');
    sample.append(el('img'));sample.firstChild.alt='';b.prepend(sample);
    b.setAttribute('aria-label',editor.theme.options[i].textContent);
   });
   this.tools=tabs($('.ms-tools'),['Aspecto','Textos','Datos','Avanzado'],i=>this.panel(i));
   this.next=button('Diseñar tarjeta →',()=>this.go(1),'ms-next pth-studio-primary');
   this.custom=button('Personalizar',()=>this.panel(this.tool===-1?0:-1),'ms-customize');
   this.another=button('Otra tarjeta',()=>{this.e.$('[data-clear]').click();this.go(0);this.e.$('.ms-choose').scrollTop=0},'ms-another');
   this.actions.querySelector('div').prepend(this.next,this.custom);
   this.actions.querySelector('div').append(this.another);
   $('.ms-save-style').onclick=()=>{ms('brand').click();this.refresh()};
   $('.ms-fave').onclick=()=>{
    if(!editor.data.favorite){this.panel(1);ms('brand').scrollIntoView({block:'nearest'});return}
    ms('favorite').click();this.panel(-1);
   };
   $('.ms-zoom').onclick=()=>this.zoom();
   this.mode.addEventListener('change',()=>{this.all=false;this.refresh()});
   this.host.addEventListener('change',event=>{
    if(event.target===editor.theme||event.target===editor.format)this.refresh();
   });
   this.host.addEventListener('click',event=>{
    if(event.target.closest('[data-clear],[data-select-results],.pth-studio-product-choice,.pth-studio-selected-row button'))this.all=false;
   },true);
   this.media.addEventListener('change',()=>{this.mobile=this.media.matches;this.arrange()});
   this.arrange();
  }
  start(){
   if(this.mobile&&!this.app.selected.size){this.mode.value='single';this.app.modeUI()}
   this.history();this.refresh();
  }
  expire(){
   this.host.querySelector('dialog')?.close();this.actions.hidden=false;
   this.host.classList.add('ms-expired');this.historyPanel.replaceChildren();
  }
  change(input,value){
   input.value=value;input.dispatchEvent(new Event('change',{bubbles:true}));this.refresh();
  }
  move(node,into){
   const anchor=document.createComment('studio control');node.before(anchor);
   this.anchors.push(()=>anchor.replaceWith(node));into.append(node);
  }
  arrange(){
   const {$,ms}=this.e;
   for(const undo of this.anchors.reverse())undo();this.anchors=[];
   this.host.classList.toggle('ms-narrow',this.mobile);
   this.historyPanel.hidden=true;this.layout.hidden=this.mobile;
   this.shell.hidden=!this.mobile;
   if(!this.mobile){
    this.actions.hidden=false;
    this.e.level(this.level??this.e.n);
    $('[data-controls-details]').open=true;
    this.section(0);return;
   }
   this.level=this.e.n;
   const move=(n,to)=>this.move(n,typeof to==='string'?$(to):to);
   const panels=$('.ms-panels').children;
   const options=el('details',null,'ms-bulk');
   options.append(el('summary','Seleccionar por grupos y otras acciones'));
   $('.pth-studio-filter').after(options);
   this.anchors.push(()=>options.remove());
   move($('.pth-studio-selection'),options);
   move(this.mode.closest('label'),'.ms-mode');
   move($('[data-composition]'),'.ms-mode');
   move($('.pth-studio-picker'),'.ms-products');
   move($('.ms-stats'),'.ms-results');
   move($('.pth-studio-review-list'),'.ms-order');
   move($('[data-refresh]'),'.ms-order');move($('[data-verified]'),'.ms-order');
   move($('[data-preview]'),'.ms-stage');
   move(ms('pick'),'.ms-photoslot');
   move($('.ms-preview-tools'),'.ms-extras');
   move(this.templates,'.ms-files');
   const sizes=$('[data-edit=photoSize]').closest('section');
   const colors=$('.ms-colors');
   move(sizes,panels[0]);move(colors,panels[0]);move($('[data-edit=font]').closest('label'),panels[0]);
   move($('.ms-brand'),panels[1]);
   move(this.controls.querySelector('fieldset'),panels[2]);
   move($('[data-edit=png]').closest('section'),panels[2]);
   move($('.ms-advanced'),panels[3]);
   this.section(0);this.panel(-1);this.refresh();
  }
  section(i){
   const {ms,$}=this.e;
   this.page=i;
   this.nav.forEach((n,j)=>pressed(n,j===i));
   this.historyPanel.hidden=i!==2;
   this.shell.hidden=!this.mobile||i===2;
   this.layout.hidden=this.mobile||i===2;
   this.actions.hidden=this.mobile?i!==0&&i!==1:i===2;
   if(i===2)this.history(true);
   if(i===3)ms('stats').click();
   if(this.mobile){
    this.shell.dataset.tab=i;
    this.refresh();
   }else if(i===1||i===3){
    $('[data-controls-details]').open=true;
    (i===1?this.templates:this.stats).scrollIntoView({block:'center'});
   }else if(!i&&this.app.profile)this.heading.scrollIntoView();
  }
  selectMode(i){
   const app=this.app;
   if(i===1&&this.all)app.selected.clear();
   if(!i&&app.selected.size>1){
    const keep=app.selected.has(this.e.current)?this.e.current:[...app.selected][0];
    app.selected=new Set([keep]);
   }
   this.change(this.mode,i===0?'single':'series');
   this.all=i===2;
   if(this.all)app.select(app.products);else app.render();
  }
  go(step){
   if(step&&(!this.app.selected.size||this.app.loading)){
    this.app.message('Elige al menos un producto para diseñar.');return;
   }
   if(step)try{root.PTHStudioJobs.validate(this.app.selectedProducts(),this.app.options())}
   catch(error){this.app.message(error.message,true);return}
   if(step===2&&!this.app.batch.valid()){
    if(this.step===0){this.go(1);return}
    this.e.$('[data-prepare]').click();return;
   }
   this.step=step;this.panel(-1);this.section(0);
  }
  panel(index){
   this.tool=index;
   if(!this.mobile)return;
   if(this.e.original&&index===-1){this.e.original=false;this.app.preview();this.app.buttons()}
   this.e.level(index===3?2:1);
   this.e.$('.ms-tray').scrollTop=0;this.refresh();
  }
  generatingAll(){
   if(!this.mobile)return;
   this.all=true;this.step=1;this.section(0);this.panel(-1);
  }
  used(){
   if(this.mobile)this.go(this.app.selected.size?1:0);
  }
  prepared(){
   if(!this.mobile)return;
   this.step=2;this.tool=-1;this.e.level(1);
   this.e.$('.ms-tray').scrollTop=0;this.section(0);
  }
  refresh(ready=this.app.batch.valid(),busy=this.app.loading||this.app.preparing||this.app.batch.busy){
   if(!this.mobile||this.app.expired)return;
   const {$,ms}=this.e, count=this.app.selected.size;
   if(this.step===2&&!ready&&!this.app.sharing)this.step=count?1:0;
   const prepare=$('[data-prepare]');
   const action=count>1?'Preparar selección':'Preparar tarjeta';
   if((!this.app.batch.job?.entries.length||ready)&&prepare.textContent!==action)prepare.textContent=action;
   const countText=$('[data-count]');
   if(count===1)countText.textContent=countText.textContent.replace('1 seleccionados','1 seleccionado');

   const editing=this.step===1, sending=this.step===2, creating=this.page===0;
   this.shell.dataset.step=this.step;
   this.shell.dataset.kind=this.mode.value==='single'?'single':this.all?'all':'many';
   this.shell.dataset.tool=this.tool;
   this.actions.dataset.step=this.step;
   this.actions.dataset.tab=this.page;
   this.steps.forEach((b,i)=>{pressed(b,i===this.step);b.disabled=i>0&&!count||i===2&&this.step===0&&!ready;b.dataset.done=i<this.step});
   this.kinds.forEach((b,i)=>{pressed(b,i===(this.mode.value==='single'?0:this.all?2:1));b.disabled=!!busy});
   show($('.ms-mode'),this.mode.value!=='single'&&!this.all);
   this.next.textContent=count?(count===1?'Diseñar tarjeta':'Diseñar con '+count+' productos')+' →':'Elige un producto';
   show($('.ms-fave'),!!this.e.data.favorite);
   this.next.disabled=!count||!!busy;
   const label=this.tool===-1?'Personalizar':'Listo';
   if(this.custom.textContent!==label)this.custom.textContent=label;
   this.tools.forEach((b,i)=>pressed(b,this.tool===i));
   Array.from($('.ms-panels').children).forEach((n,i)=>show(n,this.tool===i&&editing));
   this.themes.forEach((b,i)=>pressed(b,this.e.theme.selectedIndex===i));
   this.formats.forEach((b,i)=>pressed(b,this.e.format.value===['story','portrait','square'][i]));
   show(this.next,creating&&!this.step);show(this.custom,creating&&editing);show(this.another,creating&&sending);
   show($('.ms-photoslot'),sending||editing&&this.tool===0);
   show($('.ms-extras'),sending||editing&&this.tool!==-1);
   if(!creating&&this.page===1)this.actions.dataset.step='library';
   if(this.page===1)show(this.custom,false);
  }
  preview(product,original){
   if(!this.mobile)return;
   for(const b of this.themes){
    const img=b.querySelector('img');
    try{const url=product?root.PTHStudioDesigns.imageURL(product.thumbnail):'';if(url&&img.src!==url)img.src=url}catch{}
   }
   this.e.$('.ms-stage').classList.toggle('ms-original',!!original);
  }
  caption(publication){
   this.e.$('.ms-text').textContent=publication?.text||'';
  }
  zoom(){
   const canvas=this.e.holder.querySelector('canvas');if(!canvas)return;
   const d=el('dialog',null,'ms-full'),copy=el('canvas');
   copy.width=canvas.width;copy.height=canvas.height;copy.getContext('2d').drawImage(canvas,0,0);
   d.append(copy,button('Cerrar',()=>d.close()));d.onclose=()=>d.remove();
   this.host.append(d);d.showModal();
  }
  history(reset=false){
   if(this.historyPanel.hidden)return;
   if(reset)this.limit=30;
   const list=this.historyPanel.querySelector('div'),items=this.e.data.history;
   list.replaceChildren();
   if(!items.length)list.append(el('p','Cuando prepares una tarjeta, aquí aparecerá su enlace.'));
   for(const h of items.slice(0,this.limit)){
    if(!/^[a-z0-9]{7}$/.test(h.id))continue;
    const article=el('article'),link='https://paratuhogar.org/?s='+h.id;
    const a=el('a',link);a.href=link;a.rel='noopener';a.target='_blank';
    const copy=button('Copiar enlace',async()=>{
     try{await navigator.clipboard.writeText(link);copy.textContent='Copiado'}
     catch{const range=document.createRange();range.selectNodeContents(a);getSelection().removeAllRanges();getSelection().addRange(range);copy.textContent='Copia el texto seleccionado'}
    });
    article.append(el('strong',h.name),el('small',new Date(h.at).toLocaleString('es')),a,copy);
    list.append(article);
   }
   if(items.length>this.limit)list.append(button('Ver más',()=>{this.limit+=30;this.history()}));
  }
 }
 root.PTHStudioWorkspace=Workspace;
})(window);
