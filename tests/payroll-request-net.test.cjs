const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),vm=require('node:vm');
const master=fs.readFileSync(__dirname+'/../master.html','utf8');
const storefront=fs.readFileSync(__dirname+'/../js/storefront.js','utf8');
function fn(source,name){const match=source.match(new RegExp('(?:async )?function '+name+'\\([^]*?\\n\\}'));assert.ok(match,'Function '+name+' exists');return match[0];}
test('el neto de Bóveda resta los dos tipos de descuento y conserva un pago cerrado',()=>{
 const c=vm.createContext({});vm.runInContext(fn(master,'getVaultPayoutAdvance')+'\n'+fn(master,'getVaultPayoutRemaining'),c);
 assert.equal(c.getVaultPayoutRemaining({importe_usd:41,adelantado_usd:5,descuento_nomina_usd:10}),26);
 assert.equal(c.getVaultPayoutRemaining({importe_usd:41,adelantado_usd:5,descuento_nomina_usd:10,neto_pagado_usd:26,estado:'pagado'}),26);
 assert.equal(c.getVaultPayoutRemaining({importe_usd:5,adelantado_usd:0,descuento_nomina_usd:20}),0);
});
test('Beatriz ve el neto y el motivo, no el bruto como importe por pagar',async()=>{
 const elements={'payout-admin-list':{innerHTML:''},'payout-admin-summary':{innerHTML:''}};
 const c=vm.createContext({document:{getElementById:id=>elements[id]},window:{currentUserData:{id:'admin',password:'test'}},isBeatrizPayoutAdmin:()=>true,gestorSafeText:v=>String(v??'').replace(/</g,'&lt;'),Date,Number,
 supabaseClient:{rpc:async()=>({data:[{id:'request',gestor_nombre:'Gestora',importe_usd:41,descuento_nomina_usd:10,adelantado_usd:0,motivo_descuento_nomina:'Descuento <acordado>',estado:'pendiente',creado_en:'2026-01-01',fecha_pago_prevista:'2026-01-02'}],error:null})}});
 for(const name of ['getPayoutRequestNet','loadBeatrizPayoutRequests']){const match=storefront.match(new RegExp('(?:async )?function '+name+'\\([^]*?\\n\\}'));if(match)vm.runInContext(match[0],c);}
 await c.loadBeatrizPayoutRequests();assert.match(elements['payout-admin-list'].innerHTML,/Neto[^]*31\.00/);assert.match(elements['payout-admin-list'].innerHTML,/Descuento[^]*10\.00/);assert.match(elements['payout-admin-list'].innerHTML,/Descuento &lt;acordado>/);assert.match(elements['payout-admin-summary'].innerHTML,/31\.00/);
});
test('una nómina cubierta por descuentos se puede liquidar con neto cero',async()=>{
 const elements={};for(const id of ['list-nomina','wallet-gestor','total-global-nomina','list-nomina-pagados'])elements[id]={innerHTML:'',innerText:''};
 const orders=[{id:'order',gestor:'Gestora',comision_total:5,producto:'Colchón',orden_dia:'TEST-1'}],caja=[{gestor:'Gestora',tipo:'Multa',monto:10,aplicado_usd:0,nota:'Motivo'}];
 const c=vm.createContext({document:{getElementById:id=>elements[id]},session:{data:{id:'admin',password:'test'}},console,loadPaidPayoutHistory:async()=>{},supabaseClient:{from:table=>{const query={select(){return query},eq(){return query},or(){return query},then(resolve){resolve({data:table==='pedidos'?orders:caja,error:null})}};return query;},rpc:async()=>({data:[],error:null})}});
 for(const name of ['vaultSafeText','loadNomina'])vm.runInContext(fn(master,name),c);
 await c.loadNomina();assert.match(elements['list-nomina'].innerHTML,/LIQUIDAR SIN EFECTIVO/);assert.match(elements['list-nomina'].innerHTML,/liquidarGestor\('Gestora', 'order', 0\)/);
});
test('el resumen no cuenta dos veces una comisión pagada que también tiene solicitud',()=>{
 const c=vm.createContext({myOrdersData:[{id:'order',estado:'Entregado',pago_gestor:'Pagado',comision_total:41}],commissionPayoutRequests:[{estado:'pagado',importe_usd:41,neto_pagado_usd:31}],commissionReservedOrderIds:new Set(),commissionPayoutDetailsLoaded:true,window:{currentUserData:{}}});
 for(const name of ['getOrderCommission','isCommissionPaid','getCommissionCenterData'])vm.runInContext(fn(storefront,name),c);
 assert.equal(c.getCommissionCenterData().paidTotal,41);
});
