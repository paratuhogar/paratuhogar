import test from 'node:test';
import assert from 'node:assert/strict';
import { evaluate } from './summary.mjs';

function sitespeed(startTime = 13000) {
  return {timings:{
    navigationTiming:{requestStart:1, responseEnd:5300},
    userTimings:{marks:[{name:'pth-catalogue-light', startTime}]}
  }};
}
function lighthouse(score = 0.94) {
  return {
    configSettings:{formFactor:'mobile'},
    categories:{performance:{score}},
    audits:{
      'user-timings':{details:{items:[{name:'pth-catalogue', startTime:330}]}},
      'total-blocking-time':{numericValue:60},
      'largest-contentful-paint':{numericValue:1800},
      'cumulative-layout-shift':{numericValue:0},
      'total-byte-weight':{numericValue:445000}
    }
  };
}
const samples = create => Array.from({length:3}, () => create());

test('una carga lenta aislada no distorsiona la mediana', () => {
  const rows = evaluate([sitespeed(13000),sitespeed(29000),sitespeed(12700)], samples(lighthouse));
  assert.equal(rows[0].value,13000);
  assert.equal(rows.length,6);
  assert.ok(rows.every(row => row.pass));
});

test('avisa tanto por demora como por una puntuación baja', () => {
  const rows = evaluate(samples(() => sitespeed(17000)), samples(() => lighthouse(0.82)));
  assert.deepEqual(rows.filter(row => !row.pass).map(row => row.key), ['catalogue','score']);
});

test('rechaza muestras incompletas, perfiles incorrectos y un catálogo vacío', () => {
  assert.throws(() => evaluate([sitespeed()], samples(lighthouse)), /tres/);
  const slow = samples(sitespeed);
  slow[2].timings.navigationTiming.responseEnd = 6;
  assert.throws(() => evaluate(slow, samples(lighthouse)), /limitación/);
  const normal = samples(lighthouse);
  normal[0].audits['user-timings'].details.items = [];
  assert.throws(() => evaluate(samples(sitespeed), normal), /catálogo/);
  assert.throws(() => evaluate(samples(sitespeed), samples(() => lighthouse(null))), /score/);
  assert.throws(() => evaluate(samples(() => sitespeed(0)),samples(lighthouse)), /catálogo/);
});
