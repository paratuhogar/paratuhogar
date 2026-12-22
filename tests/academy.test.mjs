import {test} from 'node:test';
import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import {cpSync,copyFileSync,mkdirSync,mkdtempSync,readFileSync,writeFileSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {affected,differences,snapshot,validate} from '../scripts/check-academy.mjs';
import {lessons} from '../js/academy-lessons.mjs';

test('Academia comparte el temario y detecta altas, modificaciones y bajas',()=>{
  validate();
  const previous=JSON.parse(readFileSync('docs/guia-gestores/revision-academia.json'));
  const current=snapshot();
  assert.deepEqual(differences(previous,current),[]);
  assert.ok(current['js/gestor-order.js']);
  assert.ok(current['supabase/functions/secure-data/service-model.mjs']);
  current['js/futura.mjs']='new';
  current['js/gestor-panel.js']='changed';
  delete current['js/service-ui.mjs'];
  assert.deepEqual(differences(previous,current).sort(),['js/futura.mjs','js/gestor-panel.js','js/service-ui.mjs']);
  assert.ok(affected('js/service-ui.mjs').includes('servicios'));
  for(const file of Object.keys(current))for(const key of affected(file))
    assert.ok(lessons.some(lesson=>key===lesson.id),file+' '+key);
});

test('Los cambios en las guías invalidan el PDF y una compilación no registra una revisión editorial',()=>{
  const root=mkdtempSync(join(tmpdir(),'pth-academy-'));
  const run=(...args)=>spawnSync(process.execPath,['scripts/check-academy.mjs',...args],{cwd:root,encoding:'utf8'});
  try {
    for(const dir of ['docs/guia-gestores','js','css','supabase/functions/secure-data','scripts','guias'])
      mkdirSync(join(root,dir),{recursive:true});
    for(const name of ['scripts/check-academy.mjs','scripts/build-academy.py','scripts/check-guide-release.cjs',
        'js/academy-lessons.mjs','js/academy-tools.mjs','guias/gestores.json','guias/guia-gestores.pdf'])
      copyFileSync(name,join(root,name));
    cpSync('assets/academia',join(root,'assets/academia'),{recursive:true});
    writeFileSync(join(root,'js/service-ui.mjs'),'export const title="Nueva opción"');
    const result=run('--build');
    assert.notEqual(result.status,0);
    assert.match(result.stderr,/service-ui\.mjs.*servicios/);
    assert.equal(run('--review','js/service-ui.mjs','js/academy-tools.mjs').status,0);
    assert.equal(run().status,0);
    const file=join(root,'js/academy-lessons.mjs');
    writeFileSync(file,readFileSync(file,'utf8')+'\n// nueva edición\n');
    const stale=run();
    assert.notEqual(stale.status,0);
    assert.match(stale.stderr,/PDF está desactualizado/);
  } finally { rmSync(root,{recursive:true,force:true}); }
});

import {answer,reportFile} from '../js/academy-tools.mjs';
import {parseReport} from '../js/academy-admin.mjs';
import {preview} from '../js/academy-tours.mjs';
test('Cada paso tiene una demostración y el asistente respeta los permisos',()=>{
 for(const lesson of lessons)lesson.steps.forEach((s,i)=>{
  const {place,rows}=preview(lesson,i);
  assert.ok(place&&rows.length===3&&rows.every(item=>typeof item==='string'&&item.length));
 });
 assert.equal(answer('¿Cómo cobro mis comisiones?',lessons).guide.id,'comisiones');
 assert.equal(answer('¿Cómo comparto mi tienda?',lessons).guide.id,'tienda');
 assert.equal(answer('Quiero instalar un split',lessons.filter(g=>!g.requires)),null);
 assert.equal(answer('¿Cómo solicito un servicio solar?',lessons).guide.id,'servicios');
 assert.equal(answer('abcdefxyz',lessons),null);
});
test('El informe voluntario solo contiene el avance declarado y no admite guías inventadas',async()=>{
 const ids=new Set(lessons.map(g=>g.id));
 const text=await reportFile(lessons,g=>g.id==='buscar','Demo').text();
 const report=parseReport(text,ids);
 assert.deepEqual(Object.keys(report).sort(),['date','guides','label']);
 assert.equal(report.guides.filter(([,value])=>value).length,1);
 assert.throws(()=>parseReport(text.replace('"buscar"','"desconocida"'),ids));
});
test('Los vídeos son locales y no se precargan ni se envía telemetría a Supabase',()=>{
 const worker=readFileSync('service-worker.js','utf8');
 assert.doesNotMatch(worker,/assets\/academia\/|\.mp4/);
 for(const file of ['academy','academy-tools','academy-admin','academy-tours','academy-lessons']){
  const src=readFileSync('js/'+file+'.mjs','utf8');
  assert.doesNotMatch(src,/\.supabase\.co|\/functions\/v1|sendBeacon|localStorage\.clear\(/);
 }
});
