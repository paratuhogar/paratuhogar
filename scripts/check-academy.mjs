import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { existsSync, readFileSync, writeFileSync, readdirSync } from 'node:fs';
import { homedir } from 'node:os';
import { join, relative, sep } from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { groups, lessons } from '../js/academy-lessons.mjs';
import { clipNames,clipOwner } from '../js/academy-tools.mjs';
import { checkGuideRelease } from './check-guide-release.cjs';

const root = fileURLToPath(new URL('../', import.meta.url));
const ledger = 'docs/guia-gestores/revision-academia.json';
const manifest = 'guias/gestores.json';
const generator = 'scripts/build-academy.py';
const file = 'guias/guia-gestores.pdf';
const hash = bytes => createHash('sha256').update(bytes).digest('hex');
const fingerprint = path => hash(readFileSync(root + path));
const read = path => JSON.parse(readFileSync(root + path));
const write = (path,value) => writeFileSync(root + path, JSON.stringify(value,null,2) + '\n');
const ids = new Set(lessons.map(l => l.id));
const sourceHash = () => fingerprint('js/academy-lessons.mjs');

export function validate() {
  assert.equal(ids.size, lessons.length, 'Hay guías repetidas');
  assert.ok(lessons.length && groups.every(g => lessons.some(l => l.group === g)));
  const nonempty = s => typeof s === 'string' && s.trim();
  for (const {id,group,title,icon,keywords,steps,quiz,requires} of lessons) {
    assert.match(id, /^[a-z][a-z0-9-]+$/);
    assert.ok(groups.includes(group) && [title,icon,keywords].every(nonempty),id);
    assert.ok(['','network','points','services'].includes(requires),id);
    assert.ok(steps.length >= 2 && steps.every(s => [2,3].includes(s.length) && s.every(nonempty)),id);
    assert.ok(quiz.length === 4 && quiz.every(nonempty) && quiz[1] !== quiz[2],id);
  }
}

function syncGuide(build) {
  const current = read(manifest);
  const lessonsSha256 = sourceHash(), generatorSha256 = fingerprint(generator);
  const stale = current.lessonsSha256 !== lessonsSha256 || current.generatorSha256 !== generatorSha256 ||
    !existsSync(root + file) || current.sha256 !== fingerprint(file);
  if (stale && build && current.published === true && current.status === 'final') {
    const updatedAt = new Date().toISOString().slice(0,10);
    const n = current.updatedAt === updatedAt ? Number(current.revision.split('.')[1])+1 : 1;
    const revision = updatedAt + '.' + n;
    const python = homedir() + '/.cache/codex-runtimes/codex-primary-runtime/dependencies/python/bin/python3';
    const result = spawnSync(process.env.PTH_ACADEMY_PYTHON || (existsSync(python) ? python : 'python3'), [root + generator], {
      input: JSON.stringify({updatedAt,revision,lessonsSha256,lessons}),maxBuffer:5000000
    });
    if (result.error) throw result.error;
    if (result.status !== 0) throw Error(result.stderr.toString());
    const pdf = result.stdout;
    assert.ok(pdf.toString('ascii',0,5)==='%PDF-' && pdf.includes(lessonsSha256) && pdf.includes('%%EOF'));
    writeFileSync(root + file,pdf);
    write(manifest,{...current,updatedAt,revision,bytes:pdf.length,sha256:hash(pdf),lessonsSha256,generatorSha256});
  }
  const release = checkGuideRelease(root);
  if (!release.published) return;
  const info = read(manifest);
  assert.ok(info.lessonsSha256 === lessonsSha256 && info.generatorSha256 === generatorSha256 &&
    readFileSync(root + file).includes(lessonsSha256), 'El PDF está desactualizado. Ejecuta npm run academy:build');
  console.log('PDF',release.revision,release.bytes,'bytes');
}

// Keep the last edit date of each guide. Never treat a rebuild as a new release.
function syncInteractive(build){
  const before=read(manifest),clips=read('assets/academia/clips.json');
  assert.deepEqual(Object.keys(clips).sort(),Object.keys(clipNames).sort());
  const refs=read('docs/guia-gestores/visual-academia.json');
  assert.deepEqual(Object.keys(refs).sort(),Object.keys(clips).sort());
  let total=0;
  for(const [key,clip] of Object.entries(clips)){
    assert.ok(ids.has(clipOwner(key)),key);
    const ref=refs[key];
    assert.ok(ref.hash===clip.hash&&ref.layout===JSON.stringify(clip.steps.map(s=>s.rect))&&ref.grids.length===clip.steps.length,
      key+' · Revisa las referencias de vídeo y vuelve a generar la edición con --publish-local');
    const bytes=readFileSync(root+'assets/academia/'+key+'.mp4');
    assert.ok(clip.bytes===bytes.length&&clip.hash===hash(bytes).slice(0,16)&&clip.bytes<225000,key);
    total+=bytes.length;
    assert.ok(clip.steps.length>0&&clip.steps.length<=5);
    for(const {caption,rect:[x,y,w,h]} of clip.steps){
      assert.ok(caption&&x>=0&&y>=0&&w>0&&h>0&&x+w<=390&&y+h<=734,key);
    }
  }
  assert.ok(total<2000000,'Revisa el peso de los vídeos de la Academia');
  const today=new Date().toISOString().slice(0,10);
  const changes={};
  for(const lesson of lessons){
    const list=Object.entries(clips).filter(([k])=>clipOwner(k)===lesson.id);
    assert.ok(list.length,'Falta el vídeo de '+lesson.id);
    const signature=hash(JSON.stringify([lesson,list])).slice(0,16);
    const previous=before.changes?.[lesson.id];
    changes[lesson.id]=previous?.signature===signature?previous:{signature,date:today};
  }
  if(build)write(manifest,{...before,clips,changes});
  else {
    assert.ok(JSON.stringify(before.clips)===JSON.stringify(clips),'Regenera la lista de vídeos con npm run academy:build');
    assert.ok(JSON.stringify(before.changes)===JSON.stringify(changes),'Regenera Novedades con npm run academy:build');
  }
}

// Sources are checked independently of PDF generation. A rebuild never signs off on a changed flow.
const rules = [
  [/sales-desk|repeat-order/, 'cartera gestion historial pedido comisiones seguimiento'],
  [/campaigns|sales-hub|studio-(collection|workspace|editor)/, 'campanas studio resultados'],
  [/^(index\.html|js\/storefront\.js|(js|css)\/gestor-order\.(js|css))$/, 'inicio buscar tienda oferta entrega comparar difusion pedido servicios conexion'],
  [/gestor-panel|gestor-guide|work-welcome|work-navigation|work-support|admin-work-view/, 'inicio tienda historial garantia comisiones precios puntos equipo ranking ayuda'],
  [/ranking/, 'ranking'],
  [/rewards|seller-push/, 'puntos actividad resultados equipo studio'],
  [/gestor-results|gestor-panel|^index\.html$|^js\/storefront\.js$/, 'resultados ranking historial comisiones'],
  [/service-worker|offline|pending-checkout|low-connectivity|pwa\.js/, 'conexion pedido'],
  [/service-|servicios/, 'servicios'],
  [/studio|quick-story/, 'studio oferta'],
  [/checkout|order-|seguimiento|seller-price|commission-|coupons?|points-|customer-bindings/, 'pedido entrega historial garantia precios comisiones puntos'],
  [/subgestor|team-|team\.mjs|recuperar-equipo|gestor-invitation|gestor-registration|sistema-escuadron/, 'equipo'],
  [/feedback|seller-idea/, 'ayuda'],
  [/aftercare/, 'seguimiento comisiones tienda garantia'],
  [/followup/, 'seguimiento'],
  [/shop-flow|seller-tools|sales-tools/, 'pedido comparar entrega difusion'],
  [/sales-|affiliate|shop-|seller-|short-links|personal-qr|public-name|storefront-extras/, 'tienda oferta cotizar cliente seguimiento'],
  [/catalog|product-|offer-settings|mini-photos|restock/, 'buscar cliente oferta difusion'],
  [/secure-data\/(handler|policy|index)|js\/secure-data/, 'pedido servicios comisiones puntos equipo'],
  [/internal-assets|system-events|gestores\.html|work-welcome|public-home|theme|night|radar-riesgos|gestor-questionnaire|notifications|announcement/, 'inicio ayuda']
];
export function affected(path) {
  return [...new Set(rules.filter(([pattern]) => pattern.test(path)).flatMap(([,ids]) => ids.split(' ')))];
}
export function snapshot() {
  const files = [];
  for (const dir of ['', 'js/', 'css/', 'supabase/functions/secure-data/']) {
    for (const d of readdirSync(root+dir,{withFileTypes:true,recursive:!!dir})) {
      if (!d.isFile()) continue;
      const path = relative(root,join(d.parentPath,d.name)).split(sep).join('/');
      if (!/\.(html|m?js|ts|css)$/.test(path)) continue;
      if (/^(js\/(vendor\/|academy(-lessons)?\.mjs$|image-variants\.js)|css\/(academy|work-support|storefront-support)\.css$)|\.min\.(js|css)$/.test(path)) continue;
      files.push(path);
    }
  }
  return Object.fromEntries(files.sort().map(path => [path,
    /^(js|css)\/(admin-(?!work-view)|stats-|google-measurement)|^admin-stats\.js$|^estadisticas\.html$/.test(path)
      ? 'fuera del panel de ventas' : fingerprint(path)
  ]));
}
export function differences(previous,current) {
  return [...new Set([...Object.keys(current),...Object.keys(previous)])]
    .filter(path=>current[path]!==previous[path]);
}
function review(args) {
  const previous = existsSync(root+ledger) ? read(ledger) : {};
  const now = snapshot();
  const diffs = differences(previous,now);
  if (args[0] === '--review') {
    assert.ok(args.length > 1,'Indica los archivos que ya revisaste');
    for (const path of args.slice(1)) {
      assert.ok(diffs.includes(path),'No hay cambios por revisar en '+path);
      if (now[path]) previous[path]=now[path];
      else delete previous[path];
    }
    write(ledger,Object.fromEntries(Object.keys(previous).sort().map(k=>[k,previous[k]])));
  }
  const pending = differences(previous,now);
  for (const path of pending) console.error(path,'→',affected(path).join(', ') || 'Comprueba si afecta al gestor o requiere otra guía');
  if (pending.length) throw Error('Revisa la Academia y registra los archivos comprobados con npm run academy:review -- <archivos>');
  console.log('Academia verificada.',lessons.length,'guías y',Object.keys(now).length,'archivos.');
}

if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url) {
  try {
    validate();
    const args=process.argv.slice(2);
    syncGuide(args[0]==='--build');
    syncInteractive(args[0]==='--build');
    review(args);
  } catch (e) { console.error(e.message); process.exitCode=1; }
}
