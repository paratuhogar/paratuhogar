import { appendFileSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const targets = [
  ['catalogue', 'Sitespeed.io · Fichas visibles con fotos y precios', 'ms', 5000],
  ['score', 'Lighthouse · Rendimiento móvil', '/100', 85],
  ['lcp', 'Lighthouse · Elemento principal (LCP)', 'ms', 2500],
  ['cls', 'Lighthouse · Cambios de diseño (CLS)', '', 0.1],
  ['blocking', 'Lighthouse · Tiempo de bloqueo (TBT)', 'ms', 300],
  ['weight', 'Lighthouse · Transferencia', 'kB', 550]
];

function median(values, key) {
  if (values.length !== 3 || !values.every(value => Number.isFinite(value) && value >= 0)) {
    throw Error('Se necesitan tres mediciones válidas para '+key);
  }
  return values.sort((a,b) => a-b)[1];
}

function mark(marks, name) {
  const time = marks?.find(entry => entry.name === name)?.startTime;
  if (!Number.isFinite(time) || time <= 0) throw Error('No se detectó el catálogo en el perfil esperado ('+name+')');
  return time;
}

export function evaluate(sitespeed, lighthouse) {
  const catalogue = sitespeed.map(run => {
    const timings = run.timings;
    // CDP can return local headers immediately. A 58 kB document must still
    // take well over a second to transfer at 32 kB/s, even without contention.
    const nav = timings?.navigationTiming;
    if (!(nav?.responseEnd - nav?.requestStart >= 1000)) throw Error('Falta la limitación de red móvil');
    return mark(timings.userTimings?.marks, 'pth-catalogue-light');
  });
  const samples = lighthouse.map(report => {
    if (report.runtimeError || report.configSettings?.formFactor !== 'mobile') throw Error('Auditoría móvil incompleta');
    const audits = report.audits;
    mark(audits['user-timings']?.details?.items, 'pth-catalogue');
    return {
      score:report.categories.performance.score ?? NaN,
      lcp:audits['largest-contentful-paint']?.numericValue,
      blocking:audits['total-blocking-time']?.numericValue,
      cls:audits['cumulative-layout-shift']?.numericValue,
      weight:audits['total-byte-weight']?.numericValue
    };
  });
  return targets.map(([key, label, unit, limit]) => {
    let value = median(key === 'catalogue' ? catalogue : samples.map(sample => sample[key]), key);
    if (key === 'score') value = Math.round(value * 100);
    if (key === 'weight') value /= 1000;
    const minimum = key === 'score';
    return {key, label, unit, value, limit, minimum, pass:minimum ? value >= limit : value <= limit};
  });
}

if (import.meta.main) {
  const dir = 'mobile-reports';
  const write = line => {
    console.log(line);
    if (process.env.GITHUB_STEP_SUMMARY) appendFileSync(process.env.GITHUB_STEP_SUMMARY, line+'\n');
  };
  write('## Velocidad móvil · '+(process.env.AUDIT_SHA?.slice(0, 10) || 'local'));
  write('Medianas de tres cargas por perfil con 134 productos de prueba. Sitespeed.io usa 256 kb/s y 450 ms de latencia. Lighthouse usa su perfil móvil estándar.\n');
  try {
    const load = file => JSON.parse(readFileSync(join(dir, file), 'utf8'));
    const files = readdirSync(dir, {recursive:true});
    const sitespeed = files.filter(file => /\/browsertime\.run-\d+\.json$/.test(file)).map(load);
    const lighthouse = [1,2,3].map(i => load('lighthouse-'+i+'.report.json'));
    const results = evaluate(sitespeed, lighthouse);
    writeFileSync(join(dir, 'resumen.json'), JSON.stringify({revision:process.env.AUDIT_SHA, results}, null, 2));
    write('| Indicador | Mediana | Objetivo | Estado |\n|---|---:|---:|---|');
    const format = number => number.toLocaleString('es-ES', {maximumFractionDigits:3});
    for (const {label,unit,value,limit,minimum,pass} of results) {
      write('| '+label+' | '+format(value)+' '+unit+' | '+(minimum?'≥ ':'≤ ')+format(limit)+' '+unit+' | '+(pass?'OK':'Revisar')+' |');
      if (!pass) {
        console.error('::error::'+label+' fuera del objetivo ('+format(value)+' '+unit+')');
        process.exitCode = 1;
      }
    }
    write('\nLos informes HTML y los datos de cada carga están en el archivo adjunto a esta ejecución.');
  } catch(error) {
    write('**Medición incompleta.** '+error.message);
    process.exitCode = 1;
  }
}
