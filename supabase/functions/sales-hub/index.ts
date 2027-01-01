import { createClient } from 'npm:@supabase/supabase-js@2.57.4';
import { createHandler } from './handler.mjs';
import { privatePhotos } from './media.mjs';
const base=Deno.env.get('SUPABASE_URL')!;
const service=createClient(base,Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!,{auth:{persistSession:false,autoRefreshToken:false}});
async function session(authorization:string){
 if(!authorization)return null;
 const res=await fetch(base+'/functions/v1/secure-data',{method:'POST',redirect:'error',signal:AbortSignal.timeout(7000),
  headers:{authorization,apikey:Deno.env.get('SUPABASE_ANON_KEY')!,'content-type':'application/json'},body:'{"action":"session"}'});
 return res.ok?(await res.json()).data?.profile?.id:null;
}
async function call(p_actor:string|null,args:{op:string,campaign?:string}){
 const rpc=args.op.startsWith('desk-')||args.op==='reason'?'pth_sales_desk':
  args.op.startsWith('campaign-')?'pth_campaign':args.campaign==='posventa'?'pth_aftercare_visit':
  ['ticket','status','daily','goals','follow'].includes(args.op)?'pth_shop_plus':'pth_shop_action';
 const {data,error}=await service.rpc(rpc,{p_actor,args});
 if(error)throw error;
 return data;
}
const images=privatePhotos(service.storage);
const encoder=new TextEncoder();
const signingKey=crypto.subtle.importKey('raw',encoder.encode(Deno.env.get('SHOP_RATE_SECRET')||Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!),{name:'HMAC',hash:'SHA-256'},false,['sign']);
async function rateKey(req:Request,op:string){
 const ip=req.headers.get('cf-connecting-ip')||req.headers.get('x-real-ip')||req.headers.get('x-forwarded-for')?.split(',')[0]?.trim()||'shared';
 const bytes=await crypto.subtle.sign('HMAC',await signingKey,encoder.encode(['shop-rate-v1',op,ip,new Date().toISOString().slice(0,10)].join('|')));
 return Array.from(new Uint8Array(bytes),n=>n.toString(16).padStart(2,'0')).join('');
}
Deno.serve(createHandler({session,call,images,rateKey}));
