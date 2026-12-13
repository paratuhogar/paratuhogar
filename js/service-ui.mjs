import {services,states,nextStates,customerFields,jobFields,rateLabels,optionalRates,estimateFor} from '../supabase/functions/secure-data/service-model.mjs?v=20261213-2';

const esc=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const money=n=>n==null?'Por valorar':(n/100).toLocaleString('es-ES',{minimumFractionDigits:2,maximumFractionDigits:2})+' USD';
const cents=value=>Math.round(Number(value)*100);
const code=id=>'SER-'+String(id).padStart(4,'0');
// The eight cells correspond to the two rows of the product photo sheet.
const shortcuts=[
  ['climate','install','Montaje de split'],
  ['climate','remove','Desmontaje'],
  ['climate','maintenance','Mantenimiento'],
  ['climate','repair','Reparación'],
  ['climate','diagnosis','Dictamen'],
  ['solar','install','Instalación solar'],
  ['solar','review','Revisión solar'],
  ['delivery','freight','Mensajería']
];
function picture(group,job){
  let cell=shortcuts.findIndex(([key,task])=>key===group&&task===job);
  if(cell<0)cell=shortcuts.findIndex(([key])=>key===group);
  return `<span class="product-photo item-${cell}" aria-hidden="true"></span>`;
}
const titleFor=r=>services[r.job.service].tasks[r.job.task];
const statusTag=state=>`<span class="state ${state}">${states[state]}</span>`;
const normalize=text=>String(text).normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().trim();
const optionList=(options,current)=>Object.entries(options).sort(([a],[b])=>Number(a)-Number(b)||0).map(([key,label])=>
  `<option value="${esc(key)}" ${key===current?'selected':''}>${esc(label)}</option>`).join('');
const hints={
  solar:'Puedes dejar en blanco los datos que deba confirmar el técnico.',
  delivery:'Indica la dirección de entrega en los datos del cliente.'
};
const examples={name:'Nombre y apellidos',municipality:'Ej. Playa',address:'Calle, número, entrecalles y reparto',battery:'Ej. litio',roof:'Ej. placa',power:'Ej. 8,5',cable:'Ej. 20',days:'Por confirmar',weight:'Ej. 30',distance:'Ej. 8'};
const priceField=(name,label,value,optional=false)=>`<div class="currency"><span aria-hidden="true">$</span><input name="${name}" type="number" ${optional?'placeholder="Manual"':'required'} inputmode="decimal" min="0.01" step="0.01" max="1000000" aria-label="${esc(label)}" value="${esc(value)}"></div>`;
function description(fields,data){
  return fields.filter(f=>data[f.name]).map(f=>{
    const value=f.kind==='date'?data[f.name].split('-').reverse().join('/'):f.options?.[data[f.name]]??data[f.name];
    return `<div class="${f.wide?'wide':''}"><dt>${esc(f.label)}</dt><dd>${esc(value)}</dd></div>`;
  }).join('');
}
function ask(root,title,copy,action){
  const dialog=document.createElement('dialog');
  dialog.setAttribute('aria-labelledby','confirm-title');
  dialog.innerHTML=`<form method="dialog"><h2 id="confirm-title">${title}</h2><p>${copy}</p><div class="actions">
    <button class="secondary" value="no" autofocus>Seguir editando</button>
    <button class="danger" value="yes">${action}</button></div></form>`;
  root.append(dialog);
  return new Promise(resolve=>{
    dialog.onclose=()=>{dialog.remove();resolve(dialog.returnValue==='yes');};
    dialog.showModal();
  });
}

export function mount(root,{config,request,local,navigation,icon}){
  navigation.innerHTML=`<nav aria-label="Servicios">
    <button data-page="home">${icon('grid')}Servicios</button>
    <button data-page="new">${icon('add')}Nuevo pedido</button>
    <button data-page="list">${icon('list')}Pedidos</button>
    <button data-page="rates">${icon('settings')}Ajustes</button></nav>`;
  root.innerHTML=`<div id="notice" role="status"></div><div id="view"></div>
    <footer>${local?'Prueba local · Los datos se borran al detener el servidor.':'Entorno de prueba · Solo administración'}</footer>`;
  const $=selector=>root.querySelector(selector);
  const view=$('#view'),notice=$('#notice'),nav=navigation.querySelector('nav');
  let summaryObserver,busy=false,draft=null,stamp=0,rateDraft=null,commissionDraft=null;
  let filters={q:'',service:'',state:''},limit=50;
  const mast=(title,subtitle,action='')=>`<div class="mast"><div><h1>${title}</h1><p>${subtitle}</p></div>${action}</div>`;
  const heading=(key,title)=>`<h2>${icon(key)}${title}</h2>`;
  const fields=(items,values)=>items.map(f=>fieldHTML(f,values[f.name])).join('');
  function fieldHTML({name,label,kind='text',wide,options,required,max,decimal,placeholder,zero,initial},value=initial){
    const attrs=`name="${name}" id="f-${name}" ${required?'required':''}`;
    const hint=esc(placeholder||examples[name]);
    let control;
    if(kind==='select')control=`<select ${attrs}>${optionList(options,value)}</select>`;
    else if(kind==='textarea')control=`<textarea ${attrs} rows="2" maxlength="${max}" placeholder="${hint}">${esc(value)}</textarea>`;
    else{
      const options=kind==='number'?`inputmode="${decimal?'decimal':'numeric'}" min="${zero?0:decimal?0.01:1}" step="${decimal?'0.01':1}" max="${max}"`:
        kind==='tel'?String.raw`inputmode="tel" pattern="(?=(?:\D*\d){8,15}\D*$)\+?[0-9 \(\)\-]+" title="Escribe un teléfono con 8 a 15 dígitos." maxlength="22"`:`maxlength="${max||200}"`;
      control=`<input type="${kind}" ${attrs} ${options} placeholder="${hint}" value="${esc(value)}">`;
      if(['quantity','panels','inverters'].includes(name)){
        const adjust=(step,title,glyph)=>`<button type="button" aria-label="${title} ${label.toLowerCase()}" data-step="${step}">${icon(glyph)}</button>`;
        control=`<div class="stepper">${adjust(-1,'Reducir','remove')}${control}${adjust(1,'Aumentar','add')}</div>`;
      }
    }
    return `<div class="field ${wide?'wide':''}"><label for="f-${name}">${esc(label)}${required?'<span aria-hidden="true" class="required"> *</span>':''}</label>${control}</div>`;
  }
  function message(value='',error=false){
    notice.replaceChildren();notice.className=error?'error':'';
    if(value){
      notice.innerHTML=icon(error?'info':'check')+'<span></span>';
      notice.querySelector('span').textContent=value;
      if(root.isConnected)notice.scrollIntoView({block:'nearest'});
    }
  }
  function select(page){
    summaryObserver?.disconnect();
    stamp++;
    for(const button of nav.children)button.setAttribute('aria-pressed',String(button.dataset.page===page));
    message();view.replaceChildren();window.scrollTo(0,0);
  }
  async function transact(work){
    if(busy)return;
    busy=true;
    nav.inert=view.inert=true;
    root.setAttribute('aria-busy','true');
    message();
    try{await work();}
    catch(err){
      message(err.message||'Intenta la operación otra vez.',true);
      if(err.status===409){
        const refresh=document.createElement('button');
        refresh.textContent='Actualizar datos';
        refresh.onclick=()=>transact(async()=>{
          const latest=await request({operation:'config'});
          if($('#commissions')){
            config.commissions=latest.commissions;config.commissionRevision=latest.commissionRevision;
            commissionDraft=null;commissionSettings();
          }else if($('#create')||$('#rates')){
            config.rates=latest.rates;config.revision=latest.revision;
            rateDraft=null;
            nav.querySelector('[data-page=rates]').classList.toggle('changed',!!commissionDraft);
            if($('#create')){draft.key=crypto.randomUUID();newOrder();}
            else rates();
          }else await list();
          message('Datos actualizados. Comprueba los importes antes de guardar.');
        });
        notice.append(refresh);
      }
    }finally{
      busy=false;nav.inert=view.inert=false;root.removeAttribute('aria-busy');
    }
  }
  function quoteHTML(estimate,job,original=false){
    const lines=estimate.lines.map(line=>`<div class="line"><span>${esc(line.label)}
      ${line.quantity===1?'':`<small>${line.quantity.toLocaleString('es-ES')} × ${money(line.unit)}</small>`}</span><b>${money(line.amount)}</b></div>`).join('');
    return `<div class="ticket-top">${icon('receipt')}<h2>${original?'Estimado original':'Resumen del pedido'}</h2></div>
      <div class="ticket-body">
        <div class="job-name"><span>${services[job.service].title}</span><b>${services[job.service].tasks[job.task]}</b></div>
        ${lines}
        <div class="amount"><span>Estimado base</span><strong>${money(estimate.total)}</strong></div>
        <div class="pending">${icon('info')}<div><b>${original?'Pendiente al registrar':'Por confirmar'}</b><ul>${estimate.pending.map(p=>`<li>${esc(p)}</li>`).join('')}</ul></div></div>
      </div>`;
  }
  function choose(service,task){
    if(draft&&(draft.service!==service||draft.task!==task)){
      draft.key=crypto.randomUUID();
      draft.service=service;
      draft.task=task;
    }
    newOrder(service,task);
    $('#f-task').focus({preventScroll:true});
  }
  function allServices(){
    const dialog=document.createElement('dialog');
    dialog.className='all-services';
    dialog.setAttribute('aria-labelledby','directory-title');
    dialog.innerHTML=`<div class="directory-top"><h2 id="directory-title">Todos los servicios</h2>
      <button aria-label="Cerrar" autofocus>${icon('close')}</button></div>
      <div class="directory">${Object.entries(services).map(([key,group])=>`
        <section><h3>${picture(key)}${group.title}</h3>
        ${Object.entries(group.tasks).map(([job,label])=>`<button data-job="${job}" data-group="${key}"><span>${label}</span>${icon('next')}</button>`).join('')}</section>`).join('')}</div>`;
    view.append(dialog);
    dialog.onclose=()=>dialog.remove();
    dialog.onclick=e=>{
      const option=e.target.closest('button');
      if(!option)return;
      dialog.close();
      if(option.dataset.job)choose(option.dataset.group,option.dataset.job);
    };
    dialog.showModal();
  }
  function catalog(){
    select('home');
    view.innerHTML=`<div id="catalog">
      <section class="hero" aria-labelledby="service-title">
        <img src="assets/services/home.webp" alt="" width="2172" height="724" fetchpriority="high">
        <div class="hero-copy">
          <span class="locality">${icon('pin')} Servicio a domicilio</span>
          <h1 id="service-title">Servicios para<br><span>tu hogar.<svg aria-hidden="true" viewBox="0 0 310 20" preserveAspectRatio="none"><path d="M3 16C82 1 215 -4 308 7Q311 8 308 10C212 6 110 9 4 20Q0 20 3 16Z"/></svg></span></h1>
          <p>Climatización, sistemas solares y entregas de mercancía.</p>
          <button id="start-order" class="primary">${draft?.dirty?'Continuar pedido':'Crear pedido'} ${icon('arrow')}</button>
        </div>
        <button id="spot" aria-label="Solicitar montaje de split" title="Montaje de split">${icon('add')}</button>
      </section>
      <section class="explore" aria-labelledby="explore-title">
        <div class="section-top"><h2 id="explore-title">Explora por servicio</h2>
          <button id="directory" aria-haspopup="dialog">Ver todos ${icon('arrow')}</button></div>
        <div class="categories">${shortcuts.map(([group,job,title])=>`
          <button data-group="${group}" data-job="${job}">${picture(group,job)}<span>${title}</span></button>`).join('')}</div>
      </section>
    </div>`;
    $('#start-order').onclick=()=>newOrder();
    $('#spot').onclick=()=>choose('climate','install');
    $('#directory').onclick=allServices;
    for(const button of view.querySelectorAll('.categories button')){
      button.onclick=()=>choose(button.dataset.group,button.dataset.job);
    }
  }
  function newOrder(initialService='climate',initialTask='install'){
    select('new');
    draft??={service:initialService,task:initialTask,client:{},jobs:{},key:crypto.randomUUID()};
    const {service,task}=draft;
    const contact=customerFields(service),job=draft.jobs[service]||{};
    view.innerHTML=mast('Nuevo pedido de servicio','Usa datos ficticios. Esta prueba no genera ventas ni comisiones.',
      `<button id="reset" title="Limpiar formulario" class="subtle">${icon('reset')}Limpiar formulario</button>`)+
      `<form id="create" autocomplete="off" class="split">
      <div class="stack">
        <div class="options" role="group" aria-label="Tipo de servicio">${Object.entries(services).map(([key,s])=>`
          <button type="button" class="${key}" data-service="${key}" aria-pressed="${key===service}">
          <span class="mark">${icon('check')}</span>${picture(key)}${s.title}</button>`).join('')}
        </div>
        <section class="panel">${heading('settings','Detalles del trabajo')}
          <div class="fields">
            ${fieldHTML({name:'task',label:'Trabajo solicitado',kind:'select',options:services[service].tasks,wide:true},task)}
            ${hints[service]?`<div class="wide hint">${hints[service]}</div>`:''}
            <div class="fields wide" id="job-fields"></div>
          </div>
        </section>
        <section class="panel">${heading('user','Datos del cliente')}<div class="fields">${fields(contact,draft.client)}</div></section>
      </div>
      <aside><div class="ticket">
        <div id="quote" tabindex="-1" aria-live="polite" aria-atomic="true"></div>
        <div id="preview-contact"></div>
        <div class="ticket-action"><button class="primary" type="submit">Crear pedido de prueba ${icon('arrow')}</button>
        <p class="note">${icon('lock')} No se enviarán mensajes al cliente.</p></div>
      </div></aside>
    </form><a href="#quote" id="mobile-total"><span>Ver estimado ${icon('next')}</span><b></b></a>`;
    const form=$('#create'),shortcut=$('#mobile-total');
    if('IntersectionObserver' in window){
      summaryObserver=new IntersectionObserver(([entry])=>{
        shortcut.hidden=entry.isIntersecting;
      },{rootMargin:'0px 0px -140px 0px'});
      summaryObserver.observe(form.querySelector('.ticket'));
    }
    const read=items=>Object.fromEntries(items.map(f=>[f.name,form.elements.namedItem(f.name).value]));
    function refreshClient(){
      draft.client=read(contact);
      const {name,municipality,date}=draft.client;
      $('#preview-contact').innerHTML=[['user',name],['pin',municipality],['calendar',date?.split('-').reverse().join('/')]]
        .filter(([,v])=>v?.trim()).map(([key,value])=>`<div>${icon(key)}<span>${esc(value)}</span></div>`).join('');
    }
    function refreshQuote(){
      const current={service,task:draft.task,...read(jobFields(service,draft.task))};
      Object.assign(job,current);
      draft.jobs[service]=job;
      for(const stepper of form.querySelectorAll('.stepper')){
        const input=stepper.querySelector('input');
        stepper.firstElementChild.disabled=Number(input.value)<=Number(input.min);
        stepper.lastElementChild.disabled=Number(input.value)>=Number(input.max);
      }
      if(!$('#job-fields').querySelector('input:invalid')){
        const estimate=estimateFor(current,config.rates);
        $('#quote').innerHTML=quoteHTML(estimate,current);
        $('#mobile-total b').textContent=money(estimate.total);
      }else{
        $('#quote').innerHTML='<p class="invalid">Revisa las cantidades para calcular el estimado.</p>';
        $('#mobile-total b').textContent='Revisar datos';
      }
    }
    function updateJob(){
      $('#job-fields').innerHTML=fields(jobFields(service,draft.task),job);
      refreshQuote();
    }
    updateJob();refreshClient();
    form.oninput=event=>{
      if(event.target.name==='task')return;
      draft.dirty=true;draft.key=crypto.randomUUID();
      if(contact.some(f=>f.name===event.target.name))refreshClient();
      else refreshQuote();
    };
    form.elements.task.onchange=e=>{
      draft.dirty=true;draft.key=crypto.randomUUID();draft.task=e.target.value;
      updateJob();
    };
    form.onclick=e=>{
      const control=e.target.closest('button[data-step]');
      if(!control)return;
      const input=control.parentElement.querySelector('input');
      input.stepUp(Number(control.dataset.step));
      input.dispatchEvent(new Event('input',{bubbles:true}));
    };
    $('#reset').onclick=async()=>{
      if(await ask(root,'¿Limpiar el formulario?','Se perderán los datos de este borrador. Los pedidos guardados se conservarán.','Descartar borrador')){
        draft=null;newOrder();
      }
    };
    for(const button of form.querySelectorAll('[data-service]'))button.onclick=()=>{
      const key=button.dataset.service;
      if(key===service)return;
      choose(key,draft.jobs[key]?.task||Object.keys(services[key].tasks)[0]);
      $('[data-service="'+key+'"]').focus({preventScroll:true});
    };
    form.onsubmit=e=>{
      e.preventDefault();
      const selected=draft.task;
      void transact(async()=>{
        const saved=await request({operation:'create',key:draft.key,revision:config.revision,
          client:read(contact),job:{service,task:selected,...read(jobFields(service,selected))}});
        draft=null;filters={q:'',service:'',state:''};limit=50;
        detail(saved);message('Pedido '+code(saved.id)+' creado en la prueba.');
      });
    };
  }
  async function list(){
    select('list');
    const version=stamp;
    const categories=Object.fromEntries(Object.entries(services).map(([k,v])=>[k,v.title]));
    view.innerHTML=mast('Pedidos de servicio','Consulta el estimado y actualiza el estado de cada trabajo.',
      `<button id="refresh" title="Actualizar pedidos" class="secondary">${icon('reset')}Actualizar</button>`)+
      `<section class="panel order-panel">
      <div class="filters"><div class="search-box">${icon('search')}<input type="search" id="search" aria-label="Buscar pedidos" placeholder="Cliente, teléfono o código" value="${esc(filters.q)}"></div>
      <select id="category" aria-label="Filtrar por servicio"><option value="">Servicios</option>${optionList(categories,filters.service)}</select>
      <select id="filter" aria-label="Filtrar por estado"><option value="">Estados</option>${optionList(states,filters.state)}</select></div>
      <div id="result-meta"><span role="status"></span><button class="subtle" hidden id="clear">Quitar filtros</button></div>
      <div id="orders"><p class="empty">Cargando pedidos…</p></div><button class="secondary" id="more" hidden>Cargar más pedidos</button></section>`;
    const rows=[],search=$('#search'),filter=$('#filter'),category=$('#category'),container=$('#orders'),more=$('#more');
    function filterRows(){
      filters={q:search.value,service:category.value,state:filter.value};
      const q=normalize(filters.q);
      const filtered=rows.filter(r=>(!filters.state||filters.state===r.state)&&(!filters.service||filters.service===r.job.service)&&
        [r.client.name,r.client.phone,code(r.id),titleFor(r),r.client.municipality,r.author].some(v=>normalize(v).includes(q)));
      $('#clear').hidden=!(q||filters.service||filters.state);
      $('#result-meta span').textContent=filtered.length+(filtered.length===1?' pedido':' pedidos')+(more.hidden?'':' entre los cargados');
      container.innerHTML=filtered.length?`<div class="order-grid col-head" aria-hidden="true"><span>Servicio</span><span>Cliente</span><span>Estado</span><span>Importe</span></div>`+
        filtered.map(r=>`<button class="order-grid order" data-id="${r.id}">
        <span class="order-title"><span class="thumb ${r.job.service}">${picture(r.job.service,r.job.task)}</span>
          <span><b>${titleFor(r)}</b><small>${code(r.id)} · ${new Date(r.created_at).toLocaleDateString('es-ES')}</small></span></span>
        <span class="client"><b>${esc(r.client.name)}</b><small>${esc(r.client.municipality)}</small></span>
        ${statusTag(r.state)}<span class="order-price">${money(r.price??r.estimate.total)}<small>${r.price?'Presupuesto':r.estimate.total?'Estimado':'Revisión manual'}</small></span>${icon('next')}</button>`).join(''):
        `<div class="empty">${icon('list')}<h2>${rows.length?'Sin coincidencias':'Aún no hay pedidos'}</h2><p>${rows.length?'Prueba con otro nombre o cambia los filtros.':'Los pedidos que registres aparecerán aquí.'}</p>
         ${rows.length?'':'<button class="primary" id="first">Crear el primer pedido</button>'}</div>`;
      if($('#first'))$('#first').onclick=()=>newOrder();
      for(const button of container.querySelectorAll('[data-id]'))button.onclick=()=>detail(rows.find(r=>r.id===Number(button.dataset.id)));
    }
    async function load(){
      const data=await request({operation:'list',before:rows.at(-1)?.id});
      if(stamp!==version)return;
      rows.push(...data.orders);
      more.hidden=data.orders.length<50;
      filterRows();
    }
    search.oninput=filterRows;filter.onchange=category.onchange=filterRows;
    $('#clear').onclick=()=>{search.value=filter.value=category.value='';filterRows();search.focus();};
    $('#refresh').onclick=()=>transact(list);
    more.onclick=()=>transact(async()=>{await load();limit=Math.max(limit,rows.length);});
    do{await load();}while(stamp===version&&!more.hidden&&rows.length<limit);
  }
  function detail(row){
    select('list');
    const {job,client,state}=row,steps=nextStates[state];
    const flow=['new','review','quoted','scheduled','done'];
    const labels=['Registro','Valoración','Presupuesto','Agenda','Servicio'];
    const current=flow.indexOf(state);
    view.innerHTML=`<button class="subtle" id="back">${icon('back')}Volver a pedidos</button>
    <div class="mast"><div><h1>Pedido ${code(row.id)} ${statusTag(state)}</h1>
      <p>Registrado por ${esc(row.author)} · ${new Date(row.created_at).toLocaleString('es-ES',{dateStyle:'medium',timeStyle:'short'})}</p></div></div>
    <div class="split"><div class="stack">
      <section class="panel"><div class="detail-title"><span class="thumb ${job.service}">${picture(job.service,job.task)}</span><div><p>${services[job.service].title}</p><h2>${titleFor(row)}</h2></div></div>
      <dl>${description(jobFields(job.service,job.task),job)}</dl></section>
      <section class="panel">${heading('user','Datos del cliente')}<dl>${description(customerFields(job.service),client)}</dl></section>
      </div><aside class="stack">
      ${steps.length?`<form class="panel" id="transition">${heading('clock','Seguimiento')}
        <ol class="flow" aria-label="Etapa actual">${flow.map((key,i)=>`<li class="${i<=current?'reached':''}" ${i===current?'aria-current="step"':''}><span></span>${labels[i]}</li>`).join('')}</ol>
        ${fieldHTML({name:'state',kind:'select',label:'Cambiar estado',options:Object.fromEntries(steps.map(s=>[s,states[s]]))})}
        <div id="price"></div><button class="primary">${icon('check')}Guardar estado</button></form>`:''}
      <div class="ticket">
      ${row.price?`<div class="confirmed">Presupuesto registrado<strong>${money(row.price)}</strong></div>`:''}
      ${quoteHTML(row.estimate,job,true)}
    </div></aside></div>`;
    $('#back').onclick=()=>transact(list);
    const form=$('#transition');
    if(!form)return;
    const status=form.elements.state;
    const renderPrice=()=>{$('#price').innerHTML=status.value==='quoted'?'<label>Presupuesto (USD)</label>'+priceField('price','Presupuesto (USD)',''):'';};
    status.onchange=renderPrice;renderPrice();
    form.onsubmit=async e=>{
      e.preventDefault();
      if(status.value==='cancelled'&&!await ask(root,'¿Cancelar el pedido '+code(row.id)+'?','Quedará registrado como cancelado. No podrás volver a abrirlo.','Cancelar pedido'))return;
      void transact(async()=>{
        const update={operation:'state',id:row.id,revision:row.revision,state:status.value};
        if(status.value==='quoted')update.price=cents(form.elements.price.value);
        const saved=await request(update);
        detail(saved);message('Estado actualizado.');
      });
    };
  }
  function settingsHeader(page){
    select('rates');
    const commissions=page==='commissions';
    view.innerHTML=mast('Configuración de servicios',commissions?
      'Guarda las reglas para los gestores. La prueba no calcula comisiones ni modifica saldos.':
      'Precios en USD. Deja vacías las tarifas opcionales para cotizar cada caso por separado.')+
      `<div class="settings-switch" role="group" aria-label="Configuración">
        <button aria-pressed="${!commissions}" id="show-rates">Tarifas</button>
        <button aria-pressed="${commissions}" id="show-commissions">Comisiones</button>
      </div>`;
    $('#show-rates').onclick=rates;
    $('#show-commissions').onclick=commissionSettings;
  }
  function pendingSettings(){
    $('#show-rates').classList.toggle('changed',!!rateDraft);
    $('#show-commissions').classList.toggle('changed',!!commissionDraft);
    nav.querySelector('[data-page=rates]').classList.toggle('changed',!!(rateDraft||commissionDraft));
  }
  const serviceHeading=service=>`<div class="detail-title"><span class="thumb ${service}">${picture(service)}</span><h2>${services[service].title}</h2></div>`;
  function commissionSettings(){
    settingsHeader('commissions');
    if(!config.commissions){
      view.insertAdjacentHTML('beforeend','<p class="panel">Esta sesión de prueba es anterior al editor de comisiones. Abre la versión web para configurarlas.</p>');
      return;
    }
    const row=(key,label)=>{
      const saved=config.commissions[key];
      const type=commissionDraft?.[key]?.type??saved?.type??'';
      const value=commissionDraft?.[key]?.value??(saved?(saved.value/100).toFixed(2):'');
      return `<div class="rule" data-key="${key}">
        <label for="type-${key}">${label}</label>
        <select name="type-${key}" id="type-${key}">${optionList({'':'Sin definir',fixed:'Importe fijo',percent:'Porcentaje'},type)}</select>
        <div class="rule-value"><input name="value-${key}" aria-label="Comisión de ${label}" type="number" inputmode="decimal" min="0.01" step="0.01" value="${esc(value)}" required><span></span></div>
      </div>`;
    };
    view.insertAdjacentHTML('beforeend',`<form id="commissions">
      <div class="rate-columns">
        ${Object.entries(services).map(([service,group])=>`<section class="panel">${serviceHeading(service)}
          ${Object.entries(group.tasks).map(([task,label])=>row(service+'.'+task,label)).join('')}</section>`).join('')}
      </div>
      <div class="save-bar"><span id="changes" role="status"></span>
        <button type="button" class="subtle" id="undo">${icon('reset')}Deshacer cambios</button>
        <button type="submit" class="primary">${icon('check')}Guardar comisiones</button>
      </div></form>`);
    const form=$('#commissions');
    const rows=[...form.querySelectorAll('.rule')];
    function report(){
      const current={};
      let changed=0;
      for(const row of rows){
        const key=row.dataset.key,saved=config.commissions[key];
        const type=row.querySelector('select').value,input=row.querySelector('input');
        input.disabled=!type;
        input.max=type==='percent'?'100':'1000000';
        input.nextElementSibling.textContent=type==='percent'?'%':type?'USD':'';
        input.placeholder=type?'':'—';
        current[key]={type,value:input.value};
        const dirty=type!==(saved?.type??'')||Boolean(type&&(!input.validity.valid||cents(input.value)!==saved?.value));
        row.classList.toggle('edited',dirty);
        if(dirty)changed++;
      }
      commissionDraft=changed?current:null;
      $('#changes').textContent=changed?changed+(changed===1?' cambio sin guardar':' cambios sin guardar'):
        (Object.keys(config.commissions).length?'Reglas guardadas':'Comisiones sin definir');
      $('#undo').disabled=form.querySelector('[type=submit]').disabled=!changed;
      pendingSettings();
    }
    form.oninput=event=>{
      if(event.target.tagName==='SELECT')event.target.closest('.rule').querySelector('input').value='';
      report();
    };
    report();
    $('#undo').onclick=()=>{commissionDraft=null;commissionSettings();};
    form.onsubmit=e=>{
      e.preventDefault();
      if(!commissionDraft)return;
      const commissions={};
      for(const [key,{type,value}] of Object.entries(commissionDraft)){
        if(type)commissions[key]={type,value:cents(value)};
      }
      void transact(async()=>{
        const changes=await request({operation:'commissions',revision:config.commissionRevision,commissions});
        Object.assign(config,changes);
        commissionDraft=null;
        commissionSettings();message('Configuración guardada. Los pedidos de prueba no generan pagos.');
      });
    };
  }
  function rates(){
    settingsHeader('rates');
    const rateValue=key=>rateDraft?.[key]??(config.rates[key]?(config.rates[key]/100).toFixed(2):'');
    const input=key=>priceField(key,rateLabels[key]??optionalRates[key],rateValue(key),Object.hasOwn(optionalRates,key));
    const rateLine=key=>`<div class="rate-line"><span>${rateLabels[key]??optionalRates[key]}</span>${input(key)}</div>`;
    view.insertAdjacentHTML('beforeend',
      `<form id="rates">
        <div class="rate-columns">
          <div class="stack">
          <section class="panel">${serviceHeading('climate')}
            <table aria-label="Tarifas de climatización">
              <thead><tr><th>Trabajo</th><th>1 T</th><th>1,5 T</th><th>2 T</th></tr></thead>
              <tbody>${[['install','Montaje'],['remove','Desmontaje'],['maintenance','Mantenimiento']].map(([key,label])=>
                `<tr><th scope="row">${label}</th>${['1','1.5','2'].map(t=>`<td>${input(key+t)}</td>`).join('')}</tr>`).join('')}
              </tbody>
            </table>
            ${rateLine('diagnosis')}
            ${config.commissions?rateLine('repair'):''}
            <p class="note">${icon('info')} El precio final de la reparación se confirma tras el dictamen.</p>
          </section>
          <section class="panel">${serviceHeading('delivery')}
            ${config.commissions?['delivery','kg','km'].map(rateLine).join(''):''}
            <p class="note">${icon('info')} El estimado suma la base y los importes por peso y distancia que estén disponibles.</p>
          </section></div>
          <section class="panel">${serviceHeading('solar')}
            ${['panel','cable','solarMaintenance'].map(rateLine).join('')}
            ${config.commissions?['survey','review'].map(rateLine).join(''):''}
            <h3>Instalación del inversor</h3>
            ${['small','medium','large'].map(rateLine).join('')}
            <p class="note">${icon('info')} Se valoran aparte las instalaciones de 5 a 6 kW, las de más de 10 hasta 12 kW y las que incluyen varios inversores.</p>
          </section>
        </div>
        <div class="save-bar"><span id="changes" role="status"></span>
          <button type="button" id="undo" class="subtle">${icon('reset')}Deshacer cambios</button>
          <button type="submit" class="primary">${icon('check')}Guardar tarifas</button>
        </div>
      </form>`);
    const form=$('#rates'),save=form.querySelector('[type=submit]');
    function report(){
      const inputs=Object.fromEntries(new FormData(form));
      let changed=0;
      for(const [key,value] of Object.entries(inputs)){
        const input=form.elements.namedItem(key);
        const dirty=!input.validity.valid||(value?cents(value):undefined)!==config.rates[key];
        input.parentElement.classList.toggle('edited',dirty);
        if(dirty)changed++;
      }
      rateDraft=changed?inputs:null;
      $('#changes').textContent=changed?changed+(changed===1?' cambio sin guardar':' cambios sin guardar'):'Tarifas vigentes';
      $('#undo').disabled=save.disabled=!changed;
      pendingSettings();
    }
    form.oninput=report;report();
    $('#undo').onclick=()=>{rateDraft=null;rates();};
    form.onsubmit=e=>{
      e.preventDefault();
      void transact(async()=>{
        const values=Object.fromEntries([...new FormData(form)].filter(([,value])=>value!=='').map(([key,value])=>[key,cents(value)]));
        Object.assign(config,await request({operation:'rates',revision:config.revision,rates:values}));
        rateDraft=null;
        rates();message('Tarifas guardadas. Los pedidos anteriores conservan sus importes.');
      });
    };
  }
  const pages={home:catalog,new:newOrder,list,rates};
  for(const button of nav.children)button.onclick=()=>transact(pages[button.dataset.page]);
  if(location.hash==='#configuracion')rates();else catalog();
  return ()=>summaryObserver?.disconnect();
}
