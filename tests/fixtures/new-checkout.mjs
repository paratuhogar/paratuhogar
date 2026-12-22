import assert from 'node:assert/strict';
import {createHandler,hash} from '../../supabase/functions/secure-data/handler.mjs';
const secret='synthetic-only-signing-material-not-a-production-secret';
export async function fixture({ciRequiredFrom,houseNumberRequiredFrom,serverNow=()=>Date.now(),couponsEnabled=false}={}){
 const actor={id:'actor-a',nombre:'Shared Seller',rol:'gestor',estado:'activo',password:'synthetic-only',parent_id:null},token='a'.repeat(64),trace=[];
 const historical={id:'historical-order',gestor:actor.nombre,proveedor:'A',cliente:'Historical private name',telefono:'old private phone',total:999,comision_total:37,pago_gestor:'Pagado',estado:'Entregado',fecha:'2025-01-01',submission_token:'legacy-key'};
 const rows={gestores:[actor,{...actor,id:'same-name-other'}],pth_secure_sessions:[{token_hash:await hash(token),gestor_id:actor.id,credential_hash:await hash(actor.password),expires_at:'2099-01-01'}],productos:[{id:'pA',nombre:'Equipo A',precio:100,comision:10,precio_flexible:'NO',proveedor:'A',disponible:'SI',garantia:'1 año','tamaño_envio':'Pequeño'},{id:'pB',nombre:'Equipo B',precio:200,comision:20,precio_flexible:'NO',proveedor:'B',disponible:'SI',garantia:'1 año','tamaño_envio':'Pequeño'}],precios_personalizados:[],pedidos:[structuredClone(historical)],pedidos_subgestores:[],tarifas_mensajeria:[{municipio:'Centro Habana',localidad:'Centro',precio_pequeno:6,precio_grande:10}]};
 let writes=0,drop=false,failInsert=false,beforeExpressInsert;
 class Query{
  constructor(table){this.table=table;this.filters=[];this.op='select';this.single=false;this.returning=false;this.columns='*';}
  lt(c,v){this.filters.push(r=>r[c]<v);return this;}
  or(value){
   assert.equal(value,'pago_gestor.is.null,pago_gestor.neq.Pagado');
   this.filters.push(r=>r.pago_gestor!=='Pagado');return this;
  }
  ilike(c,v){
   assert.equal(c,'orden_dia');
   const pattern=v.toUpperCase();
   this.filters.push(r=>pattern.startsWith('%')?String(r[c]).toUpperCase().endsWith(pattern.slice(1)):String(r[c]).toUpperCase()===pattern);
   return this;
  }
  select(columns='*'){this.returning=true;this.columns=columns;return this;}eq(c,v){this.filters.push(r=>r[c]===v);return this;}gt(c,v){this.filters.push(r=>r[c]>v);return this;}gte(c,v){this.filters.push(r=>r[c]>=v);return this;}in(c,v){this.filters.push(r=>v.includes(r[c]));return this;}order(){return this;}range(from,to){this.bounds=[from,to+1];return this;}limit(n){if(this.table==='pedidos')this.bounds=[0,n];return this;}maybeSingle(){this.single=true;return this;}
  insert(values){this.op='insert';this.values=values;return this;}
  update(values){assert.ok(values&&typeof values==='object'&&!Array.isArray(values));this.op='update';this.values=structuredClone(values);this.returning=false;return this;}
  then(resolve,reject){return Promise.resolve().then(()=>{
   trace.push({table:this.table,op:this.op});
   if(this.op==='insert'){
    if(['pth_academy_announcement_ack','pth_feedback_announcement_ack'].includes(this.table)){
     const acks=rows[this.table]??=[];
     if(acks.some(r=>r.gestor_id===this.values.gestor_id))return {error:{code:'23505'}};
     acks.push(structuredClone(this.values));return {error:null};
    }
    if(this.table==='pth_secure_sessions'&&!Array.isArray(this.values)){rows[this.table].push(structuredClone(this.values));return {data:null,error:null};}
    assert.equal(Array.isArray(this.values),true);const existing=rows[this.table];
    if(this.values.some(v=>existing.some(r=>r.id===v.id||r.submission_token===v.submission_token&&r.proveedor===v.proveedor)))return {data:null,error:{code:'23505'}};
    if(failInsert)return {data:null,error:{code:'synthetic-failure'}};
    writes++;const saved=this.values.map(v=>({...structuredClone(v),fecha:new Date().toISOString(),created_at:new Date().toISOString()}));existing.push(...saved);
    if(drop)return {data:null,error:{code:'synthetic-response-loss'}};
    return {data:saved,error:null};
   }
   const data=(rows[this.table]||[]).filter(r=>this.filters.every(f=>f(r)));
   if(this.table==='gestores'&&this.columns.startsWith('feedback:pth_feedback_announcement_ack(')){
    const ack=table=>rows[table]?.find(r=>r.gestor_id===data[0]?.id)??null;
    return {data:data.length?{feedback:ack('pth_feedback_announcement_ack'),academy:ack('pth_academy_announcement_ack')}:null,error:null};
   }
   if(this.op==='update'){
    for(const row of data)Object.assign(row,structuredClone(this.values));
    if(!this.returning)return {data:null,error:null};
    if(this.single&&data.length>1)return {data:null,error:{code:'PGRST116'}};
    const projected=data.map(row=>this.columns==='*'?structuredClone(row):Object.fromEntries(this.columns.split(',').map(column=>[column.trim(),structuredClone(row[column.trim()])])));
    return {data:this.single?projected[0]||null:projected,error:null};
   }
   if(this.single&&data.length>1)return{data:null,error:{code:'PGRST116'}};
   const page=this.bounds?data.slice(...this.bounds):data;
   return {data:this.single?page[0]||null:structuredClone(page),error:null};
  }).then(resolve,reject);}
 }
 const counters=new Map(),clocks=new Map();
 const db={from:t=>new Query(t),rpc:async(name,args)=>{
  if(name==='pth_profile_login')return {data:rows.gestores.filter(row=>row.password===args.p_password),error:null};
  if(name==='pth_checkout_clock'){
   trace.push({op:args.p_create?'clock-create':'select',name});
   if(args.p_create&&!clocks.has(args.p_nonce))clocks.set(args.p_nonce,serverNow());
   return clocks.has(args.p_nonce)?{data:{issuedAt:clocks.get(args.p_nonce),serverNow:serverNow()},error:null}:{data:null,error:{code:'P0001'}};
  }
  if(!['pth_insert_checkout','pth_insert_express_checkout'].includes(name))return {data:name==='pth_check_login_rate',error:null};
  if(name==='pth_insert_express_checkout'){
   beforeExpressInsert?.();
   if(!rows.tarifas_mensajeria.some(row=>Object.entries(args.p_tariff).every(([field,value])=>(row[field]??null)===value)))return {data:null,error:{code:'PT409'}};
  }
  trace.push({op:'rpc',name});
  assert.ok(['pedidos','pedidos_subgestores'].includes(args.p_table));
  assert.ok(Array.isArray(args.p_rows)&&args.p_rows.length>0);
  assert.ok(args.p_rows.every(r=>!Object.hasOwn(r,'orden_dia')&&!Object.hasOwn(r,'_checkout_prices')));
  const values=args.p_rows,existing=rows[args.p_table];
  const receipts=[...rows.pedidos,...rows.pedidos_subgestores].filter(r=>r.submission_token===values[0].submission_token);
  if(receipts.length)return {data:receipts,error:null};
  if(values.some(v=>[...rows.pedidos,...rows.pedidos_subgestores].some(r=>r.id===v.id)))return {data:null,error:{code:'P0001'}};
  if(failInsert)return {data:null,error:{code:'synthetic-failure'}};
  const saved=values.map(v=>{const n=(counters.get(v.proveedor)||0)+1;counters.set(v.proveedor,n);return {...structuredClone(v),orden_dia:v.proveedor+'-'+n,fecha:new Date().toISOString(),created_at:new Date().toISOString()};});
  writes++;existing.push(...saved);
  return drop?{data:null,error:{code:'synthetic-response-loss'}}:{data:saved,error:null};
 }};
 const handler=createHandler({db,checkoutSecret:secret,ciRequiredFrom,houseNumberRequiredFrom,couponsEnabled});
 const input=(provider,id)=>({gestor:actor.nombre,proveedor:provider,cliente:'Synthetic Customer',telefono:'synthetic-phone',ci:'none',direccion:'Synthetic address (Centro)',municipio:'Centro Habana',origen:'Manual (Panel)',orden_dia:provider+'00001',_lineas:[{producto_id:id,cantidad:1}]});
 const body={action:'checkout',table:'pedidos',inputs:[input('A','pA'),input('B','pB')],delivery:{pickup:false,municipio:'Centro Habana',localidad:'Centro'},intentId:'b'.repeat(64),intentCreatedAt:Date.now()};
 let lastStatus=200;
 const request=async(b,auth=token)=>{const response=await handler(new Request('https://example.test',{method:'POST',headers:auth?{Authorization:'Bearer '+auth}:{},body:JSON.stringify(b)}));lastStatus=response.status;return response.json();};
 const quote=()=>request({...body,operation:'quote'});
 const submit=q=>request({...body,operation:'submit',attempt:q.data.attempt,quote:q.data.quote});
 return {db,rows,trace,body,request,quote,submit,historical,get lastStatus(){return lastStatus;},get writes(){return writes;},set drop(value){drop=value;},set failInsert(value){failInsert=value;},set beforeExpressInsert(value){beforeExpressInsert=value;}};
}
