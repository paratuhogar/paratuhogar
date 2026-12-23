// Server-only reads. Filters come exclusively from the private plan, never from request data.
export async function readPortfolio(base, key, plan, send = fetch) {
  if (!key || !base.startsWith('https://')) throw Error('Missing server settings');
  const items = plan.lots.flatMap(l=>l.items).filter(p=>!p.localOnly);
  if(!items.length) return {orders:[],products:[]};
  const from = new Date(Math.min(...items.map(x=>Date.parse(x.start)))).toISOString();
  const ids = [...new Set(items.map(x=>x.id))];
  const abort = AbortSignal.timeout(6500);
  async function get(table, filters) {
    const url = new URL('/rest/v1/'+table,base);
    url.search = new URLSearchParams(filters);
    const headers = {apikey:key,Accept:'application/json'};
    if (!key.startsWith('sb_secret_')) headers.Authorization = 'Bearer '+key;
    const r = await send(url,{method:'GET',headers,cache:'no-store',redirect:'error',signal:abort});
    if (!r.ok) throw Error('Reading investment inputs failed');
    const rows = await r.json();
    if (!Array.isArray(rows)) throw Error('Invalid investment inputs');
    return rows;
  }
  const products = await get('productos',{ select:'id,nombre,precio,comision', id:'in.('+ids.join(',')+')' });
  const names = [...new Set([...items.map(x=>x.name),...products.map(x=>x.nombre)])];
  // Only safe fragments of known product names go into the PostgREST filter.
  const fields = 'fecha,estado,estado_financiero,producto,total,comision_total,costo_mensajeria';
  const terms = [...new Set(names.map(n=>n.replace(/[^\p{L}\p{N} ]/gu,' ').trim().split(/\s+/).slice(0,4).join('*')))];
  if (terms.some(s=>!s)) throw Error('Missing filter');
  const orders = await get('pedidos',{ select:fields,fecha:'gte.'+from,
    or:'('+terms.map(n=>'producto.ilike.*'+n+'*').join(',')+')', order:'fecha.asc,id.asc',limit:'500' });
  if (orders.length >= 500) throw Error('Review window exceeds bounds');
  return {orders,products};
}
