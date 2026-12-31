import {icon,serviceTitle} from './service-icons.mjs?v=20261222-marca1';
import {services,states,nextStates,customerFields,jobFields,rateLabels,optionalRates,rateFor,estimateFor,savedJobFields,batteryTiers,dailyCapacity,customerEstimate,usesZone,areasFor,installationZone} from '../supabase/functions/secure-data/service-model.mjs?v=20261215-clima1';

const esc=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const money=n=>n==null?'Por valorar':(n/100).toLocaleString('es-ES',{minimumFractionDigits:2,maximumFractionDigits:2})+' USD';
const cents=value=>Math.round(Number(value)*100);
const feeText=rule=>rule.type==='fixed'?money(rule.value)+' por pedido':
  (rule.value/100).toLocaleString('es-ES')+' % del importe cobrado';
const payoutLabel={pendiente:'Cobro solicitado',procesando:'Cobro en proceso',pagado:'Pagada',archivado:'Cobro archivado',rechazado:'Cobro rechazado'};
const demoCode=id=>'SER-'+String(id).padStart(4,'0');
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
  solar:'Completa los datos que conozcas. El instalador evaluará la complejidad del trabajo.',
  delivery:'Indica la dirección de entrega en los datos del cliente.'
};
const examples={name:'Nombre y apellidos',municipality:'Ej. Playa',address:'Calle, número, entrecalles y reparto',battery:'Ej. litio',roof:'Ej. placa',power:'Ej. 8,5',cable:'Ej. 20',weight:'Ej. 30',distance:'Ej. 8'};
const priceField=(name,label,value,optional=false)=>`<div class="currency"><span aria-hidden="true">$</span><input name="${name}" type="number" ${optional?'placeholder="Manual"':'required'} inputmode="decimal" min="0.01" step="0.01" max="1000000" aria-label="${esc(label)}" value="${esc(value)}"></div>`;
const fieldValue=(f,value)=>f.kind==='date'?value.split('-').reverse().join('/'):f.options?.[value]??value;
const storePhone='5356071095'; // Same destination as PHONE_DUENO_TIENDA in the product checkout.
const singleLine=value=>String(value).replace(/[\u0000-\u001f\u007f\u2028-\u202e\u2066-\u2069*~`]/g,' ').replace(/\s+/g,' ').trim();
const dayText=n=>n+' '+(n===1?'día':'días');
const isDirect=row=>row.source==='customer';
const canShare=row=>Number.isInteger(row?.id)&&row.id>0&&(isDirect(row)||row.rule?.value>0)&&nextStates[row.state]?.length>0;
function expectedFee(row){
  const base=row.price??row.estimate.total;
  if(row.rule.type==='fixed')return row.rule.value;
  return base==null?null:Math.round(base*row.rule.value/10000);
}
// Use the saved snapshot for both the first message and retries, including after a tariff change.
export function serviceWhatsAppURL(row,sellerPhone){
  if(!canShare(row))return null;
  const {client,job,estimate,rule}=row;
  const fields=(items,values)=>items.filter(f=>values[f.name]!=null&&values[f.name]!=='')
    .map(f=>f.label+': '+singleLine(fieldValue(f,values[f.name])));
  const date=new Date(row.created_at).toLocaleDateString('es-ES',{day:'2-digit',month:'2-digit',year:'numeric',timeZone:'America/Havana'});
  const fee=isDirect(row)?null:expectedFee(row);
  const travel=!isDirect(row)&&estimate.lines?.find(line=>line.kind==='travel');
  const lines=[
    '🧾 *SOLICITUD DE SERVICIO #SRV-'+row.id+'*',
    '📅 Registro: '+date+' · '+states[row.state],
    '', '👤 *CLIENTE*',...fields(customerFields(job.service,{saved:true}),client),
    '', '🛠️ *DETALLE DEL SERVICIO*',services[job.service].title+' · '+titleFor(row),
    ...fields(savedJobFields(job),job),
    ...(estimate.schedule?.days?['Duración estimada: '+dayText(estimate.schedule.days)]:[]),
    ...(travel?['Transporte incluido: '+(job.service==='solar'?dayText(travel.quantity)+' × '+money(travel.unit)+' = ':'')+money(travel.amount)]:[]),
    '', '💰 *'+(row.price?'Presupuesto':'Estimado')+': '+money(row.price??estimate.total)+'*',
    ...(!row.price&&estimate.pending.length?['Por revisar: '+estimate.pending.join(' · ')]:[]),
    '',
    ...(isDirect(row)?['*Pedido directo del cliente*']:[
      '👮‍♂️ *DATOS INTERNOS*','Comercial: '+singleLine(row.author),
      ...(sellerPhone?['Tel. del comercial: '+singleLine(sellerPhone)]:[]),
      '*Comisión del comercial: '+feeText(rule)+'*',
      ...(rule.type==='percent'?[fee==null?'Por calcular al confirmar el importe.':'Comisión estimada: '+money(fee)]:[]),
      'Se acredita al confirmar la realización y el cobro.'])
  ];
  const address=new URL('https://api.whatsapp.com/send');
  address.searchParams.set('phone',storePhone);
  address.searchParams.set('text',lines.join('\n'));
  return address.href;
}

// Reserve a blank tab within the confirmation click. Never hand off personal data before the server accepts the order.
function reserveChat(loading='Guardando la solicitud de servicio…'){
  let tab;
  try{
    tab=window.open('about:blank','_blank');
    if(!tab)return null;
    tab.opener=null;
    tab.document.title='ParaTuHogar · Servicios';
    tab.document.body.textContent=loading;
    return tab;
  }catch{tab?.close();return null;}
}
function openChat(tab,url){
  try{
    if(!tab||tab.closed||tab.location.href!=='about:blank')return false;
    if(!url)return false;
    tab.location.replace(url);
    return true;
  }catch{return false;}
}
function description(fields,data){
  return fields.filter(f=>data[f.name]).map(f=>{
    const value=fieldValue(f,data[f.name]);
    return `<div class="${f.wide?'wide':''}"><dt>${esc(f.label)}</dt><dd>${esc(value)}</dd></div>`;
  }).join('');
}
function ask(root,title,copy,action,onConfirm){
  const dialog=document.createElement('dialog');
  dialog.setAttribute('aria-labelledby','confirm-title');
  dialog.innerHTML=`<form method="dialog"><h2 id="confirm-title">${title}</h2><p>${copy}</p><div class="actions">
    <button class="secondary" value="no" autofocus>Seguir editando</button>
    <button class="danger" value="yes">${action}</button></div></form>`;
  root.append(dialog);
  return new Promise(resolve=>{
    // A background tab may defer the dialog's close event. Start saving in the click task.
    if(onConfirm)dialog.onsubmit=e=>{
      if(e.submitter?.value!=='yes')return;
      e.preventDefault();
      onConfirm();
      dialog.close('yes');
      dialog.remove();
      resolve(true);
    };
    dialog.onclose=()=>{dialog.remove();resolve(dialog.returnValue==='yes');};
    dialog.showModal();
  });
}

export function mount(root,{config={},request,local=false,mode,navigation,active,guide,sellerPhone}){
  const logistics=mode==='logistics';
  let pendingTab;
  function closePending(){
    try{if(pendingTab?.location.href==='about:blank')pendingTab.close();}catch{/* The user already left the tab. */}
    pendingTab=null;
  }
  const settings=mode==='settings',seller=mode==='seller',customer=mode==='customer';
  const code=local?demoCode:id=>'SRV-'+id;
  const live=()=>Object.keys(config.published||{}).length>0;
  const canOrder=(service,task)=>local||((seller||customer)&&!!config.published[service+'.'+task]);
  const preview=()=>!local&&(logistics||!live());
  const taskTitle=(service,task)=>services[service].tasks[task]+
    (live()&&!canOrder(service,task)?' · Simulación':'');
  const tasksFor=key=>Object.fromEntries(Object.keys(services[key].tasks)
    .filter(task=>!customer||canOrder(key,task)).map(task=>[task,taskTitle(key,task)]));
  const groups=()=>Object.entries(services).filter(([key])=>Object.keys(tasksFor(key)).length);
  const startJob=()=>!local&&live()&&!canOrder('climate','install')?Object.keys(config.published)[0].split('.'):['climate','install'];
  const newLabel=()=>preview()?'Simular pedido':'Nuevo pedido';
  const tab=(page,glyph,label)=>`<button data-page="${page}">${icon(glyph)}${label}</button>`;
  let nav;
  function renderNavigation(){
    if(logistics)return;
    navigation.replaceChildren();
    nav=null;
    if(customer&&!live())return;
    navigation.innerHTML='<nav aria-label="Servicios">'+
      (settings?'':tab('home','grid','Servicios')+tab('new','add',newLabel()))+
      (settings||customer?'':tab('list','list',seller?'Mis pedidos':'Pedidos'))+
      (settings||local?tab('rates','settings','Ajustes'):'')+'</nav>';
    nav=navigation.querySelector('nav');
    for(const button of nav.children)button.onclick=()=>transact(pages[button.dataset.page]);
  }
  root.innerHTML=`<div id="notice" role="status"></div><div id="view"></div>
    <footer ${logistics?'hidden':''}>${local?'Prueba local · Los datos se borran al detener el servidor.':'ParaTuHogar · Servicios'}</footer>`;
  const $=selector=>root.querySelector(selector);
  const view=$('#view'),notice=$('#notice');
  let advisor;
  function advisorLink(){
    const area=$('#service-advisor');
    if(!area||!advisor||!customer||!active())return;
    const link=area.querySelector('a');
    const job=draft?.service&&services[draft.service]?.tasks[draft.task];
    const text=job?'Hola, ¿me ayudas a solicitar el servicio de '+job.toLowerCase()+'?':'Hola, ¿me ayudas a tramitar un servicio para mi hogar?';
    link.href='https://wa.me/'+advisor.phone+'?text='+encodeURIComponent(text);
    link.textContent='Consultar con '+(advisor.name||'mi comercial');
    area.hidden=false;
  }
  const advisorBar=customer?'<div id="service-advisor" hidden><span>Tu comercial puede tramitar el servicio por ti. También puedes solicitarlo directamente aquí.</span><a class="secondary" target="_blank" rel="noopener noreferrer"></a></div>':'';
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
      if(['quantity','panels','inverters','batteries'].includes(name)){
        const adjust=(step,title,glyph)=>`<button type="button" aria-label="${title} ${label.toLowerCase()}" data-step="${step}">${icon(glyph)}</button>`;
        control=`<div class="stepper">${adjust(-1,'Reducir','remove')}${control}${adjust(1,'Aumentar','add')}</div>`;
      }
    }
    return `<div class="field ${wide?'wide':''}"><label for="f-${name}">${esc(label)}${required?'<span aria-hidden="true" class="required"> *</span>':''}</label>${control}</div>`;
  }
  function offerHelp(parent,step){
    if(!seller||!guide||parent.querySelector('[data-guide-tip]'))return;
    const button=document.createElement('button');
    button.type='button';button.dataset.guideTip='servicios';
    button.setAttribute('aria-haspopup','dialog');
    button.textContent=step===3?'Academia · Revisar la solicitud':'Academia · Elegir servicio';
    button.style.cssText='display:block;min-height:44px;color:#174888;background:#eaf2ff;border-radius:10px;padding:6px 10px;margin-top:6px';
    button.onclick=()=>guide(button,step);
    parent.append(button);
  }
  function message(value='',error=false){
    notice.replaceChildren();notice.className=error?'error':'';
    if(value){
      notice.innerHTML=icon(error?'info':'check')+'<span></span>';
      notice.querySelector('span').textContent=value;
      if(error)offerHelp(notice.querySelector('span'),$('#create')?3:1);
      if(root.isConnected)notice.scrollIntoView({block:'nearest'});
    }
  }
  function select(page){
    summaryObserver?.disconnect();
    stamp++;
    for(const button of nav?.children||[])button.setAttribute('aria-pressed',String(button.dataset.page===page));
    message();view.replaceChildren();
    if(!logistics)window.scrollTo(0,0);
    else if(root.getBoundingClientRect().top<70)root.scrollIntoView({block:'start'});
  }
  async function transact(work){
    if(busy)return;
    busy=true;
    view.inert=true;
    if(nav)nav.inert=true;
    root.setAttribute('aria-busy','true');
    message();
    try{await work();}
    catch(err){
      message(err.message||'Intenta la operación otra vez.',true);
      if(err.status===409){
        const refresh=document.createElement('button');
        refresh.textContent='Actualizar datos';
        refresh.onclick=()=>transact(async()=>{
          if(!local){
            if((logistics||seller)&&!$('#create'))await list();
            else location.reload();
            return;
          }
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
      busy=false;view.inert=false;if(nav)nav.inert=false;root.removeAttribute('aria-busy');
    }
  }
  function quoteHTML(estimate,job,original=false,zoneSelected=true){
    if(customer)estimate=customerEstimate(estimate);
    const schedule=estimate.schedule;
    const zonePrice=customer&&(job.service==='climate'||!!schedule);
    const lines=zonePrice?'':estimate.lines.map(line=>`<div class="line"><span>${esc(line.label)}
      ${!line.quantity||line.quantity===1||line.unit==null?'':`<small>${line.quantity.toLocaleString('es-ES')} × ${money(line.unit)}</small>`}</span><b>${money(line.amount)}</b></div>`).join('');
    return `<div class="ticket-top">${icon('receipt')}<h2>${original?'Estimado original':'Resumen del pedido'}</h2></div>
      <div class="ticket-body">
        <div class="job-name"><span>${services[job.service].title}</span><b>${services[job.service].tasks[job.task]}</b></div>
        ${schedule?.days?`<div class="duration">${icon('calendar')}<div>Duración estimada <strong>${dayText(schedule.days)}</strong>
          ${!customer&&schedule.panelDays&&schedule.equipmentDays?`<small>Paneles · ${dayText(schedule.panelDays)}<br>Inversores y baterías · ${dayText(schedule.equipmentDays)}</small>`:''}</div></div>`:''}
        ${lines}
        <div class="amount"><span>${zonePrice&&zoneSelected?'Estimado según la zona':'Estimado base'}</span><strong>${money(estimate.total)}</strong></div>
        ${zonePrice&&!zoneSelected?'<p class="note">Elige municipio y reparto para ajustar el estimado a tu zona.</p>':''}
        ${seller&&!original&&canOrder(job.service,job.task)?`<div class="fee"><b>Tu comisión</b><strong>${feeText(config.published[job.service+'.'+job.task])}</strong><small>Se acredita al confirmar que el servicio se realizó y se cobró.</small></div>`:''}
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
      <div class="directory">${groups().map(([key,group])=>`
        <section><h3>${picture(key)}${group.title}</h3>
        ${Object.entries(tasksFor(key)).map(([job,label])=>`<button data-job="${job}" data-group="${key}"><span>${label}</span>${icon('next')}</button>`).join('')}</section>`).join('')}</div>`;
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
  function catalogCards(){
    const card=([group,job,title])=>`<button data-group="${group}" data-job="${job}">${picture(group,job)}<span>${title}</span></button>`;
    if(!live()||local)return `<p class="service-scope">Refrigeración y climatización para splits, neveras, refrigeradores y congeladores.</p>
      <div class="categories">${shortcuts.map(card).join('')}</div>`;
    // The directory still lists simulations for sellers. Only orderable jobs get shortcuts.
    return '<div class="service-families">'+groups().map(([group,info])=>{
      const jobs=Object.entries(info.tasks).filter(([job])=>canOrder(group,job));
      if(!jobs.length)return '';
      const hint={climate:'Splits, neveras, refrigeradores y congeladores.',solar:'Paneles, inversores y baterías.'}[group];
      return `<section aria-labelledby="family-${group}" style="--jobs:${jobs.length}">
        <h3 id="family-${group}">${group==='climate'?'Refrigeración y clima':info.title}</h3>
        ${hint?'<p>'+hint+'</p>':''}
        <div class="categories">${jobs.map(([job,label])=>card([group,job,
          shortcuts.find(item=>item[0]===group&&item[1]===job)?.[2]||label])).join('')}</div>
      </section>`;
    }).join('')+'</div>';
  }
  function catalog(){
    select('home');
    const closed=!local&&!live();
    if(customer&&closed){
      view.innerHTML='<div id="catalog">'+mast('Servicios en pausa','Por ahora no estamos recibiendo nuevas solicitudes.',
        '<a class="secondary" href="index.html">Volver a la tienda</a>')+'</div>';
      return;
    }
    view.innerHTML=`<div id="catalog" class="${closed?'locked-services':''}">
      <section class="hero" aria-labelledby="service-title">
        <img src="assets/services/home.webp" alt="" width="2172" height="724" fetchpriority="high">
        <div class="hero-copy">
          <span class="locality">${preview()?icon('clock')+' Simulador':icon('pin')+' Servicio a domicilio'}</span>
          ${closed?'<h1 id="service-title">Servicios<br> <span>en construcción</span></h1>':serviceTitle}
          <p>${preview()?'Prueba los formularios y calcula precios. Las simulaciones no se envían.':local?'Refrigeración y climatización, sistemas solares y mensajería.':seller?'Elige un trabajo y revisa tu comisión antes de solicitarlo.':'Elige el trabajo y consulta el estimado. Te confirmaremos el precio y la fecha.'}</p>
          <button id="start-order" class="primary">${preview()?(draft?.dirty?'Seguir simulando':'Simular servicio'):(draft?.dirty?'Continuar pedido':'Crear pedido')} ${icon('arrow')}</button>
        </div>
        <button id="spot" ${live()&&!canOrder('climate','install')?'hidden':''} aria-label="${canOrder('climate','install')?'Solicitar':'Simular'} montaje de split" title="Montaje de split">${icon('add')}</button>
      </section>
      ${advisorBar}
      <section class="explore" aria-labelledby="explore-title">
        <div class="section-top"><h2 id="explore-title">Explora por servicio</h2>
          <button id="directory" aria-haspopup="dialog">Ver todos ${icon('arrow')}</button></div>
        ${catalogCards()}
      </section>
    </div>`;
    advisorLink();
    $('#start-order').onclick=()=>newOrder();
    if($('#spot'))$('#spot').onclick=()=>choose('climate','install');
    $('#directory').onclick=allServices;
    for(const button of view.querySelectorAll('.categories button')){
      button.onclick=()=>choose(button.dataset.group,button.dataset.job);
    }
  }
  function newOrder(initialService=startJob()[0],initialTask=startJob()[1]){
    select('new');
    draft??={service:initialService,task:initialTask,client:{},jobs:{},key:crypto.randomUUID()};
    const {service,task}=draft;
    const zones=config.zones||[],selectZone=usesZone(service)&&!local;
    const contact=customerFields(service),job=draft.jobs[service]||{};
    if(selectZone){
      const municipalities=Object.fromEntries(zones.map(z=>[z.municipio,z.municipio]));
      Object.assign(contact.find(f=>f.name==='municipality'),{kind:'select',options:{'':'Selecciona el municipio',...municipalities}});
      Object.assign(contact.find(f=>f.name==='locality'),{kind:'select',required:true,options:{}});
    }
    view.innerHTML=mast('Nuevo pedido de servicio','',
      `<button id="reset" title="Limpiar formulario" class="subtle">${icon('reset')}Limpiar formulario</button>`)+
      advisorBar+`<form id="create" autocomplete="off" class="split">
      <div class="stack">
        <div class="options" role="group" aria-label="Tipo de servicio">${groups().map(([key,s])=>`
          <button type="button" class="${key}" data-service="${key}" aria-pressed="${key===service}">
          <span class="mark">${icon('check')}</span>${picture(key)}${s.title}</button>`).join('')}
        </div>
        <section class="panel">${heading('settings','Detalles del trabajo')}
          <div class="fields">
            ${fieldHTML({name:'task',label:'Trabajo solicitado',kind:'select',options:tasksFor(service),wide:true},task)}
            ${hints[service]?`<div class="wide hint">${hints[service]}</div>`:''}
            <div class="fields wide" id="job-fields"></div>
          </div>
        </section>
        <section class="panel">${heading('user','Datos del cliente')}<div class="fields">
          ${selectZone&&!zones.length?'<div class="wide hint" role="alert">No se pudieron cargar los municipios y repartos. <button type="button" class="subtle" id="retry-zones">Reintentar</button></div>':''}
          ${fields(contact,draft.client)}
        </div></section>
      </div>
      <aside><div class="ticket">
        <div id="quote" tabindex="-1" aria-live="polite" aria-atomic="true"></div>
        <div id="preview-contact"></div>
        <div class="ticket-action"><button class="primary" type="submit" disabled></button>
        <p class="note">${icon('lock')} <span></span></p></div>
      </div></aside>
    </form><a href="#quote" id="mobile-total"><span>Ver estimado ${icon('next')}</span><b></b></a>`;
    advisorLink();
    const form=$('#create'),shortcut=$('#mobile-total');
    if(seller&&guide)form.addEventListener('invalid',event=>{
      if(form.querySelector(':invalid')!==event.target)return;
      form.querySelector('[data-guide-tip]')?.remove();
      const host=event.target.closest('.field')||event.target.parentElement;
      offerHelp(host,3);
      event.target.addEventListener('input',()=>host.querySelector('[data-guide-tip]')?.remove(),{once:true});
    },true);
    // Preserve the role fragment (#gestion / #cliente) when jumping to the mobile quote.
    shortcut.onclick=e=>{
      e.preventDefault();
      $('#quote').focus({preventScroll:true});
      $('#quote').scrollIntoView({block:'start'});
    };
    if('IntersectionObserver' in window){
      summaryObserver=new IntersectionObserver(([entry])=>{
        shortcut.hidden=entry.isIntersecting;
      },{rootMargin:'0px 0px -140px 0px'});
      summaryObserver.observe(form.querySelector('.ticket'));
    }
    const read=items=>Object.fromEntries(items.map(f=>[f.name,form.elements.namedItem(f.name).value]));
    let expectedTotal;
    function refreshLocalities(selected){
      const municipality=form.elements.municipality.value;
      const field=form.elements.locality;
      const choices=[...new Set(areasFor(zones,municipality).map(z=>z.localidad))];
      field.disabled=!choices.length;
      field.replaceChildren(new Option(municipality?'Selecciona el reparto':'Elige primero el municipio',''),
        ...choices.map(v=>new Option(v,v)));
      field.value=choices.includes(selected)?selected:'';
    }
    function refreshClient(){
      draft.client=read(contact);
      const {name,municipality,locality,date}=draft.client;
      $('#preview-contact').innerHTML=[['user',name],['pin',[municipality,locality].filter(Boolean).join(' · ')],['calendar',date?.split('-').reverse().join('/')]]
        .filter(([,v])=>v?.trim()).map(([key,value])=>`<div>${icon(key)}<span>${esc(value)}</span></div>`).join('');
    }
    function refreshQuote(){
      const current={service,task:draft.task,...read(jobFields(service,draft.task,job))};
      if(current.task==='install'&&service==='solar'){
        const noInverter=current.inverters!==''&&Number(current.inverters)===0;
        form.elements.power.disabled=noInverter;
        if(noInverter)current.power=form.elements.power.value='';
        form.elements.capacity.setCustomValidity(current.batteries==='0'&&current.capacity?'Revisa la cantidad de baterías.':'');
      }
      Object.assign(job,current);
      draft.jobs[service]=job;
      for(const stepper of form.querySelectorAll('.stepper')){
        const input=stepper.querySelector('input');
        stepper.firstElementChild.disabled=Number(input.value)<=Number(input.min);
        stepper.lastElementChild.disabled=Number(input.value)>=Number(input.max);
      }
      const client=read(contact);
      if(selectZone&&service==='climate'){
        const area=form.elements.locality;
        const zone=installationZone(zones,client);
        area.setCustomValidity(zone&&zone.daily==null?'La zona seleccionada no tiene tarifa disponible.':'');
      }
      if(!$('#job-fields').querySelector('input:invalid')){
        const estimate=estimateFor(current,config.rates,client,zones);
        expectedTotal=estimate.total;
        $('#quote').innerHTML=quoteHTML(estimate,current,false,!!client.locality);
        $('#mobile-total b').textContent=money(estimate.total);
      }else{
        $('#quote').innerHTML='<p class="invalid">Revisa las cantidades para calcular el estimado.</p>';
        $('#mobile-total b').textContent='Revisar datos';
      }
    }
    function updateJob(){
      const enabled=canOrder(service,draft.task);
      const submit=form.querySelector('[type=submit]');
      submit.disabled=!enabled||(selectZone&&!zones.length);
      submit.innerHTML=enabled?(local?'Crear pedido de prueba':'Solicitar servicio')+' '+icon('arrow'):icon('lock')+' Envío no disponible';
      const hint=$('.mast p');
      hint.classList.toggle('simulating',!enabled);
      $('.mast h1').textContent=enabled?'Nuevo pedido de servicio':'Simular servicio';
      hint.textContent=local?'Usa datos ficticios. Esta prueba no genera ventas ni comisiones.':
        enabled?'El equipo confirmará el presupuesto y la fecha del trabajo.':
        'Usa datos de ejemplo. Esta simulación no guarda pedidos ni genera comisiones.';
      form.querySelector('.ticket-action .note span').textContent=enabled?(local?'No se enviarán mensajes al cliente.':
        seller?'Al guardar, se abrirá WhatsApp de Eli con la solicitud y tu comisión.':'Al guardar, se abrirá WhatsApp de Eli con los datos del pedido.'):
        'Este trabajo se habilitará cuando se publique su comisión.';

      $('#job-fields').innerHTML=fields(jobFields(service,draft.task,job),job);
      if(service==='solar'&&draft.task==='install'){
        $('#job-fields').insertAdjacentHTML('beforeend','<p class="wide hint">Para instalar solo baterías, pon 0 en paneles e inversores. El instalador coordinará la fecha contigo según su disponibilidad.</p>');
      }
      if(form.elements.equipment)form.elements.equipment.onchange=event=>{
        job.equipment=event.target.value;
        draft.dirty=true;draft.key=crypto.randomUUID();
        updateJob();
        form.elements.equipment.focus({preventScroll:true});
      };
      refreshQuote();
    }
    if(selectZone){
      refreshLocalities(draft.client.locality);
      if($('#retry-zones'))$('#retry-zones').onclick=()=>release.refreshPortal();
    }
    updateJob();refreshClient();
    form.oninput=event=>{
      if(['task','equipment'].includes(event.target.name))return;
      draft.dirty=true;draft.key=crypto.randomUUID();
      if(contact.some(f=>f.name===event.target.name)){
        if(selectZone&&event.target.name==='municipality')refreshLocalities();
        refreshClient();
        if(selectZone&&['municipality','locality'].includes(event.target.name))refreshQuote();
      }else refreshQuote();
    };
    form.elements.task.onchange=e=>{
      draft.dirty=true;draft.key=crypto.randomUUID();draft.task=e.target.value;
      advisorLink();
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
      const prior=draft.jobs[key]?.task,options=Object.keys(tasksFor(key));
      choose(key,options.includes(prior)?prior:options[0]);
      $('[data-service="'+key+'"]').focus({preventScroll:true});
    };
    form.onsubmit=e=>{
      e.preventDefault();
      const selected=draft.task;
      if(!canOrder(service,selected))return;
      void transact(async()=>{
        if(!local&&!await ask(root,'¿Enviar la solicitud?',esc(services[service].tasks[selected])+' para '+esc(form.elements.name.value)+
          (seller?'. Se registrará el pedido y se abrirá el chat de Eli con los datos y tu comisión.':
            '. Guardaremos la solicitud y abriremos el chat de Eli con los datos del pedido.')+
          ' Pulsa Enviar en WhatsApp para avisarle.',
          'Enviar solicitud',()=>{if(active())pendingTab=reserveChat();}))return;
        try{
          const client=read(contact),job={service,task:selected,...read(jobFields(service,selected,draft.jobs[service]))};
          const operation=customer?'direct':'submit';
          const saved=await request({...(local?{operation:'create'}:{operation,launchRevision:config.launchRevision}),
            ...(selectZone&&(service==='climate'||selected==='install')?{expectedTotal}:{}),
            key:draft.key,revision:config.revision,client,job});
          // Public receipts contain no personal data. The client already has this draft.
          if(customer)Object.assign(saved,{job,client});
          draft=null;filters={q:'',service:'',state:''};limit=50;
          detail(saved);
          const opened=!local&&active()&&openChat(pendingTab,serviceWhatsAppURL(saved,sellerPhone));
          if(opened)pendingTab=null;
          message('Pedido '+code(saved.id)+(local?' creado en la prueba.':' enviado para valoración. '+
            (opened?'Pulsa Enviar en WhatsApp para avisar a Eli.':canShare(saved)?'Usa el botón de WhatsApp para avisar a Eli.':'')));
        }finally{closePending();}
      });
    };
  }
  function staffCommission(row){
    if(isDirect(row))return 'Sin comisión';
    if(row.state==='cancelled')return 'Sin comisión';
    if(row.earned)return money(row.earned)+' · Acreditada';
    if(row.rule.type==='fixed')return feeText(row.rule);
    const amount=expectedFee(row);
    return (row.rule.value/100).toLocaleString('es-ES')+' % · '+(amount==null?'Por calcular':money(amount)+' estimada');
  }
  async function list(){
    select('list');
    const version=stamp;
    const categories=Object.fromEntries(Object.entries(services).map(([k,v])=>[k,v.title]));
    view.innerHTML=mast(seller?'Mis pedidos de servicio':'Pedidos de servicio',seller?'Abre un pedido para ver su comisión y solicitar el cobro.':logistics?'Abre una solicitud para registrar el presupuesto o actualizar el estado.':'Consulta el estimado y actualiza el estado de cada trabajo.',
      `<button id="refresh" title="Actualizar pedidos" class="secondary">${icon('reset')}Actualizar</button>`)+
      (seller?'<div class="balance">Comisiones disponibles de servicios <strong id="available">…</strong></div>':'')+
      `<section class="panel order-panel ${logistics?'staff-orders':''}">
      <div class="filters"><div class="search-box">${icon('search')}<input type="search" id="search" aria-label="Buscar pedidos" placeholder="${logistics?'Cliente, comercial o código':'Cliente, teléfono o código'}" value="${esc(filters.q)}"></div>
      <select id="category" aria-label="Filtrar por servicio"><option value="">Servicios</option>${optionList(categories,filters.service)}</select>
      <select id="filter" aria-label="Filtrar por estado"><option value="">Estados</option>${optionList(states,filters.state)}</select></div>
      <div id="result-meta"><span role="status"></span><button class="subtle" hidden id="clear">Quitar filtros</button></div>
      <div id="orders"><p class="empty">Cargando pedidos…</p></div><button class="secondary" id="more" hidden>Cargar más pedidos</button></section>`;
    const rows=[],search=$('#search'),filter=$('#filter'),category=$('#category'),container=$('#orders'),more=$('#more');
    function filterRows(){
      filters={q:search.value,service:category.value,state:filter.value};
      const q=normalize(filters.q);
      const filtered=rows.filter(r=>(!filters.state||filters.state===r.state)&&(!filters.service||filters.service===r.job.service)&&
        [r.client.name,r.client.phone,code(r.id),titleFor(r),r.client.municipality,r.client.locality||'',r.author].some(v=>normalize(v).includes(q)));
      $('#clear').hidden=!(q||filters.service||filters.state);
      $('#result-meta span').textContent=filtered.length+(filtered.length===1?' pedido':' pedidos')+(more.hidden?'':' entre los cargados');
      container.innerHTML=filtered.length?`<div class="order-grid col-head" aria-hidden="true"><span>Servicio</span><span>Cliente</span>${logistics?'<span>Origen y comisión</span>':''}<span>Estado</span><span>Importe</span></div>`+
        filtered.map(r=>`<button class="order-grid order" data-id="${r.id}">
        <span class="order-title"><span class="thumb ${r.job.service}">${picture(r.job.service,r.job.task)}</span>
          <span><b>${titleFor(r)}</b><small>${code(r.id)} · ${new Date(r.created_at).toLocaleDateString('es-ES')}</small></span></span>
        <span class="client"><b>${esc(r.client.name)}</b><small>${esc([r.client.municipality,r.client.locality].filter(Boolean).join(' · '))}${logistics?' · '+esc(r.client.phone):''}</small></span>
        ${logistics?`<span class="agent"><b>${esc(r.author)}</b><small>${staffCommission(r)}</small></span>`:''}
        ${statusTag(r.state)}<span class="order-price">${seller&&r.earned?`<small class="earned">${money(r.earned)} · ${payoutLabel[r.payout]||'Disponible'}</small>`:''}${money(r.price??r.estimate.total)}<small>${r.state==='done'&&logistics?'Cobrado':r.price?'Presupuesto':r.estimate.total?'Estimado':'Revisión manual'}</small></span>${icon('next')}</button>`).join(''):
        `<div class="empty">${icon('list')}<h2>${rows.length?'Sin coincidencias':'Aún no hay pedidos'}</h2><p>${rows.length?'Prueba con otro nombre o cambia los filtros.':'Las solicitudes aparecerán aquí.'}</p>
         ${rows.length||preview()?'':'<button class="primary" id="first">Crear el primer pedido</button>'}</div>`;
      if($('#first'))$('#first').onclick=()=>newOrder();
      for(const button of container.querySelectorAll('[data-id]'))button.onclick=()=>detail(rows.find(r=>r.id===Number(button.dataset.id)));
    }
    async function load(){
      const data=await request({operation:local?'list':seller?'mine':'queue',before:rows.at(-1)?.id});
      if(stamp!==version)return;
      if(seller)$('#available').textContent=money(data.available);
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
    select(customer?'receipt':'list');
    const {job,client,state}=row,steps=nextStates[state];
    const canWithdraw=seller&&row.earned&&(!row.payout||row.payout==='rechazado');
    const flow=['new','review','quoted','scheduled','done'];
    const labels=['Registro','Valoración','Presupuesto','Agenda','Servicio'];
    const current=flow.indexOf(state);
    view.innerHTML=`<button class="subtle" id="back">${icon('back')}${customer?'Volver a servicios':'Volver a pedidos'}</button>
    <div class="mast"><div><h1>Pedido ${code(row.id)} ${statusTag(state)}</h1>
      <p>${customer?'Solicitud registrada':(isDirect(row)?'Pedido directo · ':'')+'Registrado por '+esc(row.author)} · ${new Date(row.created_at).toLocaleString('es-ES',{dateStyle:'medium',timeStyle:'short'})}</p></div></div>
    <div class="split"><div class="stack">
      <section class="panel"><div class="detail-title"><span class="thumb ${job.service}">${picture(job.service,job.task)}</span><div><p>${services[job.service].title}</p><h2>${titleFor(row)}</h2></div></div>
      <dl>${description(savedJobFields(job),job)}</dl></section>
      <section class="panel">${heading('user','Datos del cliente')}<dl>${description(customerFields(job.service,{saved:true}),client)}</dl></section>
      </div><aside class="stack">
      ${(seller||customer)&&canShare(row)?`<section class="panel service-chat">
        <button class="primary" id="service-chat" type="button">Abrir WhatsApp de Eli ${icon('arrow')}</button>
        <small>El pedido ya está registrado. Si aún no avisaste a Eli, abre el chat y pulsa Enviar.${seller?' Incluye los datos del cliente y tu comisión.':''}</small>
      </section>`:''}
      ${!local&&!isDirect(row)?`<section class="panel fee-detail">
        ${heading('receipt',seller?'Tu comisión':'Comisión del comercial')}
        <p>${feeText(row.rule)}</p>
        ${canShare(row)&&row.rule.type==='percent'?`<p class="predicted-fee">${expectedFee(row)==null?'Por calcular al confirmar el importe.':'Comisión estimada · '+money(expectedFee(row))}</p>`:''}
        ${row.earned?`<strong>${money(row.earned)}</strong>
          <p>${payoutLabel[row.payout]||'Disponible para cobro'}</p>`:
          `<small>${state==='cancelled'?'El pedido cancelado no genera comisión.':'Se acredita al confirmar que el trabajo se realizó y se cobró.'}</small>`}
        ${canWithdraw?`<form id="withdraw">
          ${fieldHTML({name:'method',kind:'select',label:'Método de cobro',options:{efectivo_usd:'Efectivo en USD',transferencia_cup:'Transferencia en CUP'}})}
          <button class="primary">Solicitar cobro ${icon('arrow')}</button>
          <small>De miércoles a lunes. Los pagos se procesan el martes y se aplican los ajustes de nómina pendientes.</small>
        </form>`:''}
      </section>`:''}
      ${(logistics||local)&&steps.length?`<form class="panel" id="transition">${heading('clock','Seguimiento')}
        <ol class="flow" aria-label="Etapa actual">${flow.map((key,i)=>`<li class="${i<=current?'reached':''}" ${i===current?'aria-current="step"':''}><span></span>${labels[i]}</li>`).join('')}</ol>
        ${fieldHTML({name:'state',kind:'select',label:'Cambiar estado',options:Object.fromEntries(steps.map(s=>[s,logistics&&s==='done'?'Realizado y cobrado':states[s]]))})}
        <div id="price"></div><button class="primary">${icon('check')}Guardar estado</button></form>`:''}
      <div class="ticket">
      ${row.price?`<div class="confirmed">Presupuesto registrado<strong>${money(row.price)}</strong></div>`:''}
      ${quoteHTML(row.estimate,job,true)}
    </div></aside></div>`;
    $('#back').onclick=()=>transact(customer?catalog:list);
    if($('#service-chat'))$('#service-chat').onclick=()=>{
      if(!active()||!root.isConnected)return;
      const url=serviceWhatsAppURL(row,sellerPhone);
      if(!url)return;
      const tab=reserveChat('Abriendo WhatsApp de Eli…');
      if(!openChat(tab,url)){
        tab?.close();
        window.location.assign(url);
      }
    };
    if(canWithdraw)$('#withdraw').onsubmit=async e=>{
      e.preventDefault();
      const method=e.currentTarget.elements.method;
      if(!await ask(root,'¿Solicitar el cobro?',money(row.earned)+' de comisión por el pedido '+code(row.id)+'. '+esc(method.selectedOptions[0].textContent)+'.','Confirmar solicitud'))return;
      void transact(async()=>{
        await request({operation:'withdraw',id:row.id,revision:row.revision,method:method.value});
        await list();
        message('Cobro solicitado. Puedes consultar el estado en este pedido.');
      });
    };
    const form=$('#transition');
    if(!form)return;
    const status=form.elements.state;
    const renderPrice=()=>{$('#price').innerHTML=status.value==='quoted'?'<label>Presupuesto (USD)</label>'+priceField('price','Presupuesto (USD)',''):'';};
    status.onchange=renderPrice;renderPrice();
    form.onsubmit=async e=>{
      e.preventDefault();
      if(logistics&&status.value==='done'&&!await ask(root,'¿Se realizó y cobró el servicio?',
        'Confirma que el cliente pagó '+money(row.price)+(isDirect(row)?'. El pedido directo se cerrará sin comisión.':'. Se acreditará la comisión de '+esc(row.author)+' y se cerrará el pedido.'),'Confirmar trabajo y cobro'))return;
      if(status.value==='cancelled'&&!await ask(root,'¿Cancelar el pedido '+code(row.id)+'?','Quedará registrado como cancelado. No podrás volver a abrirlo.','Cancelar pedido'))return;
      void transact(async()=>{
        const update={operation:local?'state':'progress',id:row.id,revision:row.revision,state:status.value};
        if(logistics&&status.value==='done')update.collected=row.price;
        if(status.value==='quoted')update.price=cents(form.elements.price.value);
        const saved=await request(update);
        detail(saved);message('Estado actualizado.');
      });
    };
  }
  function settingsHeader(page){
    select('rates');
    const labels={rates:'Tarifas',commissions:'Comisiones'};
    if(settings)labels.launch='Lanzamiento';
    const copy={
      rates:'Precios en USD. Deja vacías las tarifas opcionales para cotizar cada caso por separado.'+
        (settings?' Al guardar, los precios se aplican a nuevos pedidos.':''),
      commissions:local?'Guarda las reglas para los comerciales. La prueba no calcula comisiones ni modifica saldos.':
        'Define un importe fijo por pedido o un porcentaje del precio cobrado. Guarda las reglas y publícalas en Lanzamiento.',
      launch:'Clientes y comerciales podrán solicitar los trabajos con comisión publicada. Solo los pedidos de comerciales generan comisión.'
    };
    view.innerHTML=mast('Configuración de servicios',copy[page])+
      `<div class="settings-switch" role="group" aria-label="Configuración">
      ${Object.entries(labels).map(([key,title])=>`<button aria-pressed="${page===key}" id="show-${key}">${title}</button>`).join('')}
      </div>`;
    $('#show-rates').onclick=rates;
    $('#show-commissions').onclick=commissionSettings;
    if(settings)$('#show-launch').onclick=launch;
  }
  function launch(){
    settingsHeader('launch');
    pendingSettings();
    const saved=Object.keys(config.commissions),live=Object.keys(config.published);
    const dirty=rateDraft||commissionDraft;
    const changed=saved.length!==live.length||saved.some(key=>{
      const a=config.commissions[key],b=config.published[key];
      return a.type!==b?.type||a.value!==b?.value;
    });
    const publishLabel=live.length?'Publicar cambios':'Lanzar servicios';
    const rows=[...new Set([...saved,...live])].map(key=>{
      const [group,task]=key.split('.');
      const show=rule=>rule?feeText(rule):'Sin habilitar';
      return `<div class="launch-row"><b>${services[group].title} · ${services[group].tasks[task]}</b>
        <div><small>Vigente</small>${show(config.published[key])}</div>
        <div><small>Guardada</small>${show(config.commissions[key])}</div></div>`;
    }).join('');
    view.insertAdjacentHTML('beforeend',`<section class="panel launch">
      ${heading(live.length?'check':'clock',live.length?'Servicios publicados':'Servicios en construcción')}
      <p>${live.length?'Trabajos habilitados para clientes y comerciales · '+live.length:'Las nuevas solicitudes están cerradas.'}</p>
      ${rows||'<p>Para empezar, define al menos una comisión y guarda los cambios.</p>'}
      ${dirty?'<p role="alert">Guarda o deshaz los cambios pendientes antes de publicar.</p>':''}
      <div class="launch-actions">
        ${config.canLaunch?`<button class="primary" id="publish" ${!saved.length||!changed||dirty?'disabled':''}>${publishLabel}</button>
          ${live.length?'<button class="secondary" id="pause">Pausar servicios</button>':''}`:
          '<p>Solo un superadministrador puede publicar o pausar los servicios.</p>'}
        <button class="subtle" id="edit-rules">Configurar comisiones ${icon('arrow')}</button>
      </div>
      <p class="note">${icon('info')} La comisión se acredita cuando el equipo confirma que el trabajo se realizó y se cobró. El comercial puede solicitar el pago desde Mis pedidos.</p>
    </section>`);
    $('#edit-rules').onclick=commissionSettings;
    const change=async publish=>{
      const body=publish?'Se habilitarán para clientes y comerciales los trabajos con comisión guardada ('+saved.length+'). Los demás dejarán de aceptar solicitudes.':
        'Se cerrarán las nuevas solicitudes. Los pedidos en curso y los cobros seguirán disponibles.';
      if(!await ask(root,publish?'¿Publicar las comisiones guardadas?':'¿Pausar todos los servicios?',body,publish?'Confirmar publicación':'Confirmar pausa'))return;
      void transact(async()=>{
        Object.assign(config,await request({operation:publish?'publish':'pause',revision:config.launchRevision,
          ...(publish?{commissionRevision:config.commissionRevision,rateRevision:config.revision}:{})}));
        launch();message(publish?'Servicios publicados para clientes y comerciales.':'Servicios en pausa.');
      });
    };
    if($('#publish'))$('#publish').onclick=()=>change(true);
    if($('#pause'))$('#pause').onclick=()=>change(false);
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
        commissionSettings();message(local?'Configuración guardada. Los pedidos de prueba no generan pagos.':'Configuración guardada. Revisa y publica los cambios en Lanzamiento.');
      });
    };
  }
  function rates(){
    settingsHeader('rates');
    const rateNumber=(key,value)=>Object.hasOwn(dailyCapacity,key)?Number(value):cents(value);
    const rateValue=key=>rateDraft?.[key]??(rateFor(config.rates,key)?(rateFor(config.rates,key)/100).toFixed(2):'');
    const capacityRow=({limit,price},i)=>`<div class="battery-row">
      <input type="number" min="0.01" step="0.01" max="1000" inputmode="decimal" aria-label="${optionalRates[limit]}" name="${limit}" placeholder="kWh" value="${esc(rateValue(limit))}">
      ${input(price)}
      <button type="button" class="subtle" aria-label="Quitar tramo ${i+1}" data-remove-tier>${icon('remove')}</button></div>`;
    const input=key=>priceField(key,rateLabels[key]??optionalRates[key],rateValue(key),key!=='inverterExtra'&&Object.hasOwn(optionalRates,key));
    const rateLine=key=>`<div class="rate-line"><span>${rateLabels[key]??optionalRates[key]}</span>${input(key)}</div>`;
    const tierCount=Math.max(1,...batteryTiers.map(({limit,price},i)=>rateValue(limit)||rateValue(price)?i+1:0));
    view.insertAdjacentHTML('beforeend',
      `<form id="rates">
        <div class="rate-columns">
          <div class="stack">
          <section class="panel">${serviceHeading('climate')}
            <p class="note">${icon('info')} En cada solicitud se suma una sola visita según la tarifa de equipo mediano del reparto, aunque haya varios equipos.</p>
            <h3>Equipos split</h3>
            <table aria-label="Tarifas de climatización">
              <thead><tr><th>Trabajo</th><th>1 T</th><th>1,5 T</th><th>2 T</th></tr></thead>
              <tbody>${[['install','Montaje'],['remove','Desmontaje'],['maintenance','Mantenimiento']].map(([key,label])=>
                `<tr><th scope="row">${label}</th>${['1','1.5','2'].map(t=>`<td>${input(key+t)}</td>`).join('')}</tr>`).join('')}
              </tbody>
            </table>
            <h3>Neveras, refrigeradores y congeladores</h3>
            ${rateLine('coldMaintenance')}
            <h3>Todos los equipos</h3>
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
            ${['small','band5to6','medium','band10to12','large','inverterExtra'].map(rateLine).join('')}
            <p class="note">${icon('info')} La potencia fija el precio del primer inversor. Por cada unidad adicional se suma el suplemento. Las tarifas vacías quedan por valorar.</p>
            <h3>Instalación de baterías</h3>
            <p class="rate-help">Añade los tramos en orden creciente. Cada precio se aplica por batería hasta el límite indicado, inclusive. Las capacidades sin tarifa quedan por valorar.</p>
            <div class="battery-row battery-labels"><span>Hasta (kWh)</span><span>USD por batería</span></div>
            <div id="battery-tiers">${batteryTiers.slice(0,tierCount).map(capacityRow).join('')}</div>
            <button type="button" class="subtle" id="add-tier">${icon('add')} Añadir tramo</button>
            <h3>Duración y transporte</h3>
            <p class="rate-help">Se suman los días de paneles y los de conexión. Los inversores y las baterías comparten jornada. Cada etapa se redondea al día completo.</p>
            ${Object.entries(dailyCapacity).map(([key,{label}])=>`<label class="rate-line daily"><span>${label}</span>
              <input type="number" name="${key}" required step="1" min="1" max="1000" inputmode="numeric" value="${esc(rateDraft?.[key]??rateFor(config.rates,key))}"></label>`).join('')}
            <p class="note">${icon('info')} Por cada día se suma la tarifa de mensajería de un equipo mediano en la zona del cliente. El cliente ve el plazo y el precio de instalación con el traslado incluido.</p>
          </section>
        </div>
        <div class="save-bar"><span id="changes" role="status"></span>
          <button type="button" id="undo" class="subtle">${icon('reset')}Deshacer cambios</button>
          <button type="submit" class="primary">${icon('check')}Guardar tarifas</button>
        </div>
      </form>`);
    const form=$('#rates'),save=form.querySelector('[type=submit]'),tiers=$('#battery-tiers');
    $('#add-tier').onclick=()=>{
      const i=tiers.childElementCount;
      if(i>=batteryTiers.length)return;
      tiers.insertAdjacentHTML('beforeend',capacityRow(batteryTiers[i],i));
      tiers.lastElementChild.querySelector('input').focus();
      report();
    };
    tiers.onclick=event=>{
      const remove=event.target.closest('[data-remove-tier]');
      if(!remove)return;
      const row=remove.closest('.battery-row');
      for(const input of row.querySelectorAll('input'))input.value='';
      // Keep named inputs for cleared tiers so change tracking and Undo remain accurate.
      report();
      row.querySelector('input').focus();
    };
    function report(){
      $('#add-tier').hidden=tiers.childElementCount>=batteryTiers.length;
      let previous=0;
      for(const {limit,price} of batteryTiers){
        const top=form.elements[limit],unit=form.elements[price];
        if(!top)break;
        top.required=!!unit.value;unit.required=!!top.value;
        top.setCustomValidity(top.value&&Number(top.value)<=previous?'Escribe un límite mayor que el tramo anterior.':'');
        if(top.value)previous=Number(top.value);
      }
      const inputs=Object.fromEntries(new FormData(form));
      let changed=0;
      for(const [key,value] of Object.entries(inputs)){
        const input=form.elements.namedItem(key);
        const dirty=!input.validity.valid||(value?rateNumber(key,value):undefined)!==rateFor(config.rates,key);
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
        const values=Object.fromEntries([...new FormData(form)].filter(([,value])=>value!=='').map(([key,value])=>[key,rateNumber(key,value)]));
        Object.assign(config,await request({operation:'rates',revision:config.revision,rates:values}));
        rateDraft=null;
        rates();message('Tarifas guardadas. Los pedidos anteriores conservan sus importes.');
      });
    };
  }
  const pages={home:catalog,new:newOrder,list,rates};
  renderNavigation();
  if(settings||(local&&location.hash==='#configuracion'))rates();
  else if(logistics)void transact(list);
  else catalog();
  let timer,checking=false;
  const release=()=>{closePending();clearInterval(timer);summaryObserver?.disconnect();};
  if(customer)release.setAdvisor=profile=>{advisor=profile;advisorLink();};
  if(seller||customer){
    release.refreshPortal=async()=>{
      if(busy||checking||document.hidden||!root.isConnected||root.querySelector('dialog'))return;
      checking=true;
      try{
        const latest=await request(customer?{operation:'public_catalog'}:{operation:'portal',includeZones:true});
        if(!root.isConnected||busy||root.querySelector('dialog'))return;
        if(latest.launchRevision===config.launchRevision&&latest.revision===config.revision){
          const same=JSON.stringify(latest.zones)===JSON.stringify(config.zones);
          if(same)return;
          config.zones=latest.zones;
          if(!$('#create')||!usesZone(draft.service))return;
        }
        Object.assign(config,latest);
        if(customer){
          renderNavigation();
          if(draft&&!canOrder(draft.service,draft.task)){
            draft=null;
            catalog();
            if(live())message('El trabajo seleccionado ya no está disponible. Elige otro servicio.');
            return;
          }
        }else nav.querySelector('[data-page=new]').innerHTML=icon('add')+newLabel();
        if($('#catalog'))catalog();
        else if($('#create')){
          draft.key=crypto.randomUUID();
          newOrder();
          message('La disponibilidad o los precios han cambiado. Revisa los datos antes de continuar.');
        }
      }catch{/* A stale submission is also checked under lock by the server. */}
      finally{checking=false;}
    };
    timer=setInterval(release.refreshPortal,60000);
  }
  return release;
}
