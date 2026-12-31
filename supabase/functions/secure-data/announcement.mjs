const TABLE='pth_feedback_announcement_ack';
const ACADEMY='pth_academy_announcement_ack';
const hasAck=record=>Array.isArray(record)?record.length>0:Boolean(record);
const fail=(message,status=403)=>{throw Object.assign(Error(message),{status});};
// Fixed, account-scoped announcement. No caller-chosen identity or campaign.
export async function announcement(db,body,actor){
 if(!actor?.id||actor.rol==='mensajero')fail('Inicia sesión como comercial.',401);
 if(Object.keys(body).some(key=>!['action','operation'].includes(key))||!['status','acknowledge','claim_academy'].includes(body.operation))fail('Operación de aviso no válida.',400);
 if(body.operation==='status'){
  // Both optional one-to-one relations share the existing status request.
  const {data,error}=await db.from('gestores')
   .select(`feedback:${TABLE}(gestor_id),academy:${ACADEMY}(gestor_id)`).eq('id',actor.id).maybeSingle();
  if(error||!data)fail('No se pudo consultar el aviso.',503);
  return {data:{acknowledged:hasAck(data.feedback),academyPending:!hasAck(data.academy)},error:null};
 }
 if(body.operation==='claim_academy'){
  // The primary key decides which tab/device may display the invitation.
  const {error}=await db.from(ACADEMY).insert({gestor_id:actor.id});
  if(error&&error.code!=='23505')fail('No se pudo reservar el aviso de la Academia.',503);
  return {data:{claimed:!error},error:null};
 }
 const {error}=await db.from(TABLE).insert({gestor_id:actor.id});
 if(error&&error.code!=='23505')fail('No se pudo guardar la confirmación. Intenta de nuevo.',503);
 return {data:{acknowledged:true},error:null};
}
