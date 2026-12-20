import test from 'node:test';import assert from 'node:assert/strict';import vm from 'node:vm';import fs from 'node:fs';
import {rankingDTO} from '../supabase/functions/secure-data/ranking.mjs';import {summary,own} from './fixtures/ranking.mjs';
const window={addEventListener(){}};vm.runInNewContext(fs.readFileSync(new URL('../js/gestor-ranking.js',import.meta.url),'utf8'),{window,Intl,Date,Set,Map});
const rolling=()=>{const d=summary();d.period={kind:'created-delivered-30d',key:'2026-10-04',startDate:'2026-09-05',endDate:'2026-10-04',startAt:'2026-09-05T04:00:00Z',endAt:'2026-10-04T12:00:00Z',cacheUntil:'2026-10-05T04:00:00Z',timeZone:'America/Havana'};d.updatedAt=d.period.endAt;return d;};
test('DTO preserves creation-window identity and next midnight, rejects malformed criteria and bounds',()=>{
 const d=rolling();const dto=rankingDTO(d,own);assert.equal(dto.period.kind,'created-delivered-30d');assert.equal(dto.period.cacheUntil,'2026-10-05T04:00:00Z');
 for(const edit of [d=>d.period.kind='delivery-date-30d',d=>d.period.key='2026-10',d=>d.period.endAt='2026-10-05T12:00:00Z',d=>d.period.cacheUntil=d.period.endAt,d=>d.period.startDate='2026-09-06',d=>d.period.endDate='2026-10-05',d=>d.period.startAt='2026-09-05T12:00:00Z',d=>d.period.cacheUntil='2026-10-05T05:00:00Z']){const bad=rolling();edit(bad);assert.throws(()=>rankingDTO(bad,own));}
});
test('rolling-window drift and other sellers leaving cannot fabricate personal milestones',()=>{
 const make=(count,lifetime,rank,key='2026-10-04')=>{const d=rolling();d.period.key=key;Object.assign(d.self,{count,lifetimeCount:lifetime,rank});return d;};
 assert.equal(window.PTHRanking.milestoneEvents(make(2,6,4),make(2,6,1,'2026-10-05')).length,0);
 assert.equal(window.PTHRanking.milestoneEvents(make(2,6,4),make(2,6,1)).length,0);
 assert.equal(window.PTHRanking.milestoneEvents(make(2,6,4),make(3,7,1,'2026-10-05')).length,2);
 const events=window.PTHRanking.milestoneEvents(make(2,6,4),make(3,7,1));assert.equal(events[0].key,'created-delivered-30d-podium');assert.equal(events[1].key,'created-delivered-30d-leader');
 assert.equal(window.PTHRanking.milestoneEvents(make(0,0,null),make(1,1,1,'2026-10-05')).length,3);
});
test('Havana calendar validation accepts UTC microseconds even when Intl falls back to US date order',t=>{
 const Native=Intl.DateTimeFormat;
 t.mock.method(Intl,'DateTimeFormat',function(_,opts){return new Native('en-US',opts)});
 const d=rolling();
 d.period={kind:'created-delivered-30d',timeZone:'America/Havana',key:'2026-12-19',
  startDate:'2026-11-20',endDate:'2026-12-19',startAt:'2026-11-20T05:00:00+00:00',
  endAt:'2026-12-20T02:37:07.981106+00:00',cacheUntil:'2026-12-20T05:00:00+00:00'};
 d.updatedAt=d.period.endAt;
 assert.equal(rankingDTO(d,own).period.endDate,'2026-12-19');
 d.period.startAt='2026-11-20T04:00:00+00:00';
 assert.throws(()=>rankingDTO(d,own));
});
test('SQL and edge use the same Cuban midnight even with conflicting timezone databases',t=>{
 const d=rolling();
 d.period.havanaOffsets={start:-14400,current:-14400,next:-14400};
 const Native=Intl.DateTimeFormat;
 t.mock.method(Intl,'DateTimeFormat',function(_,opts){return new Native('en-US',{...opts,timeZone:'Etc/GMT+5'})});
 const dto=rankingDTO(d,own);
 assert.equal(dto.period.cacheUntil,d.period.cacheUntil);
 assert.equal('havanaOffsets' in dto.period,false);
 for(const edit of [
  p=>p.havanaOffsets=null,p=>p.havanaOffsets.next=-18000,p=>p.havanaOffsets.current=0,
  p=>p.havanaOffsets.start='-14400',p=>p.startAt='2026-09-05T04:00:01Z',p=>p.cacheUntil='2026-10-05T05:00:00Z'
 ]){
  const bad=structuredClone(d);edit(bad.period);assert.throws(()=>rankingDTO(bad,own),{status:503});
 }
});
export {rolling};
