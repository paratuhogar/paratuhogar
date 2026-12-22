import {test} from 'node:test';
import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import {copyFileSync,mkdirSync,mkdtempSync,readFileSync,writeFileSync,rmSync} from 'node:fs';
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
        'js/academy-lessons.mjs','guias/gestores.json','guias/guia-gestores.pdf'])
      copyFileSync(name,join(root,name));
    writeFileSync(join(root,'js/service-ui.mjs'),'export const title="Nueva opción"');
    const result=run('--build');
    assert.notEqual(result.status,0);
    assert.match(result.stderr,/service-ui\.mjs.*servicios/);
    assert.equal(run('--review','js/service-ui.mjs').status,0);
    assert.equal(run().status,0);
    const file=join(root,'js/academy-lessons.mjs');
    writeFileSync(file,readFileSync(file,'utf8')+'\n// nueva edición\n');
    const stale=run();
    assert.notEqual(stale.status,0);
    assert.match(stale.stderr,/PDF está desactualizado/);
  } finally { rmSync(root,{recursive:true,force:true}); }
});
