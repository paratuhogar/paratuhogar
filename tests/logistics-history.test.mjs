import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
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
