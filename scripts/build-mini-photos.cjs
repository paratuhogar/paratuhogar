// Run after the verified gallery refresh. Only previously published 360px
// derivatives are ever opened. No user URLs or original uploads are fetched.
const { readFileSync, mkdirSync, writeFileSync } = require('node:fs');
const { gzipSync } = require('node:zlib');
const sharp = require('sharp');
require('../js/public-catalog-api.js');
require('../js/mini-photos.js');
const out = 'img_productos/optimized/mini';

async function preview(path) {
  if (!/^\/img_productos\/optimized\/[0-9a-f]{16}-360\.webp$/.test(path)) throw Error('Ruta de foto no válida');
  for (const [size,quality] of [[144,60],[144,48],[128,42],[112,38],[96,34],[80,28]]) {
    const data = await sharp('.'+path).flatten({background:'#fff'})
      .resize(size,size,{fit:'inside',withoutEnlargement:true})
      .webp({quality,effort:6}).toBuffer();
    if (data.length <= 2200) return data.toString('base64');
  }
  throw Error('Miniatura fuera de presupuesto: '+path);
}

async function generate() {
  const rows = process.argv[2] ? JSON.parse(readFileSync(process.argv[2],'utf8')) : await PTHPublicCatalog.available();
  const text = readFileSync('js/image-variants.js','utf8');
  const variants = JSON.parse(text.match(/PTH_IMAGE_VARIANTS=Object.freeze\((.*)\);/)[1]);
  const names = [...new Set(rows.filter(p => p.disponible==='SI')
    .sort(PTHMiniPhotos.order).map(p => PTHMiniPhotos.key(p.thumbnail)).filter(name => variants[name]?.webp360))];
  if (!names.length) throw Error('Sin miniaturas verificadas');
  const pages = [{photos:Object.create(null),index:Object.create(null)}];
  // Keep the six newest first. Group the rest from oldest to newest so a new
  // arrival leaves existing pages intact. Always verify filenames on lookup.
  const remaining = names.slice(6).reverse();
  for (let i=0;i<remaining.length;i+=6) {
    const group = {photos:Object.create(null)};
    for (const name of remaining.slice(i,i+6)) {
      pages[0].index[name] = pages.length;
      group.photos[name] = await preview(variants[name].webp360);
    }
    pages.push(group);
  }
  for (const name of names.slice(0,6)) pages[0].photos[name] = await preview(variants[name].webp360);
  const files = pages.map(page => JSON.stringify(page)+'\n');
  const initial = gzipSync(files[0]).length;
  if (initial > 16*1024) throw Error('El primer grupo de miniaturas supera 16 KiB');
  mkdirSync(out,{recursive:true});
  files.forEach((file,i) => writeFileSync(out+'/'+i+'.json',file));
  console.log(names.length+' miniaturas en '+files.length+' grupos. Portada gzip: '+initial+' bytes.');
}
generate().catch(error => { console.error(error);process.exitCode=1; });
