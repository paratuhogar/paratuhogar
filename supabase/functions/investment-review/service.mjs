import {editPlan, panelData, guestIndex, PanelError} from './panel.mjs';
import {conflict} from './ledger.mjs';
import {renderReview,renderGuest} from './render.mjs';

export function investmentService(seed,assets,storage,read){
  const snapshot=async plan=>{try{return await read(plan);}catch{return null;}};
  return {
    async open(viewer){
      const {plan,revision,created_at}=await storage.load(seed);
      const live=await snapshot(plan);
      const now=new Date();
      return {documentHTML:renderReview(plan,assets,viewer,live,now,created_at),
        panel:panelData(plan,revision,live,now)};
    },
    async guest(code){
      const {plan}=await storage.load(seed);
      const i=await guestIndex(plan,code,new Date());
      if(i<0)return null;
      const limited={...plan,lots:plan.lots.filter(l=>l.funds[i]>0)};
      const live=await snapshot(limited);
      const ttl=Math.min(900000,plan.access[i].until-Date.now());
      if(ttl<=0)return null;
      return {ttl,documentHTML:renderGuest(limited,assets,i,live)};
    },
    async apply(actor,body,expires){
      if(body.op==='search')return {matches:await storage.search(body.text)};
      const {plan,revision}=await storage.load(seed);
      if(body.revision!==revision)throw conflict();
      const addWeb=body.op==='product' && body.item===-1 && body.webId;
      const selected=addWeb?await storage.get(body.webId):null;
      const live=['product','retail'].includes(body.op)?await snapshot(plan):null;
      const result=await editPlan(plan,body,live,new Date(),selected);
      if(addWeb){
        const updated=await snapshot(result.plan);
        if(!updated)throw new PanelError('No se pudo comprobar el catálogo y los pedidos.',503);
        const item=panelData(result.plan,revision,updated,new Date()).lots.at(body.lot).items.at(-1);
        if(item.flagged||item.free<0)throw new PanelError('Revisa la fecha y el total del lote. Hay pedidos que no se pueden asignar.');
      }
      if(Date.now()>=expires)throw new PanelError('Vuelve a iniciar sesión.',401);
      await storage.save(revision,result.plan,actor,body.op);
      return {revision:revision+1,code:result.code};
    }
  };
}
