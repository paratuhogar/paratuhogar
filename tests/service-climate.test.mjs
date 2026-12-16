import test from 'node:test';
import assert from 'node:assert/strict';
import {estimateFor,customerEstimate} from '../supabase/functions/secure-data/service-model.mjs';

const rates={install1:2000,remove1:1000,maintenance1:1500,diagnosis:500,repair:700,coldMaintenance:1200};
const client={municipality:'10 de octubre',locality:'Luyano'};
const zones=[{municipio:'Diez de Octubre',localidad:'Luyanó',daily:500}];
const quote=job=>estimateFor({service:'climate',tons:'1',quantity:'2',...job},rates,client,zones);

test('one visit per climate request, including multiple units and combined jobs',()=>{
  for(const [task,base] of Object.entries({install:4000,remove:2000,both:6000,maintenance:3000,diagnosis:1000,repair:1400})){
    const internal=quote({task});
    assert.equal(internal.total,base+500,task);
    assert.deepEqual(internal.lines.filter(l=>l.kind==='travel').map(l=>l.amount),[500]);
    const direct=customerEstimate(internal);
    assert.equal(direct.total,base+500);
    assert.equal(direct.lines.length,1);
    assert.equal(direct.lines[0].amount,direct.total);
    assert.doesNotMatch(JSON.stringify(direct),/travel|transporte|traslado/i);
    assert.deepEqual(customerEstimate(direct),direct);
  }
  assert.equal(quote({task:'maintenance',equipment:'fridge'}).total,2900);
});

test('a visit alone is never quoted as the whole job; delivery is independent',()=>{
  const pending=quote({task:'install',tons:'unknown'});
  assert.equal(pending.total,null);
  assert.equal(pending.lines.at(-1).amount,500);
  assert.equal(customerEstimate(pending).lines.length,0);
  assert.equal(estimateFor({service:'delivery',task:'freight'},{delivery:800},client,zones).total,800);
});

test('public solar total includes all days without a separate charge or duplicate item',()=>{
  const internal=estimateFor({service:'solar',task:'install',panels:'10',inverters:'1',power:'3'},
    {panel:3500,small:15000},client,zones);
  assert.equal(internal.schedule.days,3);
  const direct=customerEstimate(internal);
  assert.deepEqual(direct.lines.map(l=>l.amount),[51500]);
  assert.deepEqual(customerEstimate(direct),direct);
});
