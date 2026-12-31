(function () {
    'use strict';

    const SYNC_INTERVAL = 15 * 60 * 1000;
    const CLOSED_STATES = new Set(['vendido', 'no_interesado', 'cerrado']);
    const STATE_LABELS = {
        nuevo: 'Nuevo',
        interesado: 'Interesado',
        esperando_pago: 'Esperando pago',
        vendido: 'Vendido',
        no_interesado: 'No interesado',
        cerrado: 'Cerrado',
    };

    let session = null;
    let owner = '';
    let storageKey = '';
    let items = [];
    let lastSync = 0;

    let activeFilter = 'hoy';
    let root = null;

    function normalize(value) {
        return String(value || '')
            .normalize('NFD')
            .replace(/[\u0300-\u036f]/g, '')
            .toLowerCase()
            .replace(/[^a-z0-9]+/g, '_')
            .replace(/^_|_$/g, '');
    }

    function createId() {
        if (globalThis.crypto?.randomUUID) return globalThis.crypto.randomUUID();
        return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (char) => {
            const random = (Math.random() * 16) | 0;
            const value = char === 'x' ? random : (random & 0x3) | 0x8;
            return value.toString(16);
        });
    }

    function escapeHtml(value) {
        return String(value ?? '').replace(
            /[&<>"']/g,
            (char) =>
                ({
                    '&': '&amp;',
                    '<': '&lt;',
                    '>': '&gt;',
                    '"': '&quot;',
                    "'": '&#039;',
                })[char],
        );
    }

    function readJSON(key, fallback) {
        try {
            const value = JSON.parse(localStorage.getItem(key));
            return value ?? fallback;
        } catch (_) {
            return fallback;
        }
    }

    // Cache contents and the cursor are written together, never under another account.
    let cursor = '', quotes = [], excluded = new Set(), alive = true;
    const accountOK = () => alive && Boolean(session && window.PTHSecureData?.token()) &&
        (!window.PTHSecureData.accountId || session.data.id === window.PTHSecureData.accountId());
    function loadLocal() {
        const cache = readJSON(storageKey, {});
        items = Array.isArray(cache.items) ? cache.items : [];
        cursor = Array.isArray(cache.items) && /^\d+$/.test(cache.cursor||'') ? cache.cursor : '';
        lastSync = Number(cache.lastSync) || 0;
        quotes = Array.isArray(cache.quotes) ? cache.quotes : [];
        indexPhones();
    }
    function indexPhones(){
        excluded = new Set(items.filter(x=>x.optout).map(x=>phoneKey(x.telefono)));
    }
    let syncing,
        dirty,
        syncError = '',
        summary = {},
        searchProduct = '',
        guided = false;
    const phoneKey = (value) => {
        const n = String(value || '').replace(/\D/g, '');
        return n.length === 8 ? '53' + n : n;
    };
    const nowISO = () => new Date().toISOString();
    const after = (days) => {
        const d = new Date();
        d.setDate(d.getDate() + days);
        d.setHours(10, 0, 0, 0);
        return d.toISOString();
    };
    function saveLocal() {
        try {
            localStorage.setItem(storageKey, JSON.stringify({ items, lastSync, cursor, quotes }));
        } catch {
            syncError = 'Sin espacio local. Mantén abierta la web hasta sincronizar.';
        }
    }
    async function rpc(args, name='pth_opportunities') {
        if(!accountOK()) throw Error('session');
        const token=window.PTHSecureData.token(),epoch=generation;
        const { data, error } = await supabaseClient.rpc(name, {
            p_id: session.data.id, p_token:token, ...args,
        });
        if(!accountOK() || generation!==epoch || token!==window.PTHSecureData.token())throw Error('session');
        if (error) throw error;
        return data;
    }
    // Serialize requests. Only clear the exact revision acknowledged by the server.
    function sync(force = false) {
        if(!storageKey || !accountOK() || navigator.onLine===false) return;
        if(syncing){ dirty ||= force; return syncing; }
        if(!force && summary.contacts!=null && lastSync && Date.now()-lastSync<SYNC_INTERVAL &&
           !items.some(x=>x._pending))return;
        const epoch=generation;
        syncing = reconcile().catch(e=>{
            if(!accountOK()||generation!==epoch)return;
            syncError = e.message?.includes('conflict')
                ? 'Cambio en otro dispositivo. Guarda tu copia antes de recargar.'
                : 'Sin sincronizar · Reintentar';
        }).finally(()=>{
            if(generation!==epoch)return;
            syncing=null;
            if(!accountOK())return;
            render();
            if(dirty){dirty=false;return sync(true)}
        });
        return syncing;
    }

    async function reconcile(){
        syncError='';
        const pending=items.filter(x=>x._pending);
        const local=new Map(items.map(x=>[x.id,x]));
        for(let i=0;i<pending.length;i+=50){
            const batch=pending.slice(i,i+50).map(({_pending,...x})=>x);
            const result=await rpc({p_rows:batch});
            for(const ack of result.saved){
                const row=local.get(ack.id);
                if(!row)continue;
                row.rev=ack.rev;
                if(row.updated_at===ack.updated_at)delete row._pending;
            }
            saveLocal();
        }
        const previous=cursor;
        let next=cursor||'0', first=true, nextQuotes=quotes, stats=summary;
        const remote=new Map(cursor ? items.map(x=>[x.id,x]) : []);
        while(true){
            const page=await rpc({p_cursor:next,p_more:!first},'pth_op_delta');
            if(!Array.isArray(page?.rows)||!/^\d+$/.test(page.cursor)||page.more&&page.cursor===next)
                throw Error('invalid page');
            if(first){stats=page.summary||{};nextQuotes=page.quotes||[]}
            for(const row of page.rows)remote.set(row.id,row);
            for(const id of page.removed||[])remote.delete(id);
            next=page.cursor;
            if(!page.more)break;
            first=false;
        }
        // An edit made while a read was in flight always wins locally.
        for(const row of items)if(row._pending)remote.set(row.id,row);
        const changed=previous!==next || JSON.stringify(nextQuotes)!==JSON.stringify(quotes);
        items=[...remote.values()];
        quotes=nextQuotes;cursor=next;summary=stats;lastSync=Date.now();
        if(changed){indexPhones();saveLocal()}
    }
    function persistNew(item) {
        items.unshift(item);
        return persistUpdate(item.id, {});
    }
    function persistUpdate(id, patch) {
        const x = items.find((row) => row.id === id);
        if (!x) return;
        const updated_at = new Date(Math.max(Date.now(), (Date.parse(x.updated_at) || 0) + 1)).toISOString();
        Object.assign(x, patch, { updated_at, _pending: true });
        if(x.optout)indexPhones();
        saveLocal();
        render();
        return sync(true);
    }
    function dayStart(date = new Date()) {
        const result = new Date(date);
        result.setHours(0, 0, 0, 0);
        return result;
    }

    function dayEnd(date = new Date()) {
        const result = new Date(date);
        result.setHours(23, 59, 59, 999);
        return result;
    }

    function dueTime(item) {
        if (signal(item) && ['manual', 'consulta', 'precio'].includes(item.stage) && !item.ultimo_contacto)
            return catalogState[clean(item.producto)].ts;
        return item.proximo_contacto ? new Date(item.proximo_contacto).getTime() : Infinity;
    }

    function isClosed(item) {
        return item.optout || blocked(item) || CLOSED_STATES.has(item.estado);
    }

    function initials(name) {
        return String(name || '?')
            .split(/\s+/)
            .slice(0, 2)
            .map((part) => part[0] || '')
            .join('')
            .toUpperCase();
    }

    function statusOptions(selected) {
        return Object.entries(STATE_LABELS)
            .map(
                ([value, label]) =>
                    `<option value="${value}" ${value === selected ? 'selected' : ''}>${label}</option>`,
            )
            .join('');
    }

    const pageSize=20, esc=escapeHtml;
    const byId=id=>document.getElementById(id);
    const $=selector=>root.querySelector(selector);
    const mobile=matchMedia('(max-width:800px)');
    let selection='', query='', facet='', limit=pageSize, offset=0, lastStats='', timer, nextTick=0;
    const drafts=new Map(), omittedLinks=new Set(), dayFormat=new Intl.DateTimeFormat('es',{day:'numeric',month:'short'});
    const clockFormat=new Intl.DateTimeFormat('es',{hour:'numeric',minute:'2-digit',hour12:true});
    const quoteDay=new Intl.DateTimeFormat('sv-SE',{timeZone:'America/Havana'});
    const visible=()=>Boolean(root?.open && !document.hidden);
    function opportunities(){
        const today=quoteDay.format(new Date());
        return items.concat(quotes.map(q=>({
            id:'q-'+q.id, quote:q, cliente:q.title, producto:byProductId.get(q.product)?.nombre,
            estado:'nuevo',stage:'quote',proximo_contacto:q.due===today?dayStart().toISOString():
                q.due<today?new Date(dayStart()-1).toISOString():q.due+'T12:00:00'
        })));
    }
    function getStats(){
        const start=dayStart().getTime(),now=Date.now();
        const stats={overdue:0,today:0,interested:0,next:0,closed:0,done:0,offers:0};
        const seen=new Set();
        nextTick=dayEnd().getTime()+1;
        for(const x of opportunities()){
            if(logs(x).some(l=>Date.parse(l.at)>=start))seen.add(phoneKey(x.telefono)||x.id);
            if(isClosed(x)){stats.closed++;continue}
            const due=dueTime(x);
            if(due>now){stats.next++;nextTick=Math.min(nextTick,due)}
            else if(x.quote)stats.offers++;
            else if(due<start)stats.overdue++;
            else stats.today++;
            if(interested(x))stats.interested++;
        }
        stats.done=seen.size;
        stats.now=stats.overdue+stats.today+stats.offers;
        return stats;
    }
    function interested(x){
        return !isClosed(x)&&!postSale(x)&&['interesado','esperando_pago'].includes(x.estado);
    }
    function filteredItems(){
        const now=Date.now(), start=dayStart().getTime(),term=normalize(query);
        const number=query.replace(/\D/g,'');
        const search=window.PTHCatalogSearch?.match(query);
        const list=[];
        for(const x of opportunities()){
            const closed=isClosed(x),due=dueTime(x);
            if(searchProduct && (x.quote||closed||postSale(x)||clean(x.producto)!==clean(searchProduct)))continue;
            if(query && !(term&&normalize(x.cliente).includes(term) ||
                term&&normalize(x.producto).includes(term) ||
                number&&/^[+\d\s().-]+$/.test(query)&&phoneKey(x.telefono).includes(number) ||
                search&&search({nombre:x.producto||'',categoria:''})))continue;
            if(!query&&!searchProduct&&!facet){
                if(activeFilter==='hoy'&&(closed||due>now))continue;
                if(activeFilter==='proximos'&&(closed||due<=now))continue;
                if(activeFilter==='cerrados'&&!closed)continue;
            }
            if(facet && (closed || !({
                atrasados:due<start, interesados:interested(x), quote:!!x.quote,
                cita:x.stage==='cita', pago:x.estado==='esperando_pago', posventa:postSale(x),
                vuelve:signal(x)==='De nuevo disponible', baja:signal(x)==='Bajó de precio',
            })[facet]))continue;
            list.push({x,due,rank:closed?-1:score(x),group:closed?2:due<=now?0:1});
        }
        return list.sort((a,b)=>a.group-b.group ||
            (a.group===0?b.rank-a.rank||a.due-b.due:a.group===1?a.due-b.due:
                (Date.parse(b.x.updated_at)||0)-(Date.parse(a.x.updated_at)||0))).map(r=>r.x);
    }
    function dueLabel(x){
        if(x.quote)return x.quote.due===quoteDay.format(new Date())?'Hoy':dayFormat.format(new Date(x.quote.due+'T12:00:00'));
        const t=isClosed(x)?Date.parse(x.updated_at):dueTime(x);
        if(!Number.isFinite(t))return 'Sin fecha';
        const today=dayStart(),yesterday=new Date(today);
        yesterday.setDate(today.getDate()-1);
        if(t<yesterday.getTime()||t>dayEnd().getTime())return dayFormat.format(t);
        return (t<today?'Ayer, ':'')+clockFormat.format(t);
    }
    const btn=(a,t,i='',c='',value='')=>'<button type="button" data-action="'+a+'" data-value="'+esc(value)+'" class="'+c+'">'+(i?icon(i):'')+esc(t)+'</button>';
    const ic=(a,k,label,c='')=>'<button type="button" class="ico '+c+'" data-action="'+a+'" aria-label="'+esc(label)+'">'+icon(k)+'</button>';
    const reason=x=>{
        if(blocked(x))return ['No contactar','ban','finish'];
        if(isClosed(x))return [STATE_LABELS[x.estado],'check',x.sale?'sold':'finish'];
        if(x.quote)return ['Cotización','note',''];
        if(postSale(x))return ['Posventa','person',''];
        const notice=signal(x);
        if(notice==='Bajó de precio'){
            const saved=catalogState[clean(x.producto)]?.discount;
            return [saved>0?'Bajó $'+saved.toLocaleString('en-US',{maximumFractionDigits:2}):notice,'tag','cutprice'];
        }
        if(notice)return ['Volvió a entrar','box','restock'];
        if(x.stage==='cita')return ['Cita acordada','calendar',''];
        if(x.stage==='recompra')return ['Recompra','history',''];
        if(x.stage==='silencio')return ['Sin respuesta','clock','pay'];
        if(x.estado==='esperando_pago')return ['Pendiente de pago','clock','pay'];
        return [STATE_LABELS[x.estado]||'Seguimiento','person',''];
    };
    function tag(x){const [label,i,c]=reason(x);return '<span class="tag '+c+'">'+icon(i)+esc(label)+'</span>'}
    function picture(x){
        const p=product(x);
        if(p?.thumbnail && window.PTHProductImages && typeof fixDriveUrl==='function'){
            return '<div class="picture">'+window.PTHProductImages.thumbnail(fixDriveUrl(p.thumbnail),'op-photo')+'</div>';
        }
        return '<div class="initials">'+esc(initials(x.cliente||'Cliente'))+'</div>';
    }
    function amount(x){
        const p=product(x);
        if(x.quote||isClosed(x)||postSale(x)||!p)return '';
        return available(p)?'$'+Number(p.precio).toLocaleString('en-US',{maximumFractionDigits:2})+' USD':'Agotado';
    }
    const opts={atrasados:'Atrasados',interesados:'Interesados',cita:'Citas acordadas',vuelve:'Volvieron al catálogo',
        baja:'Bajadas de precio',pago:'Pendientes de pago',quote:'Cotizaciones',posventa:'Posventa'};
    function cardHTML(x){
        const closed=isClosed(x),late=!closed&&dueTime(x)<dayStart();
        return '<article data-id="'+esc(x.id)+'" class="pth-followup-card entry '+(x.id===selection?'sel':'')+'">'+
          '<button type="button" class="row" data-action="select" aria-pressed="'+(x.id===selection)+'">'+picture(x)+
          '<span class="copy"><span class="line"><strong class="who cut">'+esc(x.cliente||'Cliente')+
          '</strong><span class="when '+(late?'late':'')+'">'+esc(dueLabel(x))+'</span></span><span class="prod cut">'+
          esc(x.quote?.count>1?x.quote.count+' equipos':x.producto||x.telefono||'Revisar oferta')+
          '</span><span class="line">'+tag(x)+'<strong class="rowprice">'+esc(amount(x))+'</strong></span></span></button>'+
          (mobile.matches&&!closed&&!guided?'<div class="ctl">'+(x.quote?btn('quote','Revisar','note','light'):btn('whatsapp','WhatsApp','wa','whats'))+
          btn('schedule','Agendar','calendar','sub')+ic('actions','more','Más acciones para '+x.cliente,'dots')+'</div>':'')+
          (x._pending?'<small class="draft">Pendiente de sincronizar</small>':'')+'</article>';
    }
    function affiliateOption(x,p){
        const key=signature(x,p);
        return '<label class="linkopt"><input type="checkbox" data-link="'+esc(key)+'"'+
            (omittedLinks.has(key)?'':' checked')+'> Incluir mi enlace del equipo</label>';
    }
    function detail(x){
        if(!x)return '<div class="empty"><h3>Sin contactos en esta vista</h3><p>Busca en toda la agenda o añade una consulta.</p>'+btn('new','Nuevo contacto','plus','main')+'</div>';
        const p=product(x),closed=isClosed(x),sell=available(p)&&!x.quote&&!closed;
        const related=!closed&&!x.quote&&p&&!available(p)&&!postSale(x)?alternatives(x):'';
        const key=signature(x,p);
        const actions=x.quote?btn('quote','Ver cotización','note','main')+btn('schedule','Agendar','calendar','ghost')+btn('quote-done','Atendida','check','light'):
            btn('send','WhatsApp','wa','whats')+btn('schedule','Agendar','calendar','ghost')+
            (sell?btn('cart','Crear pedido','cart','light'):btn('more','Historial','history','light'));
        return '<section data-id="'+esc(x.id)+'"><div class="top"><div class="person"><div class="initials">'+esc(initials(x.cliente||'Cliente'))+
            '</div><div><h2>'+esc(x.cliente||'Cliente')+'</h2><p class="quiet">'+esc(x.quote?'Revisar el '+x.quote.due:x.telefono)+' · '+esc(dueLabel(x))+'</p></div></div>'+
            (!closed?ic('actions','more','Opciones de contacto','ghost'):'')+'</div>'+
            '<div class="detailprod">'+(p?picture(x):'')+'<div class="product">'+tag(x)+'<h3>'+
            esc(x.quote?.count>1?x.quote.count+' equipos':x.producto||'Consulta general')+'</h3>'+
            '<div class="price">'+esc(amount(x))+'</div>'+
            (sell&&!postSale(x)&&p.comision!=null?'<div class="gain">Comisión estimada <b>'+esc(money(p.comision))+'</b></div>':'')+
            (sell?btn('story','Tarjeta de Magic Studio','pen','art'):'')+'</div></div>'+
            (x.nota_corta?'<div class="note flex">'+icon('note')+'<p>'+esc(x.nota_corta)+'</p></div>':'')+
            related+(!closed?(!x.quote?'<div class="msg"><div class="line"><h3>Mensaje de WhatsApp</h3><span>'+icon('pen')+' Editable</span></div>'+
            '<textarea data-draft data-version="'+esc(key)+'" aria-label="Mensaje de WhatsApp" rows="3">'+esc(drafts.get(key)??message(x))+'</textarea>'+
            (sell&&!postSale(x)?affiliateOption(x,p):'')+'</div>':'')+
            '<div class="cta">'+actions+'</div>':'')+
            (!x.quote?'<div class="history spread">'+btn('more','Historial y ofertas','history')+
            (!blocked(x)&&!x.sale?btn('edit','Editar','pen'):'')+'</div>':'')+'</section>';
    }
    function render(){
        if(!accountOK())return;
        const stats=getStats();
        updateLauncherBadge(stats.now);
        const state=JSON.stringify(stats);
        if(lastStats!==state){
            lastStats=state;
            window.dispatchEvent(new CustomEvent('pth:followups-updated',{detail:{stats}}));
        }
        if(!root?.open)return;
        const list=filteredItems();
        if(!list.length)guided=false;
        offset=Math.min(offset,Math.max(list.length-1,0));
        if(guided)selection=list[offset]?.id;
        if(!list.some(x=>x.id===selection))selection=list[0]?.id;
        $('.tabs').innerHTML=[['hoy','Ahora',stats.now],['proximos','Próximos',stats.next],['cerrados','Cerrados',null]]
            .map(([v,t,n])=>'<button type="button" data-filter="'+v+'" class="'+(!facet&&!query&&!searchProduct&&activeFilter===v?'on':'')+'">'+t+
                (n===null?'':'<span class="num">'+n+'</span>')+'</button>').join('');
        $('.find [data-action="filter"]').classList.toggle('applied',Boolean(facet));
        $('.extras').innerHTML=facet||query||searchProduct?btn('clear',opts[facet]||searchProduct||'Toda la agenda','close','light')+'<small>'+list.length+' resultados</small>':'';
        const target=$('.rows'),prior=target.scrollTop;
        const chosen=list.find(x=>x.id===selection);
        const right=$('.right'),editing=right.contains(document.activeElement)&&document.activeElement.matches('textarea')&&right.firstElementChild?.dataset.id===selection;
        root.classList.toggle('guided',guided);
        if(!editing)right.innerHTML=(!mobile.matches||guided)?detail(chosen):'';
        target.innerHTML=guided?(chosen?'<div class="flex">'+btn('guide','Ver lista','grid','ghost')+
            '<small>'+(offset+1)+' de '+list.length+'</small>'+btn('skip','Siguiente','arrow','light')+'</div>':
            '<div class="empty">No quedan contactos para ahora. '+btn('guide','Ver lista','grid')+'</div>'):
            list.length?list.slice(0,limit).map(cardHTML).join('')+(list.length>limit?btn('load','Ver más ('+(list.length-limit)+')','down','wide light'):''):
            '<div class="empty"><h3>'+(query||facet||searchProduct?'Sin coincidencias':'Sin pendientes en esta sección')+'</h3>'+
            (query||facet||searchProduct?btn('clear','Quitar filtros','close'):btn('new','Nuevo contacto','plus'))+'</div>';
        target.scrollTop=prior;
        const total=stats.done+stats.now;
        $('.progress').innerHTML='<div class="line"><b>Atendidos hoy</b><span>'+stats.done+' de '+total+'</span></div><div class="track"><i style="width:'+100*stats.done/(total||1)+'%"></i></div>';
        setSyncLabel(syncError || (navigator.onLine===false?'Sin conexión':items.some(x=>x._pending)?'Cambios pendientes':
            lastSync?'Sincronizado '+relativeTime(lastSync):'Actualizando…'));
        window.PTHMiniPhotos?.watch(root);
    }
    function relativeTime(timestamp) {
        const minutes = Math.max(0, Math.round((Date.now() - timestamp) / 60000));
        if (minutes < 2) return 'ahora';
        if (minutes < 60) return `hace ${minutes} min`;
        return `hace ${Math.round(minutes / 60)} h`;
    }

    function setSyncLabel(text) {
        const label = root?.querySelector('.pth-followup-sync');
        if (label) label.textContent = text;
    }

    function updateLauncherBadge(count) {
        const badge = document.getElementById('pth-followup-launcher-badge');
        if (!badge) return;
        badge.textContent = count > 99 ? '99+' : String(count);
        badge.style.display = count ? 'grid' : 'none';
    }

    function existingOrders() {
        try {
            if (typeof myOrdersData !== 'undefined' && Array.isArray(myOrdersData)) {
                return myOrdersData;
            }
        } catch (_) {}
        return [];
    }

    function formHTML(item = null) {
        const orders = summary.unique_name ? existingOrders() : [];
        const next = item?.proximo_contacto
            ? new Date(new Date(item.proximo_contacto).getTime() - new Date().getTimezoneOffset() * 60000)
                  .toISOString()
                  .slice(0, 16)
            : new Date(Date.now() + 24 * 60 * 60 * 1000 - new Date().getTimezoneOffset() * 60000)
                  .toISOString()
                  .slice(0, 16);
        const orderOptions = orders
            .map(
                (order) =>
                    `<option value="${escapeHtml(order.id)}">${escapeHtml(order.cliente)} · ${escapeHtml(String(order.producto || '').slice(0, 42))}</option>`,
            )
            .join('');

        return `
            <form class="pth-followup-form" data-version="${esc(item?.updated_at)}" data-pedido-id="${escapeHtml(item?.pedido_id || '')}" data-edit-id="${escapeHtml(item?.id || '')}">
                <div class="pth-followup-topline">
                    <div>
                        <p class="pth-followup-kicker">Acción comercial</p>
                        <h3>${item ? 'Editar seguimiento' : 'Nuevo seguimiento'}</h3>
                    </div>
                    <button type="button" class="pth-followup-icon-btn" data-action="close-form" aria-label="Cerrar formulario">✕</button>
                </div>
                ${
                    orders.length && !item
                        ? `
                    <label class="pth-followup-field">
                        <span>Completar desde un pedido</span>
                        <select name="source_order"><option value="">Seleccionar cliente…</option>${orderOptions}</select>
                    </label>`
                        : ''
                }
                <div class="pth-followup-form-grid">
                    <label class="pth-followup-field"><span>Cliente *</span><input name="cliente" required maxlength="100" value="${escapeHtml(item?.cliente || '')}"></label>
                    <label class="pth-followup-field"><span>Teléfono *</span><input name="telefono" ${item?.sale ? 'readonly' : ''} required maxlength="30" inputmode="tel" value="${escapeHtml(item?.telefono || '')}"></label>
                </div>
                ${!item ? '<label class="pth-followup-field"><span>Motivo del recordatorio</span><select name="reason"><option value="manual">Elegir fecha</option><option value="consulta">Consulta · 3 horas</option><option value="precio">Pidió precio · 24 horas</option><option value="pago">Pago · 24 horas</option></select></label>' : ''}
                <label class="pth-followup-field"><span>Producto de interés</span><input name="producto" maxlength="160" value="${escapeHtml(item?.producto || '')}"></label>
                <div class="pth-followup-form-grid">
                    <label class="pth-followup-field"><span>Próximo contacto *</span><input type="datetime-local" name="proximo_contacto" required value="${next}"></label>
                    <label class="pth-followup-field"><span>Estado</span><select name="estado">${statusOptions(item?.estado || 'nuevo')}</select></label>
                </div>
                <label class="pth-followup-field"><span>Nota breve</span><textarea name="nota_corta" maxlength="300" placeholder="Qué necesita, objeción o próximo paso…">${escapeHtml(item?.nota_corta || '')}</textarea></label>
                <div class="pth-followup-actions">
                    <button type="submit" class="pth-followup-primary">${item ? 'Guardar cambios' : 'Crear recordatorio'}</button>
                    ${item?.id ? '<button type="button" class="pth-followup-primary is-whatsapp" data-action="whatsapp-form">Guardar y preparar WhatsApp</button>' : ''}
                    <button type="button" class="pth-followup-secondary" data-action="close-form">Cancelar</button>
                </div>
                <p class="pth-followup-mode">Solo se guardan datos comerciales mínimos. No incluye comisión, CI ni dirección.</p>
            </form>`;
    }

const icons={
plus:'M5 12h14M12 5v14',moon:'M20.8 13A8.9 8.9 0 0 1 11 3 9 9 0 1 0 20.8 13Z',
sun:'M12 2v2m0 16v2M4.93 4.93l1.42 1.42M17.65 17.65l1.42 1.42M2 12h2m16 0h2M4.93 19.07l1.42-1.42M17.65 6.35l1.42-1.42M16.5 12a4.5 4.5 0 1 1-9 0 4.5 4.5 0 0 1 9 0',
stats:'M3 3v17h18M8 15v-4M13 15V5M18 15V8',search:'M17.5 10.5a7 7 0 1 1-14 0 7 7 0 0 1 14 0M16 16l5 5',
grid:'M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z',
clock:'M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0M12 7v5l3 2',
more:'M5 12h.1m6.9 0h.1m6.9 0h.1',check:'M4 12l5 5L20 6',close:'M6 6l12 12M6 18L18 6',
cart:'M2 3h2l3 13h11l3-10H6M10 20a1 1 0 1 1-2 0 1 1 0 1 1 2 0m9 0a1 1 0 1 1-2 0 1 1 0 1 1 2 0',
filter:'M3 6h3m4 0h11M3 12h10m4 0h4M3 18h5m4 0h9M6 4h4v4H6zM13 10h4v4h-4zM8 16h4v4H8z',
tag:'M3 3h9l9 9-9 9-9-9zM8 8h.1',note:'M4 5a2 2 0 0 1 2-2h12a2 2 0 0 1 2 2v10l-6 6H6a2 2 0 0 1-2-2zM8 8h8M8 12h5M14 21v-6h6',
box:'M3 7l9-5 9 5v10l-9 5-9-5zM3 7l9 5 9-5M12 12v10M7 5l9 5',
calendar:'M4 5h16a1 1 0 0 1 1 1v14a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1M7 3v4M17 3v4M3 10h18M8 15h2',
down:'M6 9l6 6 6-6',pen:'M14 5l5 5M4 16l13-13a1.5 1.5 0 0 1 2 0l2 2a1.5 1.5 0 0 1 0 2L8 20l-5 1z',
history:'M3 5v5h5M3.5 10a9 9 0 1 1 1 7M12 7v5l3 2',
wa:'M3 21.2l1.4-4.8a9 9 0 1 1 3.4 3.3Z',
bell:'M18 9a6 6 0 0 0-12 0c0 6-3 6-3 8h18c0-2-3-2-3-8M10 21h4',link:'M10 13a5 5 0 0 0 7 0l3-3a5 5 0 0 0-7-7l-2 2M14 11a5 5 0 0 0-7 0l-3 3a5 5 0 0 0 7 7l2-2',
help:'M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0M9 9a3 3 0 1 1 4 3c-1 .5-1 1-1 2M12 17h.1',
ban:'M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0M6 6l12 12',
arrow:'M4 12h16M14 6l6 6-6 6',person:'M16 7a4 4 0 1 1-8 0 4 4 0 0 1 8 0M4 21v-1a6 6 0 0 1 6-6h4a6 6 0 0 1 6 6v1'
};
function icon(k){return '<svg viewBox="0 0 24 24" aria-hidden="true"><path '+(k==='more'?'style="stroke-width:4"':'')+' d="'+icons[k]+'"/>'+(k==='wa'?'<path fill="currentColor" stroke="none" d="M8 7.3c.4-.4 1.2-.3 1.5.2l1 2.2c.2.4-.2.8-.7 1.5.7 1.4 1.7 2.3 3.3 3l1-1.1c.2-.3.6-.3.9-.2l2.1 1c.5.3.3 1.3-.1 1.9-1 1.5-3.1 1.3-5.6-.2-1.8-1-4.7-4.1-4.4-6.3.1-.8.5-1.5 1-2z"/>':'')+'</svg>'}
    const layout=`<header><div class="wrap bar">
<div class="flex logo"><img alt="" src="/assets/icon-logo-96.webp">Para Tu Hogar</div>
<div class="toolset"><button class="home desktop" data-action="close">${icon("grid")} Catálogo</button><span class="split desktop"></span><button class="ico mobile" data-action="results" aria-label="Resultados">${icon("stats")}</button><button class="ico" data-action="theme" aria-label="Cambiar tema">${icon("moon")}</button><button class="ico mobile" data-action="settings" aria-label="Más opciones">${icon("more")}</button><button class="ico" data-action="close" aria-label="Cerrar agenda">${icon("close")}</button></div></div></header>
<main class="wrap agenda-main"><div class="headline"><h1>Mis oportunidades</h1><div class="toolset">
<button class="desktop ghost" data-action="results">${icon("stats")} Resultados</button><button class="main" data-action="new">${icon("plus")} Nuevo<span class="desktop">contacto</span></button><button class="desktop ghost ico" data-action="settings" aria-label="Más opciones">${icon("more")}</button></div></div>
<section class="board"><div class="box listbox"><nav class="tabs" aria-label="Cuándo atender"></nav><div class="find"><label class="search">${icon("search")}<input  placeholder="Cliente, equipo o teléfono" type="search" autocomplete="off" aria-label="Buscar en toda la agenda"></label><button class="ico ghost" aria-label="Filtros" data-action="filter">${icon("filter")}</button></div><div class="extras"></div><div class="rows pth-followup-list"></div><div class="progress"></div></div>
<section class="box right" aria-label="Detalle del seguimiento"></section></section></main>
<footer class="wrap spread"><button type="button" data-action="sync" class="pth-followup-sync"></button><button type="button" data-action="guide">${icon("arrow")} Atender uno a uno</button><button type="button" data-action="help">${icon("help")} Cómo funciona</button></footer><dialog class="sheet" aria-label="Opciones de seguimiento"><div class="dialog"></div></dialog>`;
    const help=`<p>En <b>Ahora</b> verás las citas vencidas y los contactos que ya toca atender. Usa «Atender uno a uno» para revisarlos en orden. «Próximos» incluye más tarde y otros días.</p>
    <p>Pulsa Nuevo para anotar lo que te pidió cada cliente. Las cotizaciones nuevas tendrán un recordatorio para el día siguiente, que puedes cambiar o quitar.</p>
    <p>Revisa el mensaje antes de abrir WhatsApp. Al volver, registra la respuesta. «No envié el mensaje» deja la tarea pendiente. Agendar por tu cuenta tampoco registra un contacto.</p>
    <p>Si le interesa, el seguimiento será mañana. Si no responde, volverá en tres días y se cerrará tras dos intentos. Si pide que no le escribas, pulsa «No volver a contactar».</p>
    <p>Cuando compre, vincula el pedido para medir las entregas y comisiones de los últimos 30 días. Solo cuentan pedidos creados dentro de los 14 días posteriores a un contacto registrado.</p>`;
    function sheet(html){
        const wrap=$('.sheet');
        $('.dialog').innerHTML=html;
        if(!wrap.open)wrap.showModal();
        wrap.scrollTop=0;
        window.PTHMiniPhotos?.watch(wrap);
    }
    function panel(x,html,title=''){
        sheet('<div class="top"><h2>'+esc(title||x.cliente||'Seguimiento')+'</h2>'+ic('close-form','close','Cerrar')+'</div>'+
            '<div class="op-sheet" data-id="'+esc(x.id)+'">'+html+'</div>');
    }
    function openForm(item=null){
        sheet(formHTML(item));
        $('.sheet form [name=producto]').setAttribute('list','pth-op-products');
        $('.sheet form').insertAdjacentHTML('beforeend','<datalist id="pth-op-products">'+
            [...products.values()].map(p=>'<option value="'+esc(p.nombre)+'"></option>').join('')+'</datalist>');
    }
    function closeForm(){if(root&&$('.sheet').open){window.PTHMiniPhotos?.stop($('.sheet'));$('.sheet').close()}}
    function fillFromOrder(select) {
        const order = existingOrders().find((row) => String(row.id) === String(select.value));
        if (!order) return;
        const form = select.closest('form');
        form.elements.cliente.value = order.cliente || '';
        form.elements.telefono.value = order.telefono || '';
        form.elements.producto.value = order.producto || '';
        form.dataset.pedidoId = order.id || '';
    }

    async function submitForm(form) {
        const editId = form.dataset.editId;
        const payload = {
            cliente: form.elements.cliente.value.trim(),
            telefono: form.elements.telefono.value.trim(),
            producto: form.elements.producto.value.trim(),
            estado: form.elements.estado.value,
            proximo_contacto: new Date(form.elements.proximo_contacto.value).toISOString(),
            nota_corta: form.elements.nota_corta.value.trim().slice(0, 300),
            pedido_id: form.dataset.pedidoId || null,
        };
        if (!payload.cliente || !payload.telefono || !payload.proximo_contacto) return;

        if (blocked(payload)) return alert('Este teléfono está excluido.');
        if (!/^[1-9]\d{8,14}$/.test(phoneKey(payload.telefono))) return alert('Escribe un teléfono válido.');
        if (
            !CLOSED_STATES.has(payload.estado) &&
            items.some(
                (x) => x.id !== editId && !isClosed(x) && phoneKey(x.telefono) === phoneKey(payload.telefono),
            )
        )
            return alert('Ya tienes una oportunidad abierta para este teléfono.');
        const prev = items.find((x) => x.id === editId);
        payload.stage =
            form.elements.reason?.value ||
            (prev?.estado === payload.estado ? prev.stage : 'cita') ||
            'manual';
        if (!prev && payload.stage !== 'manual') {
            payload.estado = payload.stage === 'pago' ? 'esperando_pago' : 'interesado';
            payload.proximo_contacto = new Date(
                Date.now() + (payload.stage === 'consulta' ? 3 : 24) * 3600000,
            ).toISOString();
        }
        if (prev && prev.proximo_contacto?.slice(0, 16) !== payload.proximo_contacto.slice(0, 16))
            payload.stage = 'cita';
        if(editId&&(!prev||blocked(prev)||prev.sale||form.dataset.version!==String(prev.updated_at||'')))
            return alert('La ficha cambió. Vuelve a abrirla para revisar los datos.');
        if(form.dataset.compose&&CLOSED_STATES.has(payload.estado))
            return alert('Para contactar por WhatsApp, el seguimiento debe estar abierto.');
        closeForm();
        if (editId) {
            persistUpdate(editId, payload);
            if(form.dataset.compose)compose(prev);
        } else {
            const now = new Date().toISOString();
            persistNew({
                id: createId(),
                gestor: owner,
                subgestor: session.data?.parent_id ? owner : null,
                ...payload,
                ultimo_contacto: null,
                created_at: now,
                updated_at: now,
            });
        }
    }

    const logs = (x) => x.history || [];
    const blocked = x => !!x.telefono && excluded.has(phoneKey(x.telefono));
    const postSale = (x) =>
        x.stage === 'posventa' || (!x.stage && /^(Posventa:|Cliente protegido importado)/.test(x.nota_corta));
    const clean = (s) =>
        normalize(
            String(s || '')
                .replace(/^\d+x\s*/i, '')
                .replace(/\[USD\]/gi, ''),
        );
    let products = new Map(), byProductId=new Map();
    function refreshCatalog() {
        if (typeof productosRaw === 'undefined' || !productosRaw.length) return;
        products = new Map(productosRaw.map((p) => [clean(p.nombre), p]));
        byProductId = new Map(productosRaw.map(p=>[String(p.id),p]));
        const prev = readJSON(storageKey + '_catalog', {});
        const next = {};
        for (const [key, p] of products) {
            const old = prev[key];
            const price = Number(p.precio),
                available = isProductCurrentlyAvailable(p);
            let alert = old?.alert, discount = old?.discount, ts = old?.ts;
            if(!available || price!==old?.price)alert=discount=ts=undefined;
            if (available && old && (!old.available || (price > 0 && price < old.price))) {
                alert = !old.available ? 'De nuevo disponible' : 'Bajó de precio';
                if(old.available)discount=Number((old.price-price).toFixed(2));
                ts = Date.now();
            }
            next[key] = { price, available, alert, ts, discount };
        }
        const serialized=JSON.stringify(next);
        if(serialized===JSON.stringify(catalogState))return false;
        catalogState = next;
        try {
            localStorage.setItem(storageKey + '_catalog', serialized);
        } catch {}
        return true;
    }
    let catalogState = {};
    const product = (x) => x.quote?byProductId.get(x.quote.product):products.get(clean(x.producto));
    const available = (p) => !!p && isProductCurrentlyAvailable(p);
    function signal(x) {
        const c = catalogState[clean(x.producto)];
        return c?.available &&
            c.ts > Math.max(Date.now() - 7 * 86400000, Date.parse(x.updated_at) || 0) &&
            !postSale(x)
            ? c.alert
            : '';
    }
    function score(x) {
        return (
            (x.estado === 'esperando_pago' ? 50 : postSale(x) ? 0 : x.estado === 'interesado' ? 30 : 10) +
            (signal(x) ? 25 : 0) +
            (x.stage === 'cita' ? 20 : 0) -
            (x.attempts || 0) * 10
        );
    }
    const money = (v) => '$' + Number(v || 0).toFixed(2) + ' USD';
    function context(x) {
        const p = product(x);
        const reason =
            signal(x) ||
            (x.optout
                ? 'No contactar'
                : isClosed(x)
                  ? STATE_LABELS[x.estado]
                  : x.stage === 'cita'
                    ? 'Cita acordada'
                    : postSale(x)
                      ? 'Posventa'
                      : x.stage === 'recompra'
                        ? 'Recompra'
                        : STATE_LABELS[x.estado]);
        return (
            '<p class="op-reason">' +
            escapeHtml(reason) +
            (available(p) && !postSale(x) && !isClosed(x)
                ? ' · ' + money(p.precio) + ' · Comisión estimada ' + money(p.comision)
                : p && !available(p)
                  ? ' · Agotado'
                  : '') +
            '</p>'
        );
    }
    function alternatives(x){
        const p=product(x);
        if(!p||!p.categoria||blocked(x)||x.quote)return '';
        const related=[...products.values()].filter(q=>q!==p&&q.categoria===p.categoria&&available(q)&&
            !window.PTHCheckoutForm?.isWholesale?.(q))
            .sort((a,b)=>Math.abs(a.precio-p.precio)-Math.abs(b.precio-p.precio)).slice(0,3);
        return related.length?'<details class="related" '+(!available(p)?'open':'')+
            '><summary>Otras opciones disponibles</summary>'+related.map(q=>btn('offer',q.nombre+' · '+money(q.precio),'wa','wide light',q.nombre)).join('')+'</details>':'';
    }
    function signature(x,p){
        return JSON.stringify([x.id,x.updated_at,x.telefono,p?.id,p?.precio,p?.disponible,signal(x)]);
    }
    function message(x,alternative){
        const first=String(x.cliente||'').trim().split(/\s+/)[0];
        const name=/\d|^cliente$/i.test(first)?'':', '+first;
        const p=alternative||product(x);
        const title=p?.nombre||x.producto||'el equipo';
        let body='¿Sigues buscando '+title+'? Puedo comprobar el precio y la entrega en tu zona.';
        if(!alternative&&postSale(x))body=x.delivery?'¿Cómo te fue con tu compra? ¿Todo funciona bien?':'¿Ya recibiste tu pedido? ¿Necesitas ayuda con algo?';
        else if(!alternative&&x.stage==='recompra')body='Tenemos novedades para el hogar. ¿Te gustaría recibir algunas opciones?';
        else if(alternative)body='También tenemos '+title+' a '+money(p.precio)+'. ¿Quieres que te envíe los detalles?';
        else if(p&&!available(p))body='El equipo que consultaste está agotado. ¿Quieres que te muestre otras opciones?';
        else if(x.estado==='esperando_pago')body='¿Quieres que revisemos tu pedido de '+title+'? Recuerda que pagas al recibir.';
        else if(p){
            const info=title+' a '+money(p.precio);
            if(signal(x)==='De nuevo disponible')body='Ya tenemos otra vez '+info+'. ¿Te confirmo la mensajería para tu zona?';
            else if(signal(x)==='Bajó de precio')body='Bajó el precio de '+title+'. Ahora cuesta '+money(p.precio)+'. ¿Te interesa?';
            else if(x.stage==='cita')body='Como acordamos, te escribo por '+title+'. ¿Te ayudo con alguna duda?';
            else body='Tenemos '+info+'. ¿Te confirmo el costo de la entrega?';
        }
        const profile={...session.data,nombre:owner};
        const seller=window.PTHAffiliate?.publicName(profile)||owner.split(' ')[0];
        return 'Hola'+name+' 👋 Soy '+seller+' de Para Tu Hogar. '+body;
    }
    function linkFor(p){
        const url=new URL(getPermanentProductUrl(p,true));
        const profile={...session.data,nombre:owner,telefono:getAgentPhone()};
        if(window.PTHAffiliate)return PTHAffiliate.link(url.href,profile);
        url.searchParams.set('ref',session.data.id);
        return url.href;
    }
    function compose(x,p){
        if(blocked(x)||isClosed(x))return;
        const chosen=p||product(x);
        panel(x,'<p>'+esc(chosen?.nombre||x.producto||'Consulta')+'</p><label>Mensaje de WhatsApp<textarea rows="6" data-version="'+esc(signature(x,chosen))+'" data-compose'+(p?'':' data-draft')+'>'+
            esc(p?message(x,p):drafts.get(signature(x,chosen))??message(x))+'</textarea></label>'+
            (available(chosen)&&(p||!postSale(x))?affiliateOption(x,chosen):'')+
            btn('send','Abrir WhatsApp','wa','wide whats',p?.nombre)+
            '<small>Revisa el mensaje y envíalo en WhatsApp. La comisión y tus notas son privadas.</small>');
    }
    function whatsapp(x,node){
        const card=node.closest('[data-id]'), field=card.querySelector('textarea');
        const p=node.dataset.value?products.get(clean(node.dataset.value)):product(x);
        if (blocked(x)||isClosed(x))return alert('Este seguimiento está cerrado.');
        if(field.dataset.version!==signature(x,p)){
            closeForm();render();
            return alert('Cambió la ficha o el producto. Revisa el mensaje antes de abrir WhatsApp.');
        }
        const phone=phoneKey(x.telefono);
        if(!/^[1-9]\d{8,14}$/.test(phone))return alert('Revisa el teléfono y su código de país.');
        if(!field.value.trim()){field.focus();return}
        let text=field.value.trim();
        if(card.querySelector('[data-link]')?.checked){
            if(!available(p))return alert('El equipo ya no está disponible. Revisa las alternativas.');
            text+='\n'+linkFor(p);
        }
        const url='https://wa.me/'+phone+'?text='+encodeURIComponent(text);
        if (window.__shopDemo)window.__shopDemo(text);
        else window.open(url,'_blank','noopener,noreferrer');
        try{sessionStorage.setItem(storageKey+'_return',x.id)}catch{}
        outcome(x);
    }
    const choices = {
        enviado: 'Enviado · esperar respuesta',
        interesado: 'Le interesa',
        pago: 'Pendiente de pago',
        cita: 'Acordar fecha',
        vendido: 'Vincular venta',
        satisfecho: 'Cliente satisfecho',
        silencio: 'No respondió',
        no: 'No le interesa',
        excluir: 'No volver a contactar',
        cancelar: 'No envié el mensaje',
    };
    const button = (action, text, value = '') =>
        '<button type="button" data-action="' +
        action +
        '" data-value="' +
        escapeHtml(value) +
        '">' +
        escapeHtml(text) +
        '</button>';
    function outcome(x){
        if(blocked(x)||isClosed(x))return;
        const option=(k,i)=>btn('outcome',choices[k],i,k==='excluir'?'wide danger':'wide sub',k);
        panel(x,'<h4>¿Qué pasó en WhatsApp?</h4>'+
            option('interesado','check')+option('cita','calendar')+option('silencio','clock')+option('vendido','link')+
            '<details><summary>Otros resultados</summary>'+option('enviado','wa')+option('pago','clock')+
            option('satisfecho','check')+option('no','close')+option('excluir','ban')+'</details>'+
            btn('outcome',choices.cancelar,'','wide light','cancelar'));
    }
    function ordersFor(x) {
        if (!summary.unique_name) return [];
        return existingOrders().filter(
            (o) => phoneKey(o.telefono) === phoneKey(x.telefono) && o.estado !== 'Cancelado',
        );
    }
    function finish(x, key, value) {
        if (key === 'cancelar') {
            sessionStorage.removeItem(storageKey + '_return');
            closeForm();
            return;
        }
        if (blocked(x)) return;
        if (key === 'cita' && !value)
            return panel(
                x,
                '<p>Fecha acordada</p><input type="datetime-local" aria-label="Fecha acordada">' +
                    button('date', 'Guardar cita') +
                    button('back', 'Volver'),
            );
        if (key === 'vendido' && !value) {
            const orders = ordersFor(x).filter((o) => !items.some((y) => y.sale === String(o.id)));
            return panel(
                x,
                '<p>Selecciona el pedido. Solo cuentan entregas posteriores a un contacto registrado.</p>' +
                    orders
                        .map((o) =>
                            button(
                                'sale',
                                o.producto +
                                    ' · ' +
                                    o.estado +
                                    ' · ' +
                                    (o.fecha || o.created_at || '').slice(0, 10),
                                o.id,
                            ),
                        )
                        .join('') +
                    (orders.length ? '' : 'Sin pedidos disponibles.') +
                    button('back', 'Volver'),
            );
        }
        if (key === 'excluir' && !confirm('¿Excluir este teléfono de todos los próximos contactos?')) return;
        const at = nowISO(),
            attempts = key === 'silencio' ? (x.attempts || 0) + 1 : 0;
        const estado =
            {
                vendido: 'vendido',
                no: 'no_interesado',
                excluir: 'cerrado',
                pago: 'esperando_pago',
                satisfecho: 'nuevo',
            }[key] || (attempts >= 2 ? 'cerrado' : 'interesado');
        const patch = {
            estado,
            stage: key === 'satisfecho' ? 'recompra' : key,
            attempts,
            ultimo_contacto: at,
            history: [...logs(x), { at, key }],
            optout: key === 'excluir',
            proximo_contacto: key === 'cita' ? value : after(key === 'satisfecho' ? 30 : attempts ? 3 : 1),
        };
        if (key === 'vendido') patch.sale = value;
        if (patch.optout)
            for (const y of items)
                if (phoneKey(y.telefono) === phoneKey(x.telefono)) {
                    Object.assign(y, { optout: true, estado: 'cerrado', _pending: true, updated_at: at });
                }
        sessionStorage.removeItem(storageKey + '_return');
        closeForm();
        persistUpdate(x.id, patch);
        if (typeof window.renewCustomerProtection === 'function' && !patch.optout)
            window.renewCustomerProtection(x.telefono, owner, 'seguimiento_confirmado');
        if(root?.open)$('.rows').scrollTop=0;
    }
    function more(x){
        const p=product(x);
        panel(x,context(x)+
            (available(p)&&!isClosed(x)&&!blocked(x)?btn('offer','Preparar oferta','wa','wide whats',p.nombre)+
             btn('cart','Crear pedido','cart','wide light')+btn('studio','Abrir Magic Studio','pen','wide ghost'):'')+
            (!isClosed(x)?alternatives(x):'')+
            '<h4>Historial de contactos</h4>'+
            (logs(x).slice().reverse().map(l=>'<p class="log">'+esc(new Date(l.at).toLocaleDateString('es')+' · '+(choices[l.key]||l.key))+'</p>').join('')||'<small>Sin contactos registrados.</small>')+
            '<h4>Pedidos cargados</h4>'+
            (ordersFor(x).map(o=>'<p>'+esc(o.producto+' · '+o.estado)+'</p>').join('')||'<small>Sin pedidos para este teléfono.</small>'));
    }
    function actions(x){
        const p=product(x);
        panel(x,(x.quote?
          btn('quote','Revisar y compartir','note','wide light')+btn('schedule','Cambiar fecha','calendar','wide sub')+btn('quote-done','Marcar como atendida','check','wide sub'):
          (available(p)?btn('cart','Crear pedido','cart','wide light')+btn('story','Compartir tarjeta de Magic Studio','pen','wide sub')+
            btn('studio','Abrir editor en Magic Studio','grid','wide sub'):'')+
          btn('outcome','Vincular venta existente','link','wide sub','vendido')+btn('result','Registrar respuesta','check','wide sub')+
          btn('edit','Editar seguimiento','pen','wide sub')+btn('more','Historial y ofertas','history','wide sub')+
          btn('outcome','No volver a contactar','ban','wide danger','excluir')));
    }
    function schedule(x){
        panel(x,'<h4>Agendar seguimiento</h4>'+btn('snooze',x.quote?'Mañana':'Mañana a las 10:00','calendar','wide light','1')+
            btn('snooze','En tres días','clock','wide sub','3')+
            '<label>Otra fecha'+(x.quote?'':' y hora')+'<input type="'+(x.quote?'date':'datetime-local')+'" required></label>'+
            btn('reschedule','Guardar cita','check','wide main'));
    }
    async function changeQuote(x,date,node){
        if(!accountOK()||!x.quote||node.disabled)return;
        node.disabled=true;
        const actor=session.data.id,epoch=generation;
        try{
            const {api}=await import('./sales-api.mjs');
            if(!accountOK()||epoch!==generation)return;
            await api('follow',{id:x.quote.id,due:date},actor);
            if(!accountOK()||epoch!==generation)return;
            if(date)quotes=quotes.map(q=>q.id===x.quote.id?{...q,due:date}:q);
            else quotes=quotes.filter(q=>q.id!==x.quote.id);
            saveLocal();if(node.isConnected)closeForm();
            render();sync(true);
        }catch{if(accountOK())alert('No se pudo actualizar la cotización. Revisa la conexión y vuelve a intentarlo.')}
        finally{node.disabled=false}
    }
    function makeOrder(x,p){
        if(!accountOK()||!available(p)||blocked(x)||isClosed(x))return;
        if(cart.length||window.PTHPendingCheckoutUI?.cartLocked?.()||
            ['ci','nombre','tel','dir','houseNumber','notas'].some(k=>byId('check-'+k)?.value?.trim()))
            return alert('Termina o vacía el pedido anterior antes de preparar otro.');
        close();
        selectedProduct=p;
        addItemToCart();
        if(!cart.some(row=>row.nombre===p.nombre))return;
        for(const [field,value] of [['nombre',x.cliente],['tel',x.telefono]]){
            const control=byId('check-'+field);
            control.value=value||'';
            control.dispatchEvent(new Event('input',{bubbles:true}));
        }
        verificarDuenioAlEscribir(x.telefono);
    }
    function showResults() {
        panel(
            { cliente: 'Últimos 30 días' },
            '<p>Resultados sincronizados</p>' +
                (summary.contacts != null
                    ? '<strong>' +
                      summary.contacts +
                      ' clientes atendidos · ' +
                      summary.responses +
                      ' respuestas · ' +
                      summary.sales +
                      ' entregas vinculadas</strong><p>' +
                      money(summary.commission) +
                      ' en comisiones de pedidos vinculados</p><p>Reto de recompra · ' +
                      summary.repeat +
                      ' de 5 entregas con compra previa</p><progress max="5" value="' +
                      summary.repeat +
                      '"></progress><p>' +
                      summary.points +
                      ' puntos de reto sin valor de canje</p><p>20 por la primera entrega vinculada del período y 10 por cada recompra. Solo se cuentan pedidos creados hasta 14 días después de un contacto registrado.</p>'
                    : 'Actualiza para consultar tus resultados.') +
                button('close-form', 'Volver'),
        );
    }
    function notifyDue() {
        if (
            !('Notification' in window) ||
            Notification.permission !== 'granted' ||
            !localStorage.getItem(storageKey + '_alerts')
        )
            return;
        const due = getStats().now;
        const today = new Date().toDateString();
        if (!due || localStorage.getItem(storageKey + '_sent') === today) return;
        try {
            new Notification('ParaTuHogar', { body: 'Tienes ' + due + ' oportunidades para atender.' });
            localStorage.setItem(storageKey + '_sent', today);
        } catch {}
    }
    async function alerts() {
        const epoch=generation;
        const key = storageKey + '_alerts';
        if (localStorage.getItem(key)) {
            localStorage.removeItem(key);
            return alert('Avisos desactivados.');
        }
        if (!('Notification' in window) || (await Notification.requestPermission()) !== 'granted')
            return alert('Este navegador no permite avisos.');
        if(!accountOK()||epoch!==generation)return;
        localStorage.setItem(key, '1');
        alert('Recibirás un resumen diario mientras la web esté abierta en este dispositivo.');
        notifyDue();
    }
    async function scheduleProtectedCustomer({ cliente, telefono, producto, pedido_id }) {
        if (!accountOK() || !phoneKey(telefono) || !storageKey) return;
        const epoch=generation;
        await sync();
        if(epoch!==generation||!accountOK())return;
        if (
            syncError ||
            items.some((x) => phoneKey(x.telefono) === phoneKey(telefono) && (!isClosed(x) || x.optout))
        )
            return;
        const at = nowISO();
        return persistNew({
            id: createId(),
            cliente,
            telefono,
            producto,
            pedido_id,
            gestor: owner,
            estado: 'nuevo',
            stage: 'posventa',
            proximo_contacto: after(7),
            nota_corta: 'Posventa: confirmar entrega antes de escribir.',
            created_at: at,
            updated_at: at,
        });
    }
    async function importProtectedCustomers(customers = []) {
        if (!accountOK() || !customers.length || !storageKey) return;
        const epoch=generation;
        await sync();
        if(epoch!==generation||!accountOK())return;
        if (syncError || !lastSync || !summary.unique_name) return;
        const known = new Set(items.map((x) => phoneKey(x.telefono)));
        let imported = 0;
        for (const c of customers) {
            const key = phoneKey(c.telefono);
            if (!key || known.has(key)) continue;
            known.add(key);
            const at = nowISO();
            items.push({
                id: createId(),
                cliente: c.cliente || 'Cliente',
                telefono: c.telefono,
                producto: c.producto,
                pedido_id: c.pedido_id,
                gestor: owner,
                estado: 'nuevo',
                stage: 'posventa',
                nota_corta: 'Posventa: comprobar satisfacción.',
                proximo_contacto: after(1 + Math.floor(imported++ / 5)),
                created_at: at,
                updated_at: at,
                _pending: true,
            });
        }
        if (imported) {
            saveLocal();
            render();
            await sync(true);
        }
        return { imported };
    }

    function openCustomer(phone) {
        if(!accountOK())return;
        open();
        const normalizedPhone = phoneKey(phone);
        const item = items.find((row) => phoneKey(row.telefono) === normalizedPhone);

        if (item && (blocked(item)||item.sale)) return more(item);
        if (item) openForm(item);
        else {
            openForm();
            const form = root?.querySelector('.pth-followup-form');
            if (form?.elements?.telefono) form.elements.telefono.value = phone;
        }
    }

    function exportBackup() {
        const blob = new Blob(
            [JSON.stringify({ owner, exportedAt: new Date().toISOString(), items }, null, 2)],
            {
                type: 'application/json',
            },
        );
        const link = document.createElement('a');
        link.href = URL.createObjectURL(blob);
        link.download = `seguimientos_${normalize(owner)}.json`;
        link.click();
        URL.revokeObjectURL(link.href);
    }

    function resetView(filter='hoy',name=''){
        query='';facet=['atrasados','interesados'].includes(filter)?filter:'';
        activeFilter=['proximos','cerrados'].includes(filter)?filter:'hoy';
        searchProduct=name;guided=false;offset=0;selection='';limit=pageSize;
        if(root){$('.search input').value='';$('.rows').scrollTop=0;$('.agenda-main').scrollTop=0}
    }
    function options(){
        const active=localStorage.getItem(storageKey+'_alerts');
        panel({cliente:'Opciones de la agenda'},
            btn('guide',guided?'Ver lista':'Atender uno a uno','arrow','wide light')+
            btn('results','Resultados','stats','wide sub')+
            btn('sync','Actualizar','history','wide sub')+
            btn('alerts',active?'Desactivar avisos':'Activar resumen diario','bell','wide sub')+
            btn('export','Descargar copia privada','note','wide sub')+
            btn('help','Cómo funciona','help','wide sub')+
            (syncError.includes('otro dispositivo')?btn('recover','Guardar copia y recargar','','wide danger'):''));
    }
    function handleClick(event){
        if(!accountOK()){teardown();return}
        const node=event.target.closest('button');
        if(!node)return;
        if(node.dataset.filter){resetView(node.dataset.filter);render();return}
        const a=node.dataset.action, v=node.dataset.value;
        if(!a)return;
        if(a==='close')return close();
        if(a==='close-form')return closeForm();
        if(a==='theme'){byId('pth-theme')?.click();themeIcon();return}
        if(a==='settings')return options();
        if(a==='results')return showResults();
        if(a==='help')return panel({cliente:'Cómo funciona'},help+btn('close-form','Volver a mi agenda','','wide main'));
        if(a==='alerts'){closeForm();return alerts()}
        if(a==='sync'){closeForm();setSyncLabel('Actualizando…');refreshCatalog();render();return sync(true)}
        if(a==='export')return exportBackup();
        if(a==='recover'&&confirm('Se descargará una copia de los cambios pendientes y se recuperará la versión del servidor. ¿Continuar?')){
            exportBackup();items=items.filter(x=>!x._pending);cursor='';indexPhones();saveLocal();closeForm();render();return sync(true);
        }
        if(a==='filter')return panel({cliente:'Filtrar agenda'},Object.entries({'':'Todos',...opts}).map(([k,t])=>btn('apply',t,facet===k?'check':'','wide '+(facet===k?'light':'sub'),k)).join(''));
        if(a==='apply'||a==='clear'){
            closeForm();
            if(a==='clear')resetView();
            else{facet=v;guided=false;activeFilter='hoy';limit=pageSize;selection=''}
            render();return;
        }
        if(a==='guide'){
            const start=!guided;
            closeForm();resetView();guided=start;render();return;
        }
        if(a==='skip'){offset=(offset+1)%(filteredItems().length||1);render();return}
        if(a==='load'){limit+=pageSize;render();return}
        if(a==='new'){
            openForm();
            if(searchProduct)root.querySelector('[name=producto]').value=searchProduct;
            return;
        }
        if(a==='whatsapp-form'){
            const form=node.form;
            if(form.reportValidity()){
                form.dataset.compose='1';
                submitForm(form);
                delete form.dataset.compose;
            }
            return;
        }
        const key=node.closest('[data-id]')?.dataset.id;
        const x=opportunities().find(row=>row.id===key);
        if(!x)return;
        const p=product(x);
        if(a==='select'){
            selection=x.id;
            if(mobile.matches){panel(x,detail(x),'Detalle');window.PTHMiniPhotos?.watch($('.sheet'))}
            else render();
            return;
        }
        if(a==='more')return more(x);
        if(a==='edit'&&!x.sale&&!blocked(x))return openForm(x);
        if(blocked(x)||isClosed(x))return;
        if(a==='actions')return actions(x);
        if(a==='schedule')return schedule(x);
        if(a==='quote'&&x.quote){close();openSalesHub('offers',x.quote.id);return}
        if(a==='quote-done')return changeQuote(x,null,node);
        if(a==='snooze'||a==='reschedule'){
            const raw=a==='reschedule'?$('.sheet input').value:'';
            const d=new Date(a==='snooze'?after(+v):raw);
            if(!Number.isFinite(+d))return alert('Elige una fecha válida.');
            if(x.quote){
                const date=raw||new Date(Date.parse(quoteDay.format(new Date()))+Number(v)*86400000).toISOString().slice(0,10);
                if(date<=quoteDay.format(new Date()))return alert('Elige un día posterior a hoy.');
                return changeQuote(x,date,node);
            }
            if(d<=Date.now())return alert('Elige una fecha futura.');
            closeForm();
            persistUpdate(x.id,{stage:postSale(x)?'posventa':'cita',proximo_contacto:d.toISOString()});
            return;
        }
        if(x.quote)return;
        if(a==='whatsapp')return compose(x);
        if(a==='send')return whatsapp(x,node);
        if(a==='result'||a==='back')return outcome(x);
        if(a==='outcome')return finish(x,v);
        if(a==='sale'){
            if(!ordersFor(x).some(o=>String(o.id)===v)||items.some(o=>o.sale===v))return alert('Ese pedido no está disponible para vincular.');
            return finish(x,'vendido',v);
        }
        if(a==='date'){
            const d=new Date($('.sheet input').value);
            if(!(d>Date.now()))return alert('Elige una fecha futura.');
            return finish(x,'cita',d.toISOString());
        }
        if(a==='offer'&&available(products.get(clean(v))))return compose(x,products.get(clean(v)));
        if(a==='story'&&available(p)){closeForm();return openStoryComposer(p.nombre,true)}
        if(a==='studio'&&available(p)){
            const url=new URL('/studio.html',location.origin);url.searchParams.set('equipo',p.id);
            window.open(url.href,'_blank','noopener,noreferrer');return;
        }
        if(a==='cart')return makeOrder(x,p);
    }
    function themeIcon(){
        if(!root)return;
        const button=$('[data-action=theme]');
        button.hidden=!byId('pth-theme');
        button.innerHTML=icon(document.documentElement.classList.contains('dark')?'sun':'moon');
    }
    function buildUI(){
        root=document.createElement('dialog');
        root.className='pth-agenda';
        root.setAttribute('aria-label','Mis oportunidades');
        root.innerHTML=layout;
        document.body.append(root);
        root.addEventListener('click',handleClick);
        root.addEventListener('cancel',e=>{if(e.target===root){e.preventDefault();close()}});
        $('.sheet').addEventListener('click',e=>{if(e.target===$('.sheet'))closeForm()});
        $('.sheet').addEventListener('close',()=>{if(root&&!$('.sheet').open)$('.dialog').replaceChildren()});
        $('.search input').addEventListener('input',e=>{
            query=e.target.value.trim();guided=false;limit=pageSize;selection='';
            $('.rows').scrollTop=0;
            render();
        });
        root.addEventListener('input',e=>{
            if(!e.target.matches('[data-draft]'))return;
            const id=e.target.closest('[data-id]').dataset.id,x=items.find(t=>t.id===id);
            if(x)drafts.set(e.target.dataset.version,e.target.value);
        });
        root.addEventListener('change', (event) => {
            if(event.target.matches('[data-link]')){
                const key=event.target.dataset.link;
                if(event.target.checked)omittedLinks.delete(key);
                else omittedLinks.add(key);
            }
            if (event.target.name === 'source_order') fillFromOrder(event.target);
            if (event.target.name === 'reason') {
                const form = event.target.form;
                const reason = event.target.value;
                if (reason !== 'manual') {
                    form.elements.estado.value = reason === 'pago' ? 'esperando_pago' : 'interesado';
                    const when = new Date(Date.now() + (reason === 'consulta' ? 3 : 24) * 3600000);
                    form.elements.proximo_contacto.value = new Date(+when - when.getTimezoneOffset() * 60000)
                        .toISOString()
                        .slice(0, 16);
                }
            }
            if (
                ['estado', 'proximo_contacto'].includes(event.target.name) &&
                event.target.form.elements.reason
            )
                event.target.form.elements.reason.value = 'manual';
        });
        root.addEventListener('submit', (event) => {
            event.preventDefault();
            if(accountOK())submitForm(event.target);
        });
    }

    function buildLauncher() {
        const reference = document.getElementById('btn-magic-studio');
        if (!reference || document.getElementById('btn-client-followup')) return;
        const button = document.createElement('button');
        button.id = 'btn-client-followup';
        button.className =
            'pth-followup-launcher h-10 px-4 rounded-xl bg-gradient-to-r from-indigo-600 to-violet-600 text-white border border-indigo-400 flex items-center justify-center gap-2 shadow-lg whitespace-nowrap';
        button.title = 'Mis oportunidades';
        button.innerHTML = `<span class="material-symbols-outlined text-xl">notification_important</span><span class="text-xs font-black">Mis oportunidades</span><span id="pth-followup-launcher-badge" class="pth-followup-badge">0</span>`;
        button.addEventListener('click', open);
        reference.insertAdjacentElement('afterend', button);
    }

    let savedScroll='', controller, generation;
    function open(filter='hoy',name=''){
        if(!storageKey)init();
        if(!accountOK()||!storageKey)return alert('Entra en la vista de comercial para abrir tu agenda.');
        if(!root)buildUI();
        resetView(filter,name);refreshCatalog();themeIcon();
        if(!root.open){
            savedScroll=document.body.style.overflow;
            document.body.style.overflow='hidden';
            root.showModal();
            rpc({p_open:true}).catch(()=>{});
        }
        render();
        const pending=items.find(x=>x.id===sessionStorage.getItem(storageKey+'_return'));
        if(pending)outcome(pending);
        sync(false);
    }
    function close(){
        if(!root?.open)return;
        closeForm();window.PTHMiniPhotos?.stop(root);
        root.close();document.body.style.overflow=savedScroll;
        $('.rows').replaceChildren();$('.right').replaceChildren();
        drafts.clear();omittedLinks.clear();
    }
    function teardown(){
        alive=false;syncing=null;dirty=false;
        clearInterval(timer);controller?.abort();close();root?.remove();root=null;
        items=[];quotes=[];summary={};excluded.clear();products.clear();byProductId.clear();catalogState={};drafts.clear();omittedLinks.clear();
        lastStats='';lastSync=0;storageKey='';syncError='';generation=null;
        byId('op-product')?.remove();
        updateLauncherBadge(0);
    }
    function init(){
        if(storageKey&&accountOK())return;
        const profile=readJSON('pth_session',null);
        if(!profile?.name||!profile.data?.id||(profile.isAdmin&&window.isAdmin!==false))return;
        session=profile;alive=true;
        if(!accountOK())return;
        owner=String(session.name);
        storageKey='pth_followups_v2_'+session.data.id;
        generation=Symbol();controller=new AbortController();
        const options={signal:controller.signal};
        loadLocal();refreshCatalog();buildLauncher();render();
        window.addEventListener('online',()=>sync(true),options);
        window.addEventListener('offline',render,options);
        window.addEventListener('pth:catalogue-ready',()=>{refreshCatalog();render()},options);
        window.addEventListener('pth:quotes-updated',()=>{lastSync=0;sync(true)},options);
        mobile.addEventListener('change',()=>{if(root?.open)render()},options);
        function tick(){
            if(!accountOK()||document.hidden)return;
            const changed=refreshCatalog();
            if(changed||Date.now()>=nextTick)render();
            else if(root?.open&&lastSync&&!syncError&&!items.some(x=>x._pending))setSyncLabel('Sincronizado '+relativeTime(lastSync));
            if(localStorage.getItem(storageKey+'_alerts'))notifyDue();
            sync(false);
        }
        timer=setInterval(tick,60000);
        document.addEventListener('visibilitychange',tick,options);
        const detail=byId('detail-name');
        if(detail&&!byId('op-product')){
            const button=document.createElement('button');
            button.id='op-product';
            button.className='mb-3 rounded-xl bg-blue-50 px-4 py-3 text-xs font-bold text-blue-800';
            button.textContent='Buscar clientes interesados';
            button.onclick=()=>open('interesados',selectedProduct.nombre);
            detail.before(button);
        }
        sync(false);
    }

    window.addEventListener('pth:session-changed',()=>{
        if(!accountOK())teardown();
        if(!storageKey)queueMicrotask(init);
    });
    window.addEventListener('storage',e=>{
        if(!e.key||['pth_secure_token','pth_session'].includes(e.key)){
            if(!e.key||!accountOK()||readJSON('pth_session',{})?.data?.id!==session?.data?.id)teardown();
        }else if(e.key===storageKey && e.newValue && !syncing && !items.some(x=>x._pending)){
            const saved=readJSON(storageKey,{});
            if(saved.cursor!==cursor&&!saved.items?.some(x=>x._pending))sync(true);
        }
    });

    window.PTHFollowups = {
        excluded: telefono => blocked({telefono}),
        catalogChanges: () => [...products].filter(([key])=>catalogState[key]?.available && catalogState[key].alert && catalogState[key].ts>Date.now()-7*86400000).map(([,p])=>String(p.id)),
        getStats: () => ({ ...getStats() }),
        open,
        forProduct: (name) => open('interesados', name),
        sync: () => sync(true),
        scheduleProtectedCustomer,
        importProtectedCustomers,
        openCustomer,
    };

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', init, { once: true });
    } else {
        init();
    }
})();
