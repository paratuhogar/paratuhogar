import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import pages from '../js/admin-panel-data.js';
const source=fs.readFileSync(new URL('../js/storefront.js',import.meta.url),'utf8');
const dates=source.slice(source.indexOf('function logisticsBoundary('),source.indexOf('function useLogisticsDay('));
const boundary=vm.runInNewContext(dates+'\nlogisticsBoundary');
test('the same July date covers the entire Cuba day regardless of device timezone',()=>{
 assert.equal(boundary('2026-07-04'),'2026-07-04T04:00:00.000Z');
 assert.equal(boundary('2026-07-04',true),'2026-07-05T04:00:00.000Z');
 assert.equal(boundary('2026-12-31',true),'2027-01-01T05:00:00.000Z');
});
test('Cuba daylight saving includes the missing or repeated midnight exactly once',()=>{
 for(const [day,hours] of [['2026-03-08',23],['2026-11-01',25]]){
  assert.equal((Date.parse(boundary(day,true))-Date.parse(boundary(day)))/3600000,hours);
 }
});

test('history continues beyond the first thousand per seller and rejects partial balances',async()=>{
 const calls=[];
 let fail=false;
 const ctx={window:{PTHAdminData:pages,currentUserData:{},PTHSecureData:{token:()=> 'demo'}},
  supabaseClient:{from(table){
   return {
    select(){return this;},
    eq(field,name){assert.equal(field,'gestor');assert.equal(name,'Demo');return this;},
    order(){return this;},
    forSession(t){assert.equal(t,'demo');return this;},
    range(start,end){
     calls.push([table,start,end]);
     if(start&&fail)return {error:{message:'network'}};
     return {data:start?[{id:'old',comision_total:8}]:Array.from({length:1000},(_,id)=>({id,comision_total:0}))};
    }
   };
  }}};
 const history=vm.runInNewContext(source.slice(source.indexOf('async function readGestorOrders('),source.indexOf('async function loadReferralNotices('))+'\nreadGestorOrders',ctx);
 const rows=await history('Demo');
 assert.equal(rows.length,1001);
 assert.equal(rows.at(-1).comision_total,8);
 assert.deepEqual(calls,[['pedidos',0,999],['pedidos',1000,1999]]);
 fail=true;
 await assert.rejects(history('Demo'),/consultar los datos/);
});
