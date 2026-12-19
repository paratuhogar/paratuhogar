import {actorKind} from './policy.mjs';

const uuid=value=>typeof value==='string'&&/^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/i.test(value);
const money=value=>Number.isFinite(value)&&value>=0&&Number(value.toFixed(2))===value;
function fail(message,status,publicCode){throw Object.assign(Error(message),{status,publicCode});}
const uncertain=()=>fail('No se pudo confirmar el precio. Conserva el cambio y reintenta.',503,'PRICE_UNCONFIRMED');

export async function saveSellerPrice(db,body,actor){
  if(!actor)fail('Vuelve a iniciar sesión.',401,'SESSION_INVALID');
  if(!uuid(actor.id)||actor.parent_id||!['gestor','admin'].includes(actorKind(actor))||actor.rol==='logistica')
    fail('Solo puedes modificar tus propios precios.',403,'ACCESS_DENIED');
  const {product,price,share,visible,expected,confirm}=body;
  if(Object.keys(body).some(k=>!['action','product','price','share','visible','expected','confirm'].includes(k))||
    !uuid(product)||!money(price)||!money(share)||typeof visible!=='boolean'||typeof confirm!=='boolean'||
    !Array.isArray(expected)||expected.length>100||expected.some(row=>!uuid(row?.id)))
    fail('Revisa los datos del precio.',400,'INVALID_PRICE');
  let result;
  try {
    result=await db.rpc('pth_save_seller_price',{p_actor:actor.id,p_product:product,p_price:price,
      p_share:share,p_visible:visible,p_expected:expected,p_confirm:confirm});
  } catch {uncertain();}
  const {error,data}=result||{};
  if(error?.code==='42501')fail('No tienes permiso para guardar este precio.',403,'ACCESS_DENIED');
  if(error?.code==='22023')fail('Revisa el precio base y la comisión disponible.',400,'INVALID_PRICE');
  if(['PPC01','23505'].includes(error?.code))fail('El precio cambió. Revisa los valores antes de guardar de nuevo.',409,'PRICE_CONFLICT');
  if(error||!uuid(data?.id)||data.nuevo_precio!==price||data.comision_subgestor!==share||
      data.visible_subgestor!==visible)uncertain();
  return {data:{id:data.id,nuevo_precio:price,comision_subgestor:share,visible_subgestor:visible},error:null};
}
