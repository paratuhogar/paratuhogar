import {PanelError} from './panel.mjs';
const table='pth_investment_revisions';
export function ledger(base,key,send=fetch){
  async function request(name,query,body){
    if (!key || !base.startsWith('https://')) throw Error('Missing configuration');
    const url=new URL('/rest/v1/'+name,base);
    url.search=new URLSearchParams(query);
    const headers={apikey:key,Accept:'application/json'};
    if(!key.startsWith('sb_secret_'))headers.Authorization='Bearer '+key;
    if(body)Object.assign(headers,{'Content-Type':'application/json',Prefer:'return=minimal'});
    const response=await send(url,{method:body?'POST':'GET',redirect:'error',cache:'no-store',headers,
      body:body?JSON.stringify(body):undefined,signal:AbortSignal.timeout(5500)});
    if(response.status===409)throw conflict();
    if(!response.ok)throw Error('Investment storage unavailable');
    if(!body)return response.json();
  }
  const fields='id,nombre,precio,comision';
  return {
    async load(seed){
      const rows=await request(table,{select:'revision,plan,created_at',order:'revision.desc',limit:'1'});
      if(!Array.isArray(rows))throw Error('Invalid ledger');
      return rows[0]||{plan:seed,revision:0};
    },
    save(revision,plan,actor_id,operation){return request(table,{}, {revision:revision+1,plan,actor_id,operation});},
    async search(text){
      const query=String(text||'').replace(/[^\p{L}\p{N} ]/gu,' ').trim().replace(/\s+/g,'*');
      if(query.length<3 || query.length>65)throw new PanelError('Escribe entre 3 y 65 caracteres.');
      return request('productos',{select:fields,nombre:'ilike.*'+query+'*',order:'nombre.asc',limit:'15'});
    },
    async get(id){
      if(!/^[a-f0-9-]{36}$/.test(id))throw new PanelError('Selecciona un producto.');
      const rows=await request('productos',{select:fields,id:'eq.'+id,limit:'1'});
      return rows[0];
    }
  };
}
export const conflict=()=>new PanelError('Otra persona guardó cambios o la operación ya se registró. Actualiza la vista y revisa los datos antes de continuar.',409);
