// Opted-in referral visits only. Observe a rendered receipt, never wrap checkout or fetch.
export function start(slug,allowed,steps=null) {
 const visit=crypto.randomUUID(), seen=new Set(), since=Date.now();
 const endpoint='https://ljqwaovevfatkiigirhf.supabase.co/functions/v1/studio-insights';
 async function send(proofs=[]) {
  if(!allowed() || Date.now()-since>86400000)return false;
  try {
   const res=await fetch(endpoint,{method:'POST',headers:{'Content-Type':'application/json'},
    priority:'low',credentials:'omit',referrerPolicy:'no-referrer',keepalive:true,
    body:JSON.stringify({action:'event',slug,visit,proofs,...(steps?{steps:[...steps]}:{})}),signal:AbortSignal.timeout(8000)});
   return res.ok;
  } catch {return false;}
 }
 async function proof(reference) {
  const bytes=new TextEncoder().encode(visit+':'+reference);
  return Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)),b=>b.toString(16).padStart(2,'0')).join('');
 }
 async function scan() {
  if(!allowed())return;
  const entries=JSON.parse(localStorage.getItem('pth_checkout_confirmations_v1')||'[]');
  for(const entry of entries) {
   if(entry.owner!=='visitor'||!(entry.savedAt>=since)||!Array.isArray(entry.receipts))continue;
   const refs=entry.receipts.map(r=>r.reference).filter(r=>r&&!seen.has(r)).slice(0,30);
   if(!refs.length)continue;
   refs.forEach(r=>seen.add(r));
   if(!await send(await Promise.all(refs.map(proof))))refs.forEach(r=>seen.delete(r));
  }
 }
 const schedule=()=>setTimeout(()=>scan().catch(()=>{}),0);
 // The receipts panel is inserted beside the catalogue after confirmation.
 const parent=document.getElementById('sec-catalogo')?.parentElement;
 if(!parent||!allowed())return;
 const observer=new MutationObserver(mutations=>{
  for(const m of mutations){
   if(m.target.id==='pth-checkout-confirmations'||Array.from(m.addedNodes).some(n=>n.id==='pth-checkout-confirmations')){
    observe();schedule();break;
   }
  }
 });
 function observe(){
  observer.disconnect();observer.observe(parent,{childList:true});
  const panel=document.getElementById('pth-checkout-confirmations');
  if(panel)observer.observe(panel,{childList:true});
 }
 observe();
 window.addEventListener('online',schedule);
 window.addEventListener('pagehide',()=>{scan().catch(()=>{});});
 send();
 if(!steps)return;
 // Batch first occurrences only. A receipt also carries the latest milestones.
 let sent=steps.size,timer;
 const flush=()=>{
  clearTimeout(timer);timer=null;
  if(!allowed()||steps.size<=sent)return;
  sent=steps.size;send();
 };
 window.addEventListener('pagehide',flush);
 document.addEventListener('visibilitychange',()=>{if(document.hidden)flush()});
 return ()=>{if(!timer&&steps.size>sent)timer=setTimeout(flush,1100)};
}
