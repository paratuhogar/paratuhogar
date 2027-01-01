import {compare,compareControl,signature} from '../scripts/academy-visual.cjs';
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
    for(const name of ['scripts/check-academy.mjs','docs/guia-gestores/visual-academia.json','scripts/build-academy.py','scripts/check-guide-release.cjs',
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
 assert.equal(answer('¿Cómo comparar canales en Revolico?',lessons).guide.id,'campanas');
 assert.equal(answer('¿Cómo comparto mi tienda?',lessons).guide.id,'tienda');
 assert.equal(answer('Quiero instalar un split',lessons.filter(g=>!g.requires)),null);
 assert.equal(answer('¿Cómo solicito un servicio solar?',lessons).guide.id,'servicios');
 assert.equal(answer('¿Qué me conviene vender?',lessons).guide.id,'resultados');
 assert.equal(answer('¿Qué producto me deja más comisión?',lessons).index,3);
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
 for(const file of ['academy','academy-tools','academy-admin','academy-tours','academy-lessons','academy-learning','academy-certificate']){
  const src=readFileSync('js/'+file+'.mjs','utf8');
  assert.doesNotMatch(src,/\.supabase\.co|\/functions\/v1|sendBeacon|localStorage\.clear\(/);
 }
});

import {pathway,stages,grade,examQuestions,recommend,solutions} from '../js/academy-learning.mjs';
import {videoIds} from '../js/academy-tools.mjs';
test('Cada guía tiene vídeo y cada solución lleva a un paso válido y autorizado',()=>{
 const {clips}=JSON.parse(readFileSync('guias/gestores.json'));
 for(const g of lessons)assert.ok(videoIds(clips,g.id).length,g.id);
 const all=solutions(lessons);
 assert.equal(all.length,23);
 for(const query of ['¿Dónde puedo ver mis puntos?', 'Mis puntos', 'Saldo de puntos']){
  const result=answer(query,lessons);
  assert.equal(result.guide.id,'puntos');
  assert.equal(result.index,0);
  assert.match(result.guide.steps[0][1],/Inicio.*Mis puntos.*junto a Saldo/);
 }
 assert.equal(answer('Me faltan puntos',lessons).guide.id,'actividad');
 assert.deepEqual(all.filter(([id])=>id==='puntos').map(([,i])=>i).sort(),[0,1,2,4]);
 assert.equal(answer('¿Cómo reservar premio?',lessons).index,4);
 assert.deepEqual(pathway(lessons).flatMap(s=>s.items.map(g=>g.id)),stages.flatMap(s=>s[2]));
 const permitted=lessons.filter(g=>!g.requires);
 assert.ok(solutions(permitted).every(([id,i])=>permitted.find(g=>g.id===id)?.steps[i]));
 assert.ok(!solutions(permitted).some(([id])=>['equipo','puntos','servicios'].includes(id)));
});

test('El examen admite el 80 %, respeta los permisos y exige contestar todas las preguntas',()=>{
 const eligible=lessons.filter(g=>!g.requires).slice(0,10);
 const questions=examQuestions(eligible);
 assert.deepEqual(new Set(questions.map(q=>q.guide)),new Set(eligible));
 const answers=questions.map(({guide,options})=>options.indexOf(guide.quiz[1]));
 assert.equal(grade(questions,answers).score,100);
 assert.throws(()=>grade(questions,answers.slice(1)));
 answers[0]^=1;answers[1]^=1;
 assert.deepEqual(grade(questions,answers),{hits:8,total:10,score:80,passed:true,missed:questions.slice(0,2).map(q=>q.guide.id)});
 answers[2]^=1;
 assert.equal(grade(questions,answers).passed,false);
});

test('Para ti prioriza la práctica pendiente, los fallos y las revisiones sin mostrar temas de otro perfil',()=>{
 const core=lessons.filter(g=>!g.requires),version=()=> 'actual';
 const record={items:{inicio:{version:'actual',done:true},pedido:{version:'actual',index:2},oferta:{version:'anterior',done:true}},review:{equipo:'actual',ayuda:'actual'},last:'pedido'};
 assert.deepEqual(recommend(core,record,version).map(x=>x.guide.id),['pedido','ayuda','oferta','tienda']);
 const items=Object.fromEntries(core.map(g=>[g.id,{version:'actual',done:true}]));
 assert.deepEqual(recommend(core,{items},version),[]);
 assert.equal(recommend(core,{items,review:{ayuda:'actual'}},version)[0].guide.id,'ayuda');
});

test('La revisión detecta controles desplazados y cambios de aspecto sin avisar por ruido de compresión',()=>{
 const rect=[20,30,140,56],image=Buffer.alloc(390*734*3,220);
 const ref=signature(image,3,rect);
 const stale=(r=rect)=>compare(rect,r,ref,signature(image,3,r)).stale;
 assert.equal(stale(),false);
 image.fill(218);
 assert.equal(stale([21,31,140,56]),false);
 assert.equal(stale([20,55,140,56]),true);
 for(let y=30;y<86;y++)image.fill(15,(y*390+20)*3,(y*390+160)*3);
 assert.equal(stale(),true);
 image.fill(220).fill(35,0,390*170*3);
 assert.equal(stale(),true);
});

test('La segunda medición distingue el puntero del control y conserva la comparación de la pantalla',()=>{
 const rect=[271,344,53,46],image=Buffer.alloc(390*734*3,14);
 const control=signature(image,3,rect);
 for(let y=378;y<390;y++)image.fill(245,(y*390+303)*3,(y*390+321)*3);
 const reference=signature(image,3,rect);
 assert.ok(compare(rect,rect,reference,control).stale);
 assert.equal(compareControl(reference,control,rect,rect).stale,false);
 assert.ok(compareControl(reference,control,rect,[295,344,53,46]).stale);
 image.fill(14);
 for(let y=344;y<390;y++)image.fill(225,(y*390+271)*3,(y*390+324)*3);
 assert.ok(compareControl(reference,signature(image,3,rect),rect,rect).stale);
 image.fill(14).fill(225,0,390*185*3);
 assert.ok(compareControl(reference,signature(image,3,rect),rect,rect).stale);
});

test('La ayuda dirige a la factura del pedido incluso con el nombre anterior',()=>{
 for(const q of ['Descargar factura','compartir prefactura','reenviar comprobante']){
   const result=answer(q,lessons);
   assert.equal(result.guide.id,'historial');
   assert.equal(result.index,2);
   assert.match(result.guide.steps[result.index][1],/la factura/);
   assert.doesNotMatch(JSON.stringify(result.guide),/prefactura/i);
 }
});
