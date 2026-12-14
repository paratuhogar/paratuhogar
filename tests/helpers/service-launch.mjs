import {readFile} from 'node:fs/promises';
export async function setupServices(pg){
  for(const script of ['../fixtures/payroll-requests.sql','../fixtures/payroll-request-creation.sql',
    '../../supabase/migrations/20261208150738_payroll_request_net.sql',
    '../../supabase/migrations/20261213212150_service_orders_pilot.sql',
    '../../supabase/migrations/20261213220811_service_launch.sql',
    '../../supabase/migrations/20261213234636_service_preview_rates.sql',
    '../../supabase/migrations/20261214093800_service_direct_requests.sql']){
    // Freeze only the payment window, the rest of the SQL runs unchanged.
    const sql=await readFile(new URL(script,import.meta.url),'utf8');
    await pg.query(sql.replace("clock_timestamp() at time zone 'America/Havana'","timestamp '2026-12-09 12:00:00'"));
  }
}
export const serviceRPC=pg=>async(name,{p_actor_id,p_operation,p_body})=>{
  if(!['pth_service_pilot','pth_services'].includes(name))throw Error('Unexpected RPC');
  try{
    const result=await pg.service('select public.'+name+'($1,$2,$3) data',[p_actor_id,p_operation,p_body]);
    return {data:result.rows[0].data,error:null};
  }catch(error){return {data:null,error};}
};
