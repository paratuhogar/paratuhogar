// Private, on-demand view. The caller supplies the active seller's own history and catalog.
(function () {
    'use strict';

    const dayMs = 86400000;
    const havana = new Intl.DateTimeFormat('en-CA', {
        timeZone: 'America/Havana', year: 'numeric', month: '2-digit', day: '2-digit'
    });
    const dateLabel = new Intl.DateTimeFormat('es', {timeZone:'UTC', day:'numeric', month:'short'});
    const dateFull = new Intl.DateTimeFormat('es', {timeZone:'UTC', day:'numeric', month:'short', year:'numeric'});
    const dayText = (day, full = false) => day == null ? 'Sin fecha' : (full ? dateFull : dateLabel).format(day * dayMs);
    // Use calendar ordinals, including on 23- and 25-hour days. Preserve date-only records.
    function dayOf(value) {
        if (!value) return null;
        const raw = String(value).trim();
        const date = new Date(value);
        if (!Number.isFinite(date.getTime())) return null;
        if (/^\d{4}-\d\d-\d\d$/.test(raw)) return date.toISOString().startsWith(raw) ? date.getTime()/dayMs : null;
        const parts = Object.fromEntries(havana.formatToParts(date).map(p => [p.type, p.value]));
        return Date.UTC(+parts.year, parts.month-1, +parts.day)/dayMs;
    }
    const nameKey = value => String(value || '').trim().normalize('NFC').replace(/\s+/g,' ').toLowerCase();
    const phoneKey = value => {
        const digits = String(value || '').replace(/\D/g,'').replace(/^00/,'');
        if (!/^[1-9]\d{7,14}$/.test(digits)) return '';
        return digits.length === 8 ? '53'+digits : digits;
    };
    const cents = value => Number.isFinite(+value) && +value > 0 ? Math.round(+value*100) : 0;
    // Checkout saves "2x A [USD] + 1x B [USD]". A plus sign inside a model is not a separator.
    function linesOf(value) {
        const lines = new Map();
        const raw = String(value || '').trim();
        const parts = raw.includes('[USD]') ? raw.split(/(?<=\[USD\])\s*\+\s*/i) : raw.split(/\s+\+\s+(?=\d+\s*[x×]\s)/i);
        for (const part of parts) {
            const match = part.match(/^\s*(\d+)\s*[x×]\s+/i);
            const qty = match ? Number(match[1]) : 1;
            const name = part.slice(match?.[0].length || 0).replace(/\s*\[(USD|CUP|MLC)\]\s*$/i,'').trim();
            if (!name || qty < 1 || qty > 10000) return [];
            const key = nameKey(name);
            const line = lines.get(key) || {key, name, qty:0};
            line.qty += qty;
            lines.set(key, line);
        }
        return [...lines.values()];
    }
    function indexOrders(rows, commission = row => row.comision_total, linked) {
        return rows.map(row => {
            const raw = row.fecha || row.created_at;
            const state = nameKey(row.estado);
            const origin = nameKey(row.origen);
            const source = linked?.has(row.id) || origin.includes('enlace') ? 'Mi enlace'
                : origin.includes('manual') ? 'Manual' : origin.includes('web') || origin === 'directo' ? 'Web' : 'Sin identificar';
            return {
                row, day:dayOf(raw), time:Date.parse(raw) || 0, source, phone:phoneKey(row.telefono),
                delivered:state === 'entregado', excluded:state === 'cancelado' || state === 'rechazado',
                total:cents(row.total), commission:cents(commission(row)), lines:linesOf(row.producto)
            };
        }).sort((a,b) => (b.day ?? -Infinity)-(a.day ?? -Infinity) || b.time-a.time);
    }

    const totals = () => ({orders:0, delivered:0, units:0, value:0, commission:0, lost:0});
    function add(sum, item, qty, attributable = true) {
        if (item.excluded) { sum.lost++; return; }
        sum.orders++;
        if (!item.delivered) return;
        sum.delivered++;
        sum.units += qty;
        if (attributable) {
            sum.value += item.total;
            sum.commission += item.commission;
        }
    }
    function summarize(index, days, today, catalog, {paid, reserved, available} = {}) {
        const start = days ? today-days+1 : null;
        const now = totals(), prev = totals();
        const products = new Map(), buyers = new Map(), origins = new Map(), orders = [];
        const stock = new Map();
        for (const product of catalog) {
            const key = nameKey(product.nombre);
            stock.set(key, stock.has(key) ? null : product);
        }
        let undated=0, mixed=0, mixedAmount=0, unknown=0, unknownAmount=0, settled=0, held=0, potential=0;
        for (const item of index) {
            if (item.day == null) undated++;
            if (item.day > today || (days && (item.day == null || item.day < start-days))) continue;
            const prior = days && item.day < start;
            const units = item.lines.reduce((n,line) => n+line.qty, 0);
            add(prior ? prev : now, item, units);
            for (const {key, name, qty} of item.lines) {
                let product = products.get(key);
                if (!product) {
                    const entry = stock.get(key);
                    product = {key, name, entry, available:!!entry && available(entry), now:totals(), prev:totals(), mixed:0, requested:0};
                    products.set(key, product);
                }
                add(prior ? product.prev : product.now, item, qty, item.lines.length === 1);
                if (!prior && !item.excluded) {
                    product.requested += qty;
                    if (item.delivered && item.lines.length > 1) product.mixed++;
                }
            }
            if (prior || item.excluded) continue;
            orders.push(item);
            const origin = origins.get(item.source) || totals();
            add(origin, item, units);
            origins.set(item.source, origin);
            if (!item.delivered) { potential += item.commission; continue; }
            if (item.lines.length > 1) { mixed++; mixedAmount += item.commission; }
            if (!item.lines.length) { unknown++; unknownAmount += item.commission; }
            if (paid?.(item.row)) settled += item.commission;
            else if (reserved?.has(String(item.row.id))) held += item.commission;
            if (item.phone) {
                const buyer = buyers.get(item.phone) || {name:item.row.cliente, phone:item.phone, purchases:new Set(), value:0};
                // Different provider receipts can belong to the same checkout.
                buyer.purchases.add(item.row.submission_token || item.row.id || item);
                buyer.value += item.total;
                buyers.set(item.phone,buyer);
            }
        }
        const repeats = [...buyers.values()].filter(b => b.purchases.size > 1).sort((a,b) => b.purchases.size-a.purchases.size);
        const list = [...products.values()].filter(p => p.now.orders || p.now.lost);
        return {today, days, start, now, prev, orders, origins, list, buyers:buyers.size, repeats,
            undated, mixed, mixedAmount, unknown, unknownAmount, settled, held, potential};
    }

    function recommend(list) {
        // Prefer repeated deliveries to one large purchase. Do not promote high dropout or missing stock.
        return list.filter(p => p.available && p.now.delivered > p.now.lost)
            .sort((a,b) => b.now.delivered-a.now.delivered || a.now.lost-b.now.lost ||
                b.now.units-a.now.units || b.now.commission-a.now.commission)[0];
    }
    function timeline(report) {
        const {orders, start, today, days} = report;
        const first = start ?? orders.findLast(o => o.day != null)?.day ?? today;
        const width = Math.ceil((today-first+1)/(days === 7 ? 7 : 6));
        const bins = [];
        for (let day=first; day<=today; day+=width) bins.push({...totals(),from:day,to:Math.min(today,day+width-1)});
        for (const item of orders) if (item.day != null) add(bins[Math.floor((item.day-first)/width)],item,0);
        return bins;
    }
    // The optional dashboard insights follow the same business dates and product grouping.
    function advanced(rows, level) {
        const top = new Map();
        const hours = Array(24).fill(0);
        const today = dayOf(new Date());
        const clock = new Intl.DateTimeFormat('en-GB', {timeZone:'America/Havana',hour:'2-digit',hourCycle:'h23'});
        for (const row of rows) {
            const raw = row.fecha || row.created_at;
            if (!raw || ['Cancelado','Rechazado'].includes(row.estado)) continue;
            const day = dayOf(raw);
            if (day == null || day > today) continue;
            if (level >= 4 && String(raw).includes(':')) hours[Number(clock.format(new Date(raw)))]++;
            if (row.estado !== 'Entregado' || day < today-6) continue;
            for (const {key,name} of linesOf(row.producto)) {
                const product = top.get(key) || {name,count:0};
                product.count++;
                top.set(key,product);
            }
        }
        const high = Math.max(...hours);
        const peak = high ? String(hours.indexOf(high)).padStart(2,'0')+':00' : 'Sin datos';
        return {peak,top:[...top.values()].sort((a,b)=>b.count-a.count).slice(0,3)};
    }

    if (typeof module !== 'undefined' && module.exports) {
        module.exports = {advanced, dayOf, linesOf, indexOrders, summarize, recommend, timeline};
        return;
    }

    const root = document.getElementById('gestor-results');
    const get = id => document.getElementById('gr-'+id);
    const html = value => String(value ?? '').replace(/[&<>"']/g,c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
    const moneyFormat = new Intl.NumberFormat('en-US',{style:'currency',currency:'USD'});
    const money = value => moneyFormat.format(value/100);
    const units = n => n === 1 ? '1 unidad' : n+' unidades';
    const deliveries = n => n === 1 ? '1 entrega' : n+' entregas';
    const group = (attr, selected, options) => options.map(([value, label]) =>
        `<button type="button" data-${attr}="${value}" aria-pressed="${value === selected}">${label}</button>`).join('');
    const info = (label, value) => `<div class="gr-fact"><span>${label}</span><strong>${value}</strong></div>`;
    const delta = n => n > 0 ? '+'+n : String(n);
    const stockText = p => !p.entry ? 'Sin ficha única' : p.available ? 'Disponible' : 'Agotado';
    const priceText = p => p.entry?.comision != null && Number.isFinite(+p.entry.comision) ? money(cents(p.entry.comision)) : 'Por confirmar';
    const currentFee = p => p.available ? `Comisión actual de ${priceText(p)} por unidad` : stockText(p);
    const catalogButton = p => `<button type="button" class="gr-go" data-view="${report.list.indexOf(p)}">Ver ficha <span aria-hidden="true">↗</span></button>`;
    const fromTeam = item => !!String(item.row.subgestor_nombre || '').trim() || !!item.row.subgestor_id;
    let context, index, report, state, viewOrders, rewardData;
    function pointsInfo(own) {
        if (!rewardData?.orders) return '';
        const earned = {own:0,team:0,pending:0,creative:0,visits:0,challenge:0,other:0};
        const values = new Map();
        for (const {row} of report.orders) {
            const record = rewardData.orders[row.id];
            if (!record || record.state === 'cancelled' || own && record.team) continue;
            if (record.state !== 'earned') { earned.pending += record.points; continue; }
            earned[record.team?'team':'own'] += record.points;
            for (const [name,n] of record.lines || []) values.set(nameKey(name),(values.get(nameKey(name))||0)+n);
        }
        for (const [day,source,amount] of rewardData.other || []) {
            if (report.days && (dayOf(day)<report.start || dayOf(day)>report.today)) continue;
            earned[({conversion:'creative',creative:'creative',visits:'visits',challenge:'challenge'})[source] || 'other'] += amount;
        }
        for (const p of report.list) p.now.points = values.get(p.key)||0;
        const badge = window.PTHRewards?.badge, missing = (badge?.goal||0)-(badge?.available||0);
        const picks = report.list.filter(p=>p.available && p.now.delivered>p.now.lost && window.PTHRewards.value(p.entry)>0)
            .sort((a,b)=>b.now.points-a.now.points || b.now.delivered-a.now.delivered);
        const pick = picks[0], per = pick && window.PTHRewards.value(pick.entry);
        const goal = missing>0 && pick ? `<p>Faltan ${missing} pts para tu meta. Con ${units(Math.ceil(missing/per))} de ${html(pick.name)} a ${per} pts por unidad podrías alcanzarla si se validan. ${catalogButton(pick)}</p>` : '';
        return `<section id="gr-points" class="gr-card"><h3>Puntos del período</h3><div class="rw-grid">
            ${info('Ventas propias',earned.own)}${own||context.child?'':info('Equipo',earned.team)}${info('Por validar',earned.pending)}
            ${info('Contenido y ventas',earned.creative)}${info('Visitas',earned.visits)}${info('Retos',earned.challenge)}${info('Otros',earned.other)}
            </div><p>Ventas por fecha de pedido. Bonos por fecha de movimiento. Consulta el saldo disponible en Mis puntos.</p>${goal}</section>`;
    }
    const defaults = () => ({days:30, mine:false, sort:'delivered', filter:'', available:false, page:0, orderPage:0, metric:'value', focus:null});
    function clear() {
        context = index = report = viewOrders = rewardData = null;
        state = defaults();
        root.replaceChildren();
    }
    state = defaults();
    function heading() {
        const {start,today,days} = report;
        return `<div class="gr-heading"><div><h2>Mis resultados</h2>
            <p>${days ? dayText(start,true)+' – '+dayText(today,true) : 'Todo el historial'} · Cuba · USD</p></div>
            <div class="gr-group" id="gr-dates" role="group" aria-label="Período de los pedidos">
            ${group('days',days,[[7,'7 días'],[30,'30 días'],[90,'90 días'],[0,'Todo']])}</div></div>`;
    }

    function candidate(p, title) {
        const lost = p.now.lost;
        const sales = p.entry.precio > 0 ? 'Precio '+money(cents(p.entry.precio))+' · ' : '';
        const evidence = p.now.delivered === 1 ? 'Una sola entrega. Prueba con una oferta pequeña.'
            : report.days ? `Antes registraste ${deliveries(p.prev.delivered)}.` : '';
        const warning = lost ? ` ${lost} ${lost === 1 ? 'pedido cancelado o rechazado' : 'pedidos cancelados o rechazados'}.` : '';
        return `<div class="gr-lead">
            <div><div class="gr-label">${title}</div><h3>${html(p.name)}</h3>
            <strong>${sales}${currentFee(p)}</strong>
            <p>${deliveries(p.now.delivered)} · ${units(p.now.units)}. ${evidence}${warning}</p></div>
            ${catalogButton(p)}</div>`;
    }
    function highlight() {
        const {now,list} = report;
        const top = recommend(list);
        if (top) {
            const better = list.filter(p => p.available && p.now.delivered > p.now.lost &&
                cents(p.entry.comision) > cents(top.entry.comision))
                .sort((a,b) => cents(b.entry.comision)-cents(a.entry.comision) || b.now.delivered-a.now.delivered)[0];
            return `<section id="gr-pick" aria-label="Qué vender">
                ${candidate(top,top.now.delivered === 1 ? 'Qué vender · Prueba inicial' : 'Qué vender · Por entregas')}
                ${better ? candidate(better,'Mayor comisión por unidad') : ''}</section>`;
        }
        const title = !now.orders ? 'Aún no hay pedidos válidos' : !now.delivered ? 'Espera a las primeras entregas' : 'Revisa otras opciones';
        const next = !now.orders ? 'Prueba con un período más amplio o explora el catálogo.'
            : !now.delivered ? 'Los pedidos activos muestran interés. Confirma las entregas antes de repetir una oferta.'
            : 'Ningún producto disponible tiene más entregas que cancelaciones y rechazos juntos. Comprueba el catálogo antes de ofrecerlo.';
        return `<section class="gr-lead" id="gr-pick">
            <div><div class="gr-label">Qué vender</div><h3>${title}</h3><p>${next}</p></div>
            <button class="gr-go" type="button" data-action="catalog">Ver catálogo ↗</button></section>`;
    }
    const pageSize = 6;
    function pages(length, page, field) {
        if (length <= pageSize) return '';
        return `<div class="gr-pages">
            <button type="button" data-${field}="${page-1}" ${page===0?'disabled':''}>Anterior</button>
            <span>${page+1} de ${Math.ceil(length/pageSize)}</span>
            <button type="button" data-${field}="${page+1}" ${(page+1)*pageSize>=length?'disabled':''}>Siguiente</button></div>`;
    }
    function productTable() {
        const {days,list} = report;
        const {sort,page,available,filter} = state;
        const search = s => nameKey(s).normalize('NFD').replace(/\p{M}/gu,'');
        const query = search(filter);
        const rows = list.filter(p => (!available || p.available) && (!query || search(p.name).includes(query)))
            .sort((a,b) => b.now[sort]-a.now[sort] || b.now.delivered-a.now.delivered ||
                b.now.units-a.now.units || b.now.commission-a.now.commission || a.name.localeCompare(b.name,'es'));
        const max = rows[0]?.now[sort];
        get('count').textContent = rows.length === 1 ? '1 producto' : rows.length+' productos';
        get('sort').innerHTML = group('sort',sort,[['delivered','Entregas'],['orders','Pedidos'],['commission','Comisión'],...(rewardData?.orders?[['points','Puntos']]:[])]);
        get('rows').innerHTML = rows.slice(page*pageSize,(page+1)*pageSize).map((p,i) => {
            const {now,prev,mixed} = p;
            const fee = now.delivered === mixed ? '—' : money(now.commission)+(mixed ? '*' : '');
            const amount = sort === 'commission' ? fee : now[sort];
            const size = max ? 100*now[sort]/max : 0;
            const lost = now.lost ? ` · <b class="gr-warn">${now.lost} ${now.lost===1?'baja':'bajas'}</b>` : '';
            return `<div class="gr-product">
                <div class="gr-model"><small>${String(page*pageSize+i+1).padStart(2,'0')}</small>
                    <div><h4>${html(p.name)}</h4><span class="${p.available?'gr-good':'gr-warn'}">${stockText(p)}</span>${p.available?(p.entry.precio > 0?' · '+money(cents(p.entry.precio)):'')+'<br>'+currentFee(p)+(window.PTHRewards?.label(p.entry)?' · '+html(window.PTHRewards.label(p.entry)):''):''}</div></div>
                <div class="gr-meter"><div><strong>${amount}</strong> ${{orders:amount===1?'pedido':'pedidos',delivered:amount===1?'entrega':'entregas',commission:'comisión',points:'pts'}[sort]}</div>
                    <div class="gr-rail"><i style="width:${size}%"></i></div>
                    ${days?`<span>${deliveries(prev.delivered)} antes</span>`:''}</div>
                <div class="gr-data"><strong>Entregados · ${now.delivered} de ${now.orders}</strong>
                    <span>Unidades · ${now.units} de ${p.requested}${lost}</span>
                    <span>Comisión acumulada <b>${fee}</b></span></div>
                <div class="gr-links">${p.available ? catalogButton(p) : ''}
                    ${now.orders?`<button type="button" data-focus-product="${list.indexOf(p)}">Ver pedidos</button>`:''}</div>
            </div>`;
        }).join('') || `<p class="gr-empty">${list.length?'Sin coincidencias. Cambia el nombre o el filtro de disponibilidad.':'Cuando tengas pedidos con productos identificados, podrás compararlos aquí.'}</p>`;
        get('pages').innerHTML = pages(rows.length,page,'page');
    }

    function products() {
        const {days,mixed,mixedAmount,unknown,unknownAmount} = report;
        return `<section class="gr-card" id="gr-products"><div class="gr-line">
            <div><h3>Compara productos</h3><p id="gr-count" role="status"></p></div>
            <div role="group" aria-label="Ordenar productos por" id="gr-sort" class="gr-group"></div></div>
            <div class="gr-tools"><input type="search" aria-label="Buscar producto" id="gr-search" placeholder="Buscar producto" value="${html(state.filter)}">
            <label><input type="checkbox" id="gr-available" ${state.available?'checked':''}> Solo disponibles</label></div>
            ${mixed ? `<p class="gr-hint">${money(mixedAmount)} en ${deliveries(mixed)} con varios productos. Cada producto cuenta sus unidades y pedidos. La comisión de esas entregas solo se suma al total. * Importe parcial.</p>` : ''}
            ${unknown ? `<p class="gr-hint">${deliveries(unknown)} sin detalle de producto · ${money(unknownAmount)} de comisión solo en el total.</p>` : ''}
            <div id="gr-rows"></div><div id="gr-pages"></div>
            <details id="gr-method"><summary>Cómo elegir y leer las cifras</summary>
            <p>La sugerencia prioriza más pedidos entregados entre los productos disponibles con más entregas que bajas. En caso de empate, prefiere menos bajas, más unidades y mayor comisión acumulada.</p>
            <p>Las bajas son cancelaciones y rechazos. Los pedidos válidos incluyen activos y entregados. Un pedido con varios productos aparece una vez en cada fila y una sola vez en el resumen.</p>
            <p>Agrupamos por nombre. La comisión acumulada solo incluye entregas de un mismo producto. La cifra por unidad corresponde al catálogo de tu cuenta. Confirma precio y disponibilidad en la ficha.</p>
            ${days?`<p>La cifra anterior recoge los ${days} días previos al período. Los pedidos más recientes aún pueden estar en camino.</p>`:''}
            </details></section>`;
    }

    const measures = [['value','Importe'],['commission','Comisión'],['delivered','Entregas']];
    function chart() {
        const {metric} = state;
        const bins = timeline(report);
        const max = Math.max(1,...bins.map(bin => bin[metric]));
        const amount = n => metric === 'delivered' ? n : money(n);
        const span = bin => dayText(bin.from, !report.days)+(bin.to===bin.from?'':' – '+dayText(bin.to,!report.days));
        get('measure').innerHTML = group('metric', metric, measures);
        get('bins').innerHTML = bins.map((bin,i) => `<button data-bin="${i}" type="button" aria-pressed="${i===bins.length-1}"
            aria-label="${span(bin)}, ${amount(bin[metric])}"><span><i style="height:${100*bin[metric]/max}%"></i></span>
            ${dayText(bin.from)}</button>`).join('');
        get('bin').textContent = span(bins.at(-1))+' · '+amount(bins.at(-1)[metric]);
        get('bins').onclick = event => {
            const target = event.target.closest('button');
            if (!target) return;
            const bin = bins[target.dataset.bin];
            for (const button of get('bins').children) button.setAttribute('aria-pressed',String(button===target));
            get('bin').textContent = span(bin)+' · '+amount(bin[metric]);
        };
    }

    function summary() {
        const {now,prev,days,start,undated,held,settled,potential,buyers,repeats,origins} = report;
        const {orders,delivered,value,commission,lost} = now;
        const change = (metric,asMoney=false) => {
            if (!days) return '';
            const diff = now[metric]-prev[metric];
            return `<span>${asMoney ? (diff>0?'+':'')+money(diff) : delta(diff)} vs. antes</span>`;
        };
        const rate = orders ? Math.round(delivered*100/orders)+'%' : '—';
        return `<section class="gr-card" id="gr-summary"><h3>Balance del período</h3>
            <p>Fecha de creación y estado actual. ${days?'Comparamos con '+dayText(start-days,true)+' – '+dayText(start-1,true)+'.':''}</p>
            <div class="gr-kpis">
            <div>Importe entregado<strong>${money(value)}</strong>${change('value',true)}</div>
            <div>Comisión generada<strong>${money(commission)}</strong>${change('commission',true)}</div>
            <div>Entregas<strong>${delivered}</strong>${change('delivered')}</div>
            <div>Activos<strong id="gestor-kpi-active">${orders-delivered}</strong><span>de ${orders} pedidos</span></div></div>
            <div class="gr-split">
                <div><div class="gr-group" role="group" id="gr-measure" aria-label="Medida del gráfico"></div>
                    <div id="gr-bins"></div><strong id="gr-bin" aria-live="polite"></strong>
                    <p>Elige una barra para ver sus fechas y su total.${undated ? ' '+undated+' sin fecha válida, solo en el total histórico.':''}</p></div>
                <div>
                ${info('Pedidos entregados',rate)}${info('Cancelados o rechazados · excluidos',lost)}
                ${info('Importe medio por entrega',delivered ? money(value/delivered) : '—')}
                ${info('Comisión cobrada',money(settled))}
                ${info('En solicitud',context.confirmed?money(held):'—')}
                ${info('Por solicitar',context.confirmed?money(commission-settled-held):'—')}
                ${info('Posible comisión de activos',money(potential))}
                <p>El importe incluye mensajería cuando se cobró. La comisión de activos aún no se ha generado.${context.confirmed?'':' Consulta Comisiones para confirmar el saldo.'}</p></div>
            </div></section>
            <section class="gr-card gr-split"><div><h3>Origen de los pedidos</h3>
                <p>Entregados sobre pedidos válidos</p>
                ${[...origins].map(([name,total]) => info(name,total.delivered+' de '+total.orders)).join('')||'<p>Sin pedidos en este período.</p>'}</div>
                <div><h3>Clientes que vuelven</h3><p>Teléfonos con dos o más compras entregadas · ${repeats.length} de ${buyers} identificados.</p>
                ${repeats.slice(0,6).map(b => info(`${html(b.name || 'Cliente')} · ${b.purchases.size} compras · ${money(b.value)}`,
                    `<button data-phone="${b.phone}" type="button">WhatsApp</button>`)).join('')}
                <button type="button" data-action="follow">Abrir seguimientos de hoy</button></div>
            </section>`;
    }
    function orderList() {
        const {orderPage,focus} = state;
        const product = report.list[focus];
        viewOrders = product ? report.orders.filter(o => o.lines.some(l => l.key === product.key)) : report.orders;
        const start = orderPage*pageSize;
        const control = (i,action,label) => `<button type="button" data-order="${i}" data-tool="${action}">${label}</button>`;
        get('orders').innerHTML = `<summary>Pedidos del período (${viewOrders.length})</summary>
            ${product?`<div class="gr-line"><b>${html(product.name)}</b><button type="button" data-action="reset">Quitar filtro</button></div>`:''}
            ${viewOrders.slice(start,start+pageSize).map((o,n) => {
                const i = n+start;
                return `<div class="gr-order">
                    <b>${html(o.row.cliente || 'Cliente')} · ${html(o.row.estado || 'Sin estado')}</b>
                    <p>${dayText(o.day,true)} · ${o.source} · ${money(o.total)}</p>
                    <div>${html(o.row.producto || 'Sin detalle')}</div>
                    <div class="gr-actions">
                        ${o.phone ? `<button type="button" data-phone="${o.phone}">WhatsApp</button>` : ''}
                        ${o.delivered && o.phone ? control(i,'review','Opinión') : ''}
                        ${o.delivered ? control(i,'warranty','Garantía') : ''}
                        ${control(i,'send','Reenviar')}${control(i,'descargar','Descargar PDF')}${control(i,'compartir','Compartir PDF')}
                    </div></div>`;
            }).join('') || '<p>Sin pedidos válidos en el período.</p>'}${pages(viewOrders.length,orderPage,'order-page')}`;
    }

    function refresh() {
        const expanded = get('orders')?.open;
        const method = get('method')?.open;
        const team = !context.child && index.some(fromTeam);
        const own = team && state.mine;
        report = summarize(own ? index.filter(item => !fromTeam(item)) : index,state.days,dayOf(new Date()),context.catalog,context);
        const selector = team ? `<div id="gr-team" class="gr-line"><div class="gr-group" role="group" aria-label="Ventas incluidas">
            ${group('scope',own?'own':'all',[['all','Con mi equipo'],['own','Solo mis ventas']])}</div>
            <p>${own?'Sin pedidos de equipo.':'La comisión incluye la parte de los comerciales de tu equipo.'}</p></div>` : '';
        root.innerHTML = heading()+selector+highlight()+products()+pointsInfo(own)+summary()+'<details class="gr-card" id="gr-orders"></details>';
        get('orders').open = !!expanded;
        get('method').open = !!method;
        productTable();
        chart();
        orderList();
    }
    function render(data) {
        if (data.rows !== context?.rows || data.linked !== context?.linked) {
            index = indexOrders(data.rows,data.commission,data.linked);
            state.page = state.orderPage = 0;
            state.focus = null;
        }
        context = data;
        refresh();
        if (window.PTHRewards) window.PTHRewards.results().then(result => {
            if (context !== data || !result.orders || rewardData === result) return;
            rewardData = result;
            refresh();
        }).catch(()=>{ /* Orders and commissions remain usable offline. */ });
    }

    root.addEventListener('input', event => {
        if (!context?.valid()) return;
        if (event.target === get('search')) state.filter = event.target.value;
        else if (event.target === get('available')) state.available = event.target.checked;
        else return;
        state.page = 0;
        productTable();
    });
    root.addEventListener('click',event => {
        const button = event.target.closest('button');
        if (!button || !context?.valid()) return;
        const d = button.dataset;
        const focus = selector => root.querySelector(selector)?.focus({preventScroll:true});
        if ('days' in d || 'scope' in d) {
            if ('days' in d) state.days = Number(d.days);
            if ('scope' in d) state.mine = d.scope === 'own';
            state.page = state.orderPage = 0;
            state.focus = null;
            refresh();
            focus('scope' in d ? '[data-scope][aria-pressed=true]' : '[data-days][aria-pressed=true]');
        } else if ('sort' in d || 'page' in d) {
            state.sort = d.sort || state.sort;
            state.page = Number(d.page || 0);
            productTable();
            focus('[data-sort][aria-pressed=true]');
            if ('page' in d) get('products').scrollIntoView({block:'start'});
        } else if ('metric' in d) {
            state.metric = d.metric;
            chart();
            focus('[data-metric][aria-pressed=true]');
        } else if ('focusProduct' in d || 'orderPage' in d || d.action === 'reset') {
            state.orderPage = Number(d.orderPage || 0);
            if (!('orderPage' in d)) state.focus = 'focusProduct' in d ? Number(d.focusProduct) : null;
            orderList();
            get('orders').open = true;
            focus('#gr-orders summary');
            get('orders').scrollIntoView({block:'start'});
        } else if ('view' in d) context.open(report.list[d.view].entry);
        else if (d.phone) context.contact(d.phone);
        else if (d.action === 'catalog') context.browse();
        else if (d.action === 'follow') context.follow();
        else if (d.tool) context.order(d.tool,viewOrders[d.order].row,button);
    });
    window.PTHResults = {render,clear,advanced};
})();
