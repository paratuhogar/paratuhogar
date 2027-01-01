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
   this.campaign=el('details',null,'ms-campaign');
   this.campaign.innerHTML='<summary>Campaña de venta · Opcional</summary><div></div>';
   this.controls.prepend(this.campaign);
   this.campaign.ontoggle=async()=>{
    if(!this.campaign.open||this.campaignFields)return;
    const host=this.campaign.lastElementChild;
    host.textContent='Cargando canales…';
    try{
     const module=await import('./campaigns.mjs');
     if(this.app.expired)return;
     host.innerHTML=module.fields(true)+'<small>Cada tarjeta individual lleva al producto. Una tarjeta con varios equipos lleva a tu tienda. Comparte la imagen junto con el enlace que se crea al preparar. Consulta los resultados en Mi tienda y ventas → Campañas.</small>';
     this.campaignFields=host;
     host.querySelector('input').disabled=true;
     const update=()=>{
      const channel=host.querySelector('select').value;
      host.querySelector('input').disabled=!channel;
      this.campaign.firstElementChild.textContent='Campaña de venta · '+(module.channels[channel]||'Opcional');
      this.app.changed();this.app.preview();
     };
     host.querySelector('select').onchange=host.querySelector('input').oninput=update;
    }catch{host.textContent='Comprueba tu conexión. Cierra y vuelve a abrir esta sección.'}
   };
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
    '<div class="ms-scroll ms-choose"><div class="ms-row ms-intro"><h2>Elige productos</h2></div><div class="ms-search">'+icon('M21 21l-5-5M18 10.5a7.5 7.5 0 1 1-15 0 7.5 7.5 0 1 1 15 0')+'</div><div class="ms-quick"></div><div class="ms-chips"></div><div class="ms-bulk"></div><div class="ms-products"></div></div>'+
    '<div class="ms-edit"><div class="ms-sent"><i>✓</i><h2>Lista para compartir</h2><p>Tu ganancia queda fuera del anuncio.</p></div><div class="ms-formats"></div><div class="ms-stage"><button type="button" aria-label="Ampliar tarjeta" class="ms-zoom">⛶</button></div>'+
    '<div class="ms-scroll ms-tray"><div class="ms-looks"><div class="ms-row"><h3>Plantilla</h3><button type="button" class="ms-save-style">Guardar estilo</button><button type="button" class="ms-fave">☆ Mi estilo</button></div><div class="ms-themes"></div></div>'+
    '<div class="ms-tools"></div><div class="ms-panels"><div></div><div></div><div></div><div></div></div><div class="ms-sending"><div class="ms-row"><h3>Anuncio para WhatsApp</h3><div class="ms-copyhere"></div></div><div class="ms-text"></div></div><div class="ms-photoslot"></div><div class="ms-extras"></div></div></div>'+
    '<div class="ms-scroll ms-files"></div><div class="ms-scroll ms-results"></div>';
   this.steps=tabs($('.ms-progress'),['Producto','Diseño','Compartir'],i=>this.go(i));
   this.steps.slice(1).forEach(b=>b.before(el('i')));
   this.formats=tabs($('.ms-formats'),['Historia','Vertical','Cuadrado'],i=>this.change(editor.format,['story','portrait','square'][i]));
   this.themes=tabs($('.ms-themes'),['Azul','Grafito','Claro','Oliva'],i=>this.change(editor.theme,editor.theme.options[i].value));
   this.themes.forEach((b,i)=>{
    const sample=el('span',null,'ms-sample');
    sample.append(el('img'));sample.firstChild.alt='';b.prepend(sample);
    b.setAttribute('aria-label',editor.theme.options[i].textContent);
   });
   this.tools=tabs($('.ms-tools'),['Aspecto','Textos','Datos','Avanzado'],i=>this.panel(i));
   this.next=button('Diseñar tarjeta →',()=>this.go(1),'ms-next pth-studio-primary');
   this.custom=button('',()=>this.panel(this.tool===-1?0:-1),'ms-customize');
   this.another=button('＋ Otra tarjeta',()=>{this.e.$('[data-clear]').click();this.go(0);this.e.$('.ms-choose').scrollTop=0},'ms-another');
   this.actions.querySelector('div').prepend(this.next,this.custom);
   this.actions.querySelector('div').append(this.another);
   $('.ms-save-style').onclick=()=>{ms('brand').click();this.refresh()};
   $('.ms-fave').onclick=()=>{
    if(!editor.data.favorite){this.panel(1);ms('brand').scrollIntoView({block:'nearest'});return}
    ms('favorite').click();this.panel(-1);
   };
   $('.ms-zoom').onclick=()=>this.zoom();
   this.buildPhone();
   this.mode.addEventListener('change',()=>this.refresh());
   this.host.addEventListener('change',event=>{
    if(event.target===editor.theme||event.target===editor.format)this.refresh();
   });
   this.media.addEventListener('change',()=>{this.mobile=this.media.matches;this.arrange()});
   this.arrange();
  }
  buildPhone(){
   const {ms,$}=this.e;
   this.top=el('header',null,'ms-top');
   this.heading.before(this.top);
   const back=button('',()=>{
    if(this.page)return this.section(0);
    if(this.tool>=0)return this.panel(-1);
    if(this.step)return this.go(this.step-1);
    $('[data-close]').click();
   },'ms-back');
   back.innerHTML=icon('M19 12H5m7-7-7 7 7 7');back.setAttribute('aria-label','Volver');
   const title=el('h1','Magic Studio');
   title.insertAdjacentHTML('afterbegin',icon(symbols[0]));
   this.more=button('',()=>this.sheet('Magic Studio',this.menu),'ms-more');
   this.more.setAttribute('aria-label','Más opciones');this.more.setAttribute('aria-haspopup','dialog');
   this.more.innerHTML=icon('M4 12h.1M12 12h.1M20 12h.1');
   const tutorial=contextStep=>{
    const help=button('?',async()=>{
     const current=()=>this.app.profile&&!this.app.expired&&window.PTHSecureData.token()&&window.PTHSecureData.accountId()===this.app.profile.id?this.app.profile.id:null;
     const id=current();
     if(!id)return this.app.message('Espera a que cargue tu cuenta para abrir la guía.');
     try{await (await import('./academy.mjs?v=20270101-campanas1')).open({id,current,trigger:help,scope:'studio',focus:'studio',contextStep})}
     catch{this.app.message('No pudimos abrir la guía. Revisa tu conexión.')}
    },'ms-academy');
    help.setAttribute('aria-label','Ayuda de Magic Studio');help.setAttribute('aria-haspopup','dialog');
    return help;
   };
   this.top.append(back,title,tutorial(),this.more);
   this.heading.querySelector('[data-close]').before(tutorial());
   this.park=el('div');this.park.hidden=true;this.host.append(this.park);
   this.menu=el('div',null,'ms-options');this.filters=el('div',null,'ms-filters');
   this.order=el('div',null,'ms-checklist');
   this.park.append(this.menu,this.filters,this.order);
   this.menu.append(button('Volver al catálogo',()=>$('[data-close]').click(),'ms-exit'));
   this.menu.addEventListener('click',event=>{if(event.target.closest('nav button'))this.dismiss()},true);
   this.feedback=button('',()=>ms('cloud').click(),'ms-feedback');
   this.feedback.hidden=true;this.feedback.setAttribute('aria-live','polite');this.top.after(this.feedback);
   const state=ms('cloud');
   const help=tutorial(2);
   help.removeAttribute('aria-label');help.className='';help.dataset.guideTip='studio';
   help.textContent='Academia · Revisar el diseño';
   help.style.cssText='min-height:44px;padding:8px 12px;color:#174888;background:#eaf2ff;font-weight:700';
   help.hidden=true;this.feedback.after(help);
   new MutationObserver(()=>{
    help.hidden=state.dataset.state!=='error';
    this.more.dataset.state=state.dataset.state;
    this.feedback.textContent=state.textContent;
    this.feedback.dataset.state=state.dataset.state;
    if(state.dataset.state==='ok'&&this.notify){
     this.notify=false;clearTimeout(this.noticeTimer);
     this.noticeTimer=setTimeout(()=>{if(state.dataset.state==='ok')this.feedback.hidden=true},2300);
     this.feedback.hidden=false;
    }else this.feedback.hidden=state.dataset.state!=='error'&&!this.notify;
   }).observe(state,{childList:true,attributes:true,attributeFilter:['data-state']});
   this.host.addEventListener('click',event=>{
    if(!this.mobile)return;
    if(event.target.closest('[data-ms=brand],[data-ms=save],[data-ms=duplicate],[data-ms=update],[data-ms=delete],[data-ms=recover]')){
     this.notify=true;
     clearTimeout(this.noticeTimer);
     this.noticeTimer=setTimeout(()=>{this.notify=false;if(state.dataset.state!=='error')this.feedback.hidden=true},5000);
    }
    if(event.target.closest('[data-select-all],[data-select-results]')&&this.mode.value==='single'){
     this.mode.value='series';this.app.modeUI();
    }
    if(event.target.closest('[data-clear]')){
     $('[data-only]').checked=false;
     this.mode.value='series';this.app.modeUI();
    }
    if(event.target.closest('[data-ms=all]'))this.dismiss();
   },true);
   this.filterButton=button('Filtros',()=>this.sheet('Filtros',this.filters),'ms-filter-link');
   this.filterButton.insertAdjacentHTML('afterbegin',icon('M3 7h4m4 0h10M3 17h10m4 0h4M7 4h4v6H7zM13 14h4v6h-4z'));
   $('.ms-intro').append(this.filterButton);
   const fields=el('div',null,'ms-fields');
   this.filters.append(fields,button('Limpiar filtros',()=>this.resetFilters()),button('Ver resultados',()=>this.dismiss(),'pth-studio-primary'));
   this.quick=tabs($('.ms-quick'),['Todos','Favoritos','Recientes'],i=>{
    this.change($('[data-collection]'),['all','favorites','recent'][i]);
   });
   ['M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z',
    'm12 2 3 6.5 7 1-5 5 1.2 7-6.2-3.4-6.2 3.4 1.2-7-5-5 7-1z',
    'M3 6v5h5M3 11a9 9 0 1 1 2 7m7-11v5l4 2'].forEach((path,i)=>this.quick[i].insertAdjacentHTML('afterbegin',icon(path)));
   this.ticket=el('section',null,'ms-ticket');
   this.review=button('',()=>this.sheet('Tu selección',this.order),'ms-review');
   this.ticket.append(this.review,el('div',null,'ms-mode'));
   this.actions.querySelector('div').before(this.ticket);
   this.host.addEventListener('change',event=>{
    if(!this.mobile||event.target!==this.mode)return;
    if(['bundle','multi','compare'].includes(this.mode.value))this.sheet('Tu selección',this.order);
   });
   this.tools[0].parentElement.insertAdjacentHTML('beforebegin','<div class="ms-row ms-tool-heading"><h3>Personalizar</h3><button type="button">Cancelar</button></div>');
   $('.ms-tool-heading button').onclick=()=>{
    if(this.beforeStyle){
     this.e.style=this.beforeStyle;this.e.previous=null;this.e.save();
    }
    this.panel(-1);
   };
   this.palette=el('div',null,'ms-palette');
   const colors=['#204a86','#613ce7','#104547','#ba4336','#1b2439','#a15f23'];
   colors.forEach((hex,i)=>{
    const swatch=button('',()=>{
     const input=$('[data-edit=banner]');
     input.value=hex;input.dispatchEvent(new Event('input',{bubbles:true}));
    });
    swatch.style.backgroundColor=hex;swatch.dataset.hex=hex;
    swatch.setAttribute('aria-label',['Azul','Violeta','Verde','Rojo','Grafito','Ocre'][i]);
    this.palette.append(swatch);
   });
   this.palette.prepend(el('strong','Color principal'));
   this.host.addEventListener('input',event=>{if(event.target.matches('[data-edit=banner]'))this.swatches()});
   this.saveStyle=button('Guardar estilo',()=>{ms('brand').click();this.beforeStyle=structuredClone(this.e.style)},'ms-store');
   this.saveStyle.insertAdjacentHTML('afterbegin',icon('m12 2 3 6.5 7 1-5 5 1.2 7-6.2-3.4-6.2 3.4 1.2-7-5-5 7-1z'));
   this.next.before(this.saveStyle);
   this.formats.forEach((b,i)=>b.insertAdjacentHTML('afterbegin',icon(['M6 2h12v20H6z','M4 2h16v20H4z','M3 3h18v18H3z'][i])));
   $('.ms-zoom').innerHTML=icon('M4 9V4h5m6 0h5v5m0 6v5h-5m-6 0H4v-5');
  }
  swatches(){
   for(const b of this.palette.querySelectorAll('button')){
    const current=this.e.field('banner').value;
    pressed(b,current===b.dataset.hex);
   }
  }
  sheet(title,content){
   this.dismiss();
   const dialog=el('dialog',null,'ms-sheet'),bar=el('div',null,'ms-row');
   const close=button('×',()=>this.dismiss());close.setAttribute('aria-label','Cerrar');
   bar.append(el('h2',title),close);
   dialog.append(bar,content);
   if(content===this.order)dialog.append(button('Listo',()=>this.dismiss(),'pth-studio-primary'));
   this.host.append(dialog);this.openSheet={dialog,content};
   dialog.setAttribute('aria-label',title);
   dialog.oncancel=event=>{event.preventDefault();this.dismiss()};
   dialog.onclick=event=>{if(event.target===dialog&&event.clientY<dialog.getBoundingClientRect().top)this.dismiss()};
   dialog.showModal();
  }
  dismiss(){
   if(!this.openSheet)return;
   const {dialog,content}=this.openSheet;
   this.openSheet=null;dialog.close();this.park.append(content);dialog.remove();
  }
  resetFilters(){
   const {$}=this.e;
   $('[data-search]').value='';$('[data-category]').value='TODOS';$('[data-only]').checked=false;
   this.change($('[data-collection]'),'all');
  }
  results(rows){
   if(!this.mobile||this.app.expired)return;
   const {$}=this.e,collection=$('[data-collection]'),category=$('[data-category]');
   const chips=$('.ms-chips');
   chips.replaceChildren();
   const chip=(label,reset)=>{
    const b=button(label+' ×',reset);b.setAttribute('aria-label','Quitar filtro '+label);chips.append(b);
   };
   if(category.value!=='TODOS')chip(category.value,()=>this.change(category,'TODOS'));
   if(!['all','recent','favorites'].includes(collection.value))chip(collection.selectedOptions[0].textContent,()=>this.change(collection,'all'));
   if($('[data-only]').checked)chip('Solo seleccionados',()=>{const input=$('[data-only]');input.checked=false;input.dispatchEvent(new Event('change',{bubbles:true}))});
   this.quick.forEach((b,i)=>pressed(b,collection.value===['all','favorites','recent'][i]));
   const filtered=chips.childElementCount||collection.value!=='all'||$('[data-search]').value.trim();
   const matches=$('[data-select-results]'),all=$('[data-select-all]');
   const n=rows.length,total=this.app.products.length;
   const complete=!!n&&rows.every(p=>this.app.selected.has(root.PTHStudioJobs.id(p)));
   this.filterButton.classList.toggle('ms-active',!!chips.childElementCount);
   matches.hidden=!filtered;
   matches.textContent=complete?(n===1?'1 seleccionado':n+' seleccionados'):(n===1?'Seleccionar 1 resultado':'Seleccionar '+n+' resultados');
   matches.disabled=!n||complete;
   matches.dataset.complete=complete;
   all.textContent=filtered?'Todo el catálogo':'Seleccionar todo el catálogo ('+total+')';
   all.setAttribute('aria-label','Seleccionar todo el catálogo ('+total+')');
   const entire=!!total&&this.app.selected.size===total;
   all.disabled=!total||entire;
   all.dataset.complete=entire;
   if(entire)all.textContent=filtered?'Todo marcado':'Catálogo seleccionado ('+total+')';
   $('.ms-bulk').classList.toggle('ms-filtered',!!filtered);
   $('.ms-filters .pth-studio-primary').textContent='Ver '+n+(n===1?' resultado':' resultados');
   const count=this.app.selected.size;
   $('[data-count]').textContent=n+(n===1?' resultado':' resultados')+' · '+count+(count===1?' seleccionado':' seleccionados');
   if(!count&&this.openSheet?.content===this.order)this.dismiss();
  }
  start(){
   this.history();this.refresh();
  }
  expire(){
   this.dismiss();this.host.querySelector('dialog')?.close();this.actions.hidden=false;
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
   this.dismiss();
   const {$,ms}=this.e;
   for(const undo of this.anchors.reverse())undo();this.anchors=[];
   this.host.classList.toggle('ms-narrow',this.mobile);
   this.historyPanel.hidden=true;this.layout.hidden=this.mobile;
   this.shell.hidden=!this.mobile;
   if(!this.mobile){
    this.mode.querySelector('[value=single]').disabled=false;
    $('[data-select-results]').hidden=false;
    $('[data-select-results]').disabled=false;$('[data-select-all]').disabled=false;
    $('[data-select-results]').textContent='Seleccionar resultados';
    $('[data-select-all]').textContent='Seleccionar todo el catálogo';$('[data-select-all]').removeAttribute('aria-label');
    $('[data-search]').placeholder='Modelo, equipo o categoría';
    $('[data-clear]').textContent='Quitar selección';ms('singleCopy').textContent='Copiar anuncio de WhatsApp';
    this.actions.hidden=false;
    this.e.level(this.level??this.e.n);
    $('[data-controls-details]').open=true;
    this.section(0);return;
   }
   this.level=this.e.n;
   if(!this.app.profile&&this.mode.value==='single')this.mode.value='series';
   $('[data-search]').placeholder='Buscar producto o modelo';
   $('[data-clear]').textContent='Limpiar';ms('singleCopy').textContent='Copiar';
   ms('all').textContent='Generar mi catálogo';
   const move=(n,to)=>this.move(n,typeof to==='string'?$(to):to);
   const panels=$('.ms-panels').children;
   move(this.campaign,'.ms-looks');$('.ms-looks').prepend(this.campaign);
   move($('.ms-bar'),this.menu);
   this.menu.prepend($('.ms-bar'));
   move($('[data-search]').closest('label'),'.ms-search');
   move($('[data-category]').closest('label'),'.ms-fields');
   move($('[data-collection]').closest('label'),'.ms-fields');
   move($('[data-only]').closest('label'),'.ms-fields');
   move($('[data-refresh]'),'.ms-fields');move($('[data-verified]'),'.ms-fields');
   move($('[data-select-results]'),'.ms-bulk');move($('[data-select-all]'),'.ms-bulk');
   move($('[data-clear]'),this.ticket);
   move(ms('all'),this.menu);
   move(this.mode.closest('label'),'.ms-mode');
   move($('[data-composition]'),this.order);
   move($('.pth-studio-picker'),'.ms-products');
   move($('.ms-stats'),'.ms-results');
   move($('.pth-studio-review-list'),this.order);
   move(ms('singleCopy'),'.ms-copyhere');
   move($('[data-preview]'),'.ms-stage');
   move(ms('pick'),'.ms-photoslot');
   move($('.ms-preview-tools'),'.ms-extras');
   move(this.templates,'.ms-files');
   const sizes=$('[data-edit=photoSize]').closest('section');
   const colors=$('.ms-colors');
   move(sizes,panels[0]);
   const sizeLabel=$('[data-edit=photoSize]').closest('label');
   sizeLabel.after(this.palette);
   this.anchors.push(()=>this.palette.remove());
   move(colors,panels[0]);move($('[data-edit=font]').closest('label'),panels[0]);
   move($('.ms-brand'),panels[1]);
   move(this.controls.querySelector('fieldset'),panels[2]);
   move($('[data-edit=png]').closest('section'),panels[2]);
   move($('.ms-advanced'),panels[3]);
   this.section(0);this.panel(-1);this.refresh();
   if(this.app.profile){this.results(this.app.filtered());this.preview(this.app.selectedProducts()[0],this.e.original)}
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
   if(this.tool===-1&&index>=0)this.beforeStyle=structuredClone(this.e.style);
   this.tool=index;
   if(!this.mobile)return;
   if(this.e.original&&index===-1){this.e.original=false;this.app.preview();this.app.buttons()}
   this.e.level(index===3?2:1);
   this.e.$('.ms-tray').scrollTop=0;this.refresh();
  }
  generatingAll(){
   if(!this.mobile)return;
   this.step=1;this.section(0);this.panel(-1);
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
   const action=count>1?'Ver anuncios →':'Ver anuncio →';
   if(!this.app.preparing&&!this.app.batch.busy&&(!this.app.batch.job?.entries.length||ready)&&prepare.textContent!==action)prepare.textContent=action;
   const editing=this.step===1, sending=this.step===2, creating=this.page===0;
   this.shell.dataset.step=this.step;
   this.shell.dataset.tool=this.tool;
   this.actions.dataset.step=this.step;
   this.actions.dataset.tab=this.page;
   this.actions.classList.toggle('ms-one',sending&&this.app.batch.ready?.total===1);
   $('.ms-sent h2').textContent=this.app.batch.ready?.total>1?'Listas para compartir':'Lista para compartir';
   this.steps.forEach((b,i)=>{pressed(b,i===this.step);b.disabled=i>0&&!count||i===2&&this.step===0&&!ready;b.dataset.done=i<this.step});
   const choosing=creating&&this.step===0;
   this.ticket.hidden=!choosing||!count;
   this.review.textContent=count+(count===1?' seleccionado':' seleccionados')+' ⌃';
   const mode=this.mode.selectedOptions[0]?.textContent.split(' · ')[0];
   $('.ms-mode').dataset.label=mode+' ▾';
   this.mode.querySelector('[value=single]').disabled=count>1;
   this.next.textContent=count>1?'Diseñar selección →':'Diseñar tarjeta →';
   show($('.ms-fave'),!!this.e.data.favorite);
   show($('.ms-save-style'),!this.e.data.favorite);
   show(this.saveStyle,creating&&editing&&this.tool>=0);
   this.actions.classList.toggle('ms-personalizing',this.tool>=0);
   if(this.tool===0)this.swatches();
   this.next.disabled=!count||!!busy;
   const label=this.tool===-1?'Personalizar':'Aplicar';
   if(this.custom.textContent!==label){
    this.custom.textContent=label;
    this.custom.insertAdjacentHTML('afterbegin',icon(this.tool===-1?'M3 6h8m4 0h6M3 18h3m4 0h11M3 12h12m4 0h2M11 4v4M7 16v4M15 10v4':'M5 12l4 4L19 6'));
   }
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
   root.PTHOffers.preview(this.e.$('.ms-text'),publication?.text||'');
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
