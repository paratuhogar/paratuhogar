// Synthetic data only for the in-memory shop preview. Use the same report as the site.
module.exports=async function examples(shop,owner){
 for(const [channel,visits,orders,delivered,gain] of [
  ['estado',320,18,15,185],['grupo',540,12,8,96],['revolico',180,16,14,210],['telegram',240,7,5,64]
 ]){
  const {slugs:[slug]}=await shop.call(owner.id,{op:'campaign-create',title:'Ejemplo · Ofertas de enero',channel,items:[{}]});
  await shop.db.query(`with sample as materialized (
    select n,gen_random_uuid() visit,$2::text||'-'||n token from generate_series(1,$3::int) n
   ), openings as (
    insert into pth_studio.visits(owner_id,slug,id) select $1,$2,visit from sample returning id
   ), sales as (
    insert into public.pedidos(id,estado,fecha,gestor,submission_token,comision_total)
     select token,case when n<=$5 then 'Entregado' else 'Pendiente' end,now(),$6,token,
       trunc($7::numeric/$5)+(n<=mod($7::numeric,$5))::int from sample where n<=$4 returning id
   ), captures as (
    insert into pth_points.captures(id,order_id,beneficiary_id,submission_key,original_at,original_source,request_snapshot)
    select gen_random_uuid(),id,$1,id,now(),'pedidos','{"sales_channel":"referral_link"}' from sales
   )
   insert into pth_studio.conversions(visit_id,submission_hash)
    select visit,sha256(convert_to(token,'UTF8')) from sample join openings on openings.id=visit where n<=$4`,
    [owner.id,slug,visits,orders,delivered,owner.nombre,gain]);
 }
};
