// All cash amounts in the private plan and calculated results are integer cents.
// Orders are observations only. This module never books a sale, receipt or payout.
export const sum = (items, pick) => items.reduce((acc, x) => acc + pick(x), 0);
const canonical = text => String(text).trim().replace(/\s+/g, ' ').toLowerCase();
function cents(v) {
  if (v == null || v === '' || !Number.isFinite(Number(v)) || Number(v) < 0) return null;
  return Math.round(Number(v) * 100);
}
const perUnitFee = p => p <= 6000 ? 50 : p <= 15000 ? 100 : p <= 39900 ? 200 : p <= 99900 ? 300 : 500;
const paidStates = new Set(['Conciliado_Prov', 'Liquidado_Gestor']);
const openStates = new Set(['Pendiente', 'Recogida Almacén', 'Asignado Mensajero', 'En camino', 'En reparto']);

export function validatePlan(plan) {
  if (!plan.lots?.length || !plan.people?.length) throw Error('Empty private plan');
  const all = plan.lots.flatMap(l => l.items);
  const amount = n => Number.isSafeInteger(n) && n >= 0;
  for (const l of plan.lots) {
    if (l.funds.length !== plan.people.length || !l.funds.every(amount) ||
        !l.items.length) throw Error('Invalid contributions');
  }
  for (const p of all) {
    if (!p.name || !p.id || !p.units || ![p.units,p.cost,p.price,p.comm].every(amount) ||
        !Number.isFinite(Date.parse(p.start)) || (p.end && !(Date.parse(p.end) > Date.parse(p.start))))
      throw Error('Invalid product');
    if (all.some(o => o !== p && (p.id === o.id || (!p.localOnly && !o.localOnly && canonical(p.name) === canonical(o.name))) &&
        Date.parse(o.start) < (p.end ? Date.parse(p.end) : Infinity) &&
        Date.parse(p.start) < (o.end ? Date.parse(o.end) : Infinity))) throw Error('Ambiguous product window');
  }
}

function observe(item, orders, catalog) {
  const sku = catalog.find(c => c.id === item.id);
  const price = cents(sku?.precio), comm = cents(sku?.comision);
  const useCatalog = !item.localOnly && !item.fixedPrice && price > 0 && comm !== null;
  const base = useCatalog ? {price,comm} : {price:item.price,comm:item.comm};
  const names = [item.name, sku?.nombre].filter(Boolean).map(canonical);
  const out = { ...item, base, usesPlan: !useCatalog, costTotal:item.units*item.cost,
    sold:0, physical:0, pending:0, settled:0, canceled:0, review:0, groups:[], warnings:0 };
  for (const s of item.offline || []) {
    if (s.voided) continue;
    const {n, price, comm} = s;
    out.groups.push({n,delivered:true,physical:true,date:s.date,known:false,
      revenue:n*price,commission:n*comm,margin:n*(price-comm-item.cost)});
    out.sold += n;
    out.physical += n;
  }
  const start = Date.parse(item.start), end = item.end ? Date.parse(item.end) : Infinity;
  for (const row of item.localOnly ? [] : orders) {
    const at = Date.parse(row.fecha);
    if (!Number.isFinite(at) || at < start || at >= end) continue;
    const raw = String(row.producto || '');
    const lines = raw.split(/\s*\[(?:USD|CUP)\]\s*\+\s*/i);
    const captures = lines.map(x => x.match(/^\s*(\d+)x\s+(.+?)(?:\s*\[(USD|CUP)\])?\s*$/i))
      .filter(m => m && names.includes(canonical(m[2])));
    if (!captures.length) {
      if (names.some(n => canonical(raw).includes(n))) out.warnings++;
      continue;
    }
    const n = sum(captures, m => Number(m[1]));
    if (!Number.isSafeInteger(n) || n <= 0) { out.warnings++; continue; }
    if (row.estado === 'Cancelado') { out.canceled += n; continue; }
    const delivered = row.estado === 'Entregado';
    const total = cents(row.total), ship = cents(row.costo_mensajeria), commission = cents(row.comision_total);
    // A mixed basket has no guaranteed original per-item commission. Never prorate it.
    if ((!delivered && !openStates.has(row.estado)) || lines.length !== 1 ||
        captures[0][3]?.toUpperCase() !== 'USD' || [total,ship,commission].includes(null) ||
        total <= ship || out.sold + out.pending + n > item.units) { out.review += n; continue; }
    const revenue = total - ship;
    const known = delivered && paidStates.has(row.estado_financiero);
    const group = out.groups.find(g => !g.physical && g.delivered === delivered && g.known === known &&
      g.revenue*n === revenue*g.n && g.commission*n === commission*g.n);
    const margin = revenue - n * item.cost - commission;
    if (group) {
      group.n += n; group.revenue += revenue; group.commission += commission; group.margin += margin;
    } else out.groups.push({n,delivered,known,revenue,commission,margin});
    if (delivered) out.sold += n;
    else out.pending += n;
    if (known) out.settled += n;
  }
  const delivered = out.groups.filter(g => g.delivered);
  out.free = item.units - out.sold - out.pending;
  out.closed = out.settled + out.physical === item.units && !out.review && !out.warnings;
  out.deliveredMargin = sum(delivered,g=>g.margin);
  out.expended = out.sold * item.cost;
  out.scenarios = [0,1,2].map(mode => {
    const bulk = item.wholesale ? [0,Math.floor(out.free/2),out.free][mode] : 0;
    const retail = out.free - bulk, wholesale = item.wholesale || base;
    const revenue = sum(out.groups,g=>g.revenue) + retail*base.price + bulk*wholesale.price;
    const commission = sum(out.groups,g=>g.commission) + retail*base.comm + bulk*wholesale.comm;
    const fee = sum(out.groups,g=>g.physical?0:perUnitFee(g.revenue/g.n)*g.n) +
      retail*perUnitFee(base.price) + bulk*perUnitFee(wholesale.price);
    return {retail,bulk,revenue,commission,fee,margin:revenue-commission-out.costTotal};
  });
  return out;
}

export function portfolio(plan, orders, catalog) {
  validatePlan(plan);
  const lots = plan.lots.map(l => {
    const items = l.items.map(p=>observe(p,orders,catalog));
    const capital = sum(l.funds,n=>n), cost = sum(items,p=>p.costTotal);
    const scenarios = [0,1,2].map(i=>{
      const margin = sum(items,p=>p.scenarios[i].margin);
      const fee = sum(items,p=>p.scenarios[i].fee);
      const management = Math.round(Math.max(margin,0)*.2);
      const pool = capital ? Math.max(0,margin-management) : 0;
      return { margin, fee, management, pool, afterFee:capital ? Math.round(Math.max(margin-fee,0)*.8) : 0 };
    });
    return {...l,items,capital,cost,assigned:Math.min(cost,capital),scenarios};
  });
  const people = plan.people.map((name,i)=>{
    const shares = lots.map(lot=>{
      const amount = lot.funds[i], ratio = lot.capital ? amount/lot.capital : 0;
      return {lot, amount,ratio,used:Math.round(lot.assigned*ratio),
        profits:lot.scenarios.map(s=>Math.round(s.pool*ratio))};
    });
    return {name,shares,capital:sum(shares,s=>s.amount),used:sum(shares,s=>s.used),
      profits:[0,1,2].map(j=>sum(shares,s=>s.profits[j]))};
  });
  return { lots,people, capital:sum(lots,l=>l.capital), used:sum(lots,l=>l.assigned),
    cost:sum(lots,l=>l.cost), items:lots.flatMap(l=>l.items),profits:[0,1,2].map(i=>sum(lots,l=>l.scenarios[i].pool)) };
}
