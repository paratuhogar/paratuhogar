import { portfolio, sum } from './portfolio.mjs';
import { styles } from './style.mjs';

const esc = v => String(v).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const format = new Intl.NumberFormat('es-ES',{minimumFractionDigits:2,maximumFractionDigits:2});
const usd = cents => format.format(cents/100).replace(/,00$/, '')+' USD';
const percent = v => format.format(v*100)+' %';
const row = (key,val,css='')=>`<div class="line ${css}"><dt>${key}</dt><dd>${val}</dd></div>`;
function cases(array) {
  if (array.every(x=>x===array[0])) return array[0];
  return array.map((val,i)=>`<span class="s${i}">${val}</span>`).join('');
}
const cash = a=>cases(a.map(usd));
const by = (item,key)=>cash(item.scenarios.map(x=>x[key]));
const chev = '<i class="chev" aria-hidden="true"></i>';
const conditions = `<details class="fine" id="conditions"><summary>Condiciones de inversión${chev}</summary>
  <p><b>Participación.</b> Cualquier persona puede aportar dinero en divisas y proponer ofertas de inversión.</p>
  <p><b>Elección de la mercancía.</b> Quienes aporten más del 20 % del capital total pueden votar. La compra se decide por mayoría de votos.</p>
  <p><b>Reparto.</b> Los inversores reciben hasta el 80 % de las utilidades según su participación. El 20 % se destina a la gestión de la empresa.</p>
  <p><b>Cortes de utilidades.</b> Se realizan cada 30 días. Si se vende el 100 % de la mercancía adquirida, el corte se realiza <b>a los 15 días</b>.</p>
  <p><b>Retiro.</b> Si decides retirarte, recuperas tu aporte una vez vendida toda la mercancía. El retiro no te excluye del último corte de utilidades.</p>
  </details>`;

// A delivery can count as sold before accounting reconciliation. A reservation cannot.
function distributionWindow(lot,live) {
  const uncertain=lot.items.some(p=>p.review||p.warnings||(!live&&!p.localOnly));
  if(uncertain)return '<p class="note">Corte por confirmar · Faltan ventas por verificar.</p>';
  const sold=sum(lot.items,p=>p.sold), units=sum(lot.items,p=>p.units);
  const timing=sold===units?'Corte a los 15 días':'Corte cada 30 días';
  return `<p class="note"><b>${timing}</b> · ${sold} de ${units} unidades vendidas</p>`;
}
function buttons(group,title,labels) {
  const list = labels.map((s,i)=>`<label><input type="radio" autocomplete="off" name="${group}" id="${group}${i}" ${!i?'checked':''}>${s}</label>`).join('');
  return `<div><span class="tag">${title}</span><div class="switch" role="group" aria-label="${title}">${list}</div></div>`;
}
function sale(g) {
  const status = g.physical ? 'Tienda física · '+esc(g.date) : g.known ? 'Entrega conciliada' : g.delivered ? 'Entrega por conciliar' : 'Pedido en curso';
  return `<div class="sale"><div class="pair"><b>${g.n} × ${usd(g.revenue/g.n)}</b><span>${status}</span></div>
    ${usd(g.revenue)} de venta · ${usd(g.commission)} de comisión
    <small>${g.delivered?'Margen de la entrega':'Margen si se entrega'} <strong>${usd(g.margin)}</strong></small></div>`;
}
function product(p,lot,assets,live) {
  const track = `<div class="track" aria-hidden="true"><i class="sold" style="width:${p.sold*100/p.units}%"></i><i class="pending" style="width:${p.pending*100/p.units}%"></i></div>`;
  const remaining = cases(p.scenarios.map(x=>[x.retail?x.retail+' × '+usd(p.base.price):'',x.bulk?x.bulk+' × '+usd(p.wholesale.price):''].filter(Boolean).join(' + ')||'Sin unidades libres'));
  live ||= p.localOnly || p.physical>0;
  const unresolved = p.review || p.warnings;
  return `<details class="item"><summary>
    <img src="data:image/webp;base64,${assets[p.icon]}" alt="">
    <div><b>${esc(p.title)}</b><small>${p.units} uds. · ${usd(p.costTotal)} de compra</small></div>
    <div class="metric">${live?track+'<small>'+p.sold+(p.sold===1?' entregada':' entregadas')+' · '+p.pending+' en curso'+(unresolved?' · Revisar':'')+'</small>':'<small>Solo plan de compra</small>'}</div>
    <div class="gain"><small>Margen estimado</small><b>${by(p,'margin')}</b></div>${chev}
  </summary><div class="inside">
    ${live?`<div class="tri">
      <div><small>Entregadas</small><b>${p.sold}</b></div><div><small>En curso</small><b>${p.pending}</b></div>
      <div><small>${unresolved?'Por verificar':'Sin pedido'}</small><b>${p.free}</b></div></div>
      <p class="note"><strong>Entregas web · ${p.sold-p.physical}</strong> · <strong>Ventas físicas · ${p.physical}</strong><br>${p.units-p.sold} por entregar, incluidas las de pedidos en curso. ${p.settled} con conciliación web. ${p.canceled} ${p.canceled===1?'cancelada y excluida':'canceladas y excluidas'}.</p>`:''}
    ${unresolved?`<p class="notice">Revisar ${p.review} unidades y ${p.warnings} referencias sin desglose fiable. Los pedidos mixtos, importes incompletos o excesos no se imputan al lote. La proyección usa el plan para las unidades sin asignar.</p>`:''}
    <div class="split"><div><h3>Precios y comisiones</h3><dl>
      ${row('Compra por unidad',usd(p.cost))}
      ${row(p.usesPlan?'Precio del panel':'Venta actual en la web',usd(p.base.price))}
      ${row('Comisión por unidad',usd(p.base.comm))}
      ${p.wholesale?row('Mayorista · venta / comisión',usd(p.wholesale.price)+' / '+usd(p.wholesale.comm)):''}
    </dl>
    ${live?`<h3>Historial por precio</h3>${p.groups.map(sale).join('')||'<p class="note">Sin pedidos válidos en este período.</p>'}
      <p class="note">Margen de entregas antes de otros gastos <strong>${usd(p.deliveredMargin)}</strong>. Los pedidos en curso aún no generan utilidad.</p>`:''}
    </div><div><h3>Proyección al vender todo</h3>
    <p class="note">${live?'Para las unidades sin pedido':'Según el plan'} · ${remaining}</p><dl>
      ${row('Venta sin mensajería',by(p,'revenue'))}${row('Compra completa','−'+usd(p.costTotal))}
      ${row('Comisiones de venta','−'+by(p,'commission'))}${row('Margen estimado',by(p,'margin'),'total')}
      ${row('Tarifa del sistema aparte',by(p,'fee'))}
    </dl><p class="note">El margen se suma al lote «${esc(lot.title)}» antes de aplicar el reparto. ${p.closed?'Ventas físicas confirmadas y entregas web conciliadas.':p.localOnly?'Solo tienda física.':'La atribución de los pedidos web al lote es provisional.'}</p>
    </div></div></div></details>`;
}
function investor(p,mine) {
  const cards = p.shares.map(s=>{
    const l=s.lot;
    return `<div><h3>${esc(l.title)}</h3>${s.amount?`<dl>${row('Aporte',usd(s.amount))}
      ${row('Asignado a compra',usd(s.used))}${row('Participación en el capital',percent(s.ratio))}
      ${row('Porcentaje del margen',percent(s.ratio*.8))}
      ${row('Utilidad estimada',cash(s.profits),'total')}</dl>`:'<p class="note">Sin aporte indicado en este lote.</p>'}</div>`;
  }).join('');
  return `<details class="item"><summary><span class="initial">${esc(p.name[0])}</span>
    <div><b>${esc(p.name)}${p===mine?' · Tú':''}</b><small>Aporte · ${usd(p.capital)}</small></div>
    <div class="metric"><small>Asignado a compra · ${usd(p.used)}</small></div>
    <div class="gain"><small>Utilidad estimada</small><b>${cash(p.profits)}</b></div>${chev}</summary>
    <div class="inside"><p class="small">Capital sin asignar · ${usd(p.capital-p.used)}. La utilidad estimada excluye el capital, el transporte y el ajuste opcional del sistema.</p><div class="split">${cards}</div></div></details>`;
}
function breakdown(l,live) {
  return `<section><h3>${esc(l.title)}</h3>${distributionWindow(l,live)}${!l.capital?'<p class="notice">Sin aportes registrados. La distribución está pendiente.</p>':''}<dl>${row('Capital aportado',usd(l.capital))}${row('Costo de compra',usd(l.cost))}
    ${row('Margen antes del reparto',by(l,'margin'))}${row('Gestión de ANEB · 20 %','−'+by(l,'management'))}
    ${row('Para inversores · 80 %',by(l,'pool'),'total')}${row('Si se deduce antes la tarifa',by(l,'afterFee'))}</dl>
    ${l.scenarios.some(s=>s.margin<0)?'<p class="notice">Un escenario presenta pérdidas. No se ha asumido cómo se repartirían.</p>':''}</section>`;
}

export function renderReview(plan,assets,viewer,snapshot,now=new Date(),updated) {
  const data = portfolio(plan,snapshot?.orders||[],snapshot?.products||[]);
  const mine = data.people[viewer];
  const open=[], closed=[];
  for(const lot of data.lots) for(const p of lot.items) (p.closed?closed:open).push(product(p,lot,assets,!!snapshot));
  const stamp=now.toLocaleString('es-ES',{timeZone:'America/Havana',day:'2-digit',month:'short',hour:'2-digit',minute:'2-digit'});
  const controls = buttons('view','Ver por',['Producto','Inversor'])+(data.items.some(p=>p.wholesale)?buttons('step','Unidades sin pedido · simulación',['Minorista','50 y 50','Mayorista']):'');
  const warnings = data.lots.map(l=>{
    const gap = l.cost - l.capital;
    const shipping = l.shipping==null?'':`Transporte del lote · ${usd(l.shipping)}. Sin asignación individual automática.`;
    return `<p><b>${esc(l.title)}.</b> ${gap>0?'Faltan '+usd(gap)+' para cubrir la compra.':'La compra está cubierta.'} ${shipping}</p>`;
  }).join('');
  return `<!doctype html><html lang="es"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
  <meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; img-src data:; font-src data:; script-src 'none'; form-action 'none'; base-uri 'none'">
  <title>Inversiones compartidas · Para Tu Hogar</title><style>@font-face{font-family:Manrope;src:url(data:font/woff2;base64,${assets.font}) format('woff2');font-weight:300 800}${styles}</style></head>
  <body><main><div class="brand"><img src="data:image/webp;base64,${assets.logo}" width="34" height="34" alt="">Para Tu Hogar<small>ANEB · Resumen privado</small></div>
  <h1>Inversiones compartidas</h1>
  <div class="hero"><div><span class="tag">Capital aportado</span><b>${usd(data.capital)}</b><small>${data.people.filter(p=>p.capital).length} inversores · ${data.lots.length===1?'1 lote':data.lots.length+' lotes'}</small></div>
  <div><span class="tag">Asignado a compras</span><b>${usd(data.used)}</b><small>Costo total · ${usd(data.cost)}</small></div>
  <div><span class="tag">Utilidad estimada de inversores</span><b id="amount">${cash(data.profits)}</b><small>Al vender todo · antes de otros gastos</small></div></div>
  <div class="position">${mine?`<strong>Mi inversión</strong> · Aporté ${usd(mine.capital)} · Asignado ${usd(mine.used)} · Estimado para mí <b>${cash(mine.profits)}</b>`:'<strong>Mi inversión</strong> · No figuras con capital aportado en estos lotes.'}</div>
  ${snapshot?`<p class="note">Pedidos web al abrir · ${esc(stamp)} (La Habana). Las coincidencias por producto y fecha quedan por confirmar. Registra en el Panel solo las ventas físicas sin pedido web.</p>`:
    '<p class="notice">No se pudieron leer los pedidos actuales. Se muestran el plan y los registros físicos. Los totales no incluyen pedidos web y pueden variar. Vuelve a abrir la revisión para actualizarla.</p>'}
  <div class="toolbar">${controls}</div>
  <section id="lots"><div class="head"><h2>Productos activos · ${open.length}</h2><small>Abre una fila para ver el detalle</small></div>
  ${snapshot?'<div class="legend"><span><i class="sold"></i>Entregadas</span><span><i class="pending"></i>En curso</span><span><i class="free"></i>Sin pedido asignado</span></div>':''}
  ${open.join('')||'<p class="note">Todos los productos pasaron al historial.</p>'}
  <details class="fine" id="history"><summary>Historial de productos completados · ${closed.length}${chev}</summary>
  ${closed.join('')||`<p>${snapshot?'Aquí aparecen los productos cuando las unidades tienen venta física confirmada o entrega web conciliada, sin incidencias pendientes.':'El historial requiere la lectura de pedidos.'}</p>`}</details></section>
  <section id="admin"><div class="head"><h2>Participantes</h2><small>Capital y utilidad por persona</small></div>
  ${data.people.map(p=>investor(p,mine)).join('')}<p class="note">Los porcentajes siguen los aportes de cada lote. El porcentaje del margen ya incluye el reparto del 80 %. Puede haber centavos de diferencia por redondeo.</p></section>
  ${conditions}
  <details class="fine"><summary>Cortes y reparto por lote${chev}</summary><div class="split">${data.lots.map(l=>breakdown(l,!!snapshot)).join('')}</div>
  <p>El cálculo reparte el margen después de la comisión. Si se descontara previamente la tarifa por unidad, los inversores recibirían ${cash([0,1,2].map(i=>sum(data.lots,l=>l.scenarios[i].afterFee)))} antes del transporte. Falta confirmar ese criterio.</p></details>
  <details class="fine"><summary>Gastos y diferencias por conciliar${chev}</summary>${warnings}</details>
  <details class="fine"><summary>Cómo se calculan las cifras${chev}</summary>
  <p>El capital asignado es la parte de los aportes cubierta por el costo de compra. Refleja la distribución prevista para cada lote y no acredita que se haya pagado al proveedor.</p>
  <p>Cada producto conectado a la web usa pedidos desde la fecha de inicio de su compra. Las ventas físicas se añaden una sola vez desde el panel. No existe todavía un identificador de lote en los pedidos. La atribución es orientativa.</p>
  <p>Las ventas conservan el importe del pedido sin mensajería y su comisión. Los pedidos en curso se proyectan a su propio precio. Una rebaja cambia solo la estimación de las unidades libres. Se usa el catálogo vigente o el precio del panel cuando se fija manualmente o falta el dato del catálogo. Los pedidos cancelados se excluyen y los mixtos quedan por verificar. La tarifa del sistema se estima por unidad web según el precio de cada grupo. Las ventas físicas usan su comisión registrada y no añaden tarifa web.</p>
  <p>El escenario mayorista aplica el precio mayorista a las unidades libres de los productos que lo tienen configurado. «50 y 50» reparte esas unidades entre ambos canales, dejando la impar al minorista. El resto sigue a precio minorista.</p>
  <p>El plazo de corte es orientativo. Se cuentan las entregas web y las ventas físicas confirmadas de todo el lote. Los pedidos en curso no se consideran vendidos. Ninguna simulación autoriza pagos.</p></details>
  <p class="footer">${updated?'Panel actualizado · '+esc(new Date(updated).toLocaleString('es-ES',{timeZone:'America/Havana'}))+' (La Habana)':'Aportes iniciales · '+esc(plan.date)}. Los cambios se guardan en la web. La hoja no se sincroniza. Esta revisión no modifica tesorería, pedidos ni inventario.</p>
  </main></body></html><!-- ${assets.license.replaceAll('--','- -')} -->`;
}

// Purpose-built guest output. No management data, other names, or full plan.
export function renderGuest(plan,assets,person,snapshot) {
  const {people}=portfolio(plan,snapshot?.orders||[],snapshot?.products||[]);
  const me=people[person];
  const cards=me.shares.filter(s=>s.amount>0).map(s=>`<section class="fine">
    <h2 style="margin:18px 0 8px">${esc(s.lot.title)}</h2>
    ${distributionWindow(s.lot,!!snapshot)}
    <dl>${row('Tu aporte',usd(s.amount))}${row('Capital asignado',usd(s.used))}
    ${row('Participación',percent(s.ratio))}${row('Tu utilidad estimada',usd(s.profits[0]),'total')}</dl>
    ${s.lot.items.map(p=>`<h3>${esc(p.title)}</h3><p>${p.units} unidades · ${p.physical} en tienda física${snapshot?
      ' · '+(p.sold-p.physical)+' entregas web · '+p.pending+' en curso · '+p.free+' sin pedido':''}
    ${p.review||p.warnings?' · Hay pedidos pendientes de verificar.':''}</p>`).join('')}</section>`).join('');
  return `<!doctype html><html lang="es"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
  <meta http-equiv="Content-Security-Policy" content="default-src 'none';style-src 'unsafe-inline';img-src data:;form-action 'none';base-uri 'none'">
  <title>Mis inversiones</title><style>${styles}</style></head><body><main>
  <div class="brand"><img src="data:image/webp;base64,${assets.logo}" width="34" alt="">Para Tu Hogar<small>Consulta privada</small></div>
  <h1>Mis inversiones</h1><p class="note">${esc(me.name)} · Solo lectura</p>
  <div class="hero"><div><span class="tag">Mi aporte</span><b>${usd(me.capital)}</b></div>
  <div><span class="tag">Asignado</span><b>${usd(me.used)}</b></div>
  <div><span class="tag">Mi utilidad estimada</span><b>${usd(me.profits[0])}</b><small>Al vender todo</small></div></div>
  ${!snapshot?'<p class="notice">Los pedidos web no están disponibles. Se proyecta con el plan y las ventas físicas.</p>':''}
  ${conditions}
  ${cards}<p class="note">La utilidad se estima con el precio minorista para las unidades libres y tu parte del 80 % del margen después de comisiones. No incluye el capital, el transporte ni la tarifa del sistema. Los pedidos web se asocian por nombre y fecha y requieren verificación. El plazo de corte es orientativo. Este cálculo no acredita un pago.</p>
  </main></body></html>`;
}
