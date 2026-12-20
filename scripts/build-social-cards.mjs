// Render the static sharing layout with Playwright. No network or customer data.
// node scripts/build-social-cards.mjs [--photos=../paratuhogar-fotos/img_productos]
import {chromium} from 'playwright';
import {existsSync, readFileSync, mkdirSync, writeFileSync} from 'node:fs';
import {join, resolve, basename} from 'node:path';
import {fileURLToPath, pathToFileURL} from 'node:url';
import {categoryTitles,productArtwork,productTitle} from './social-preview.mjs';

const root = fileURLToPath(new URL('../',import.meta.url));
const out = join(root,'assets/social');
const photos = process.argv.find(s=>s.startsWith('--photos='))?.slice(9);
const variants = JSON.parse(readFileSync(join(root,'js/image-variants.js'),'utf8').match(/PTH_IMAGE_VARIANTS=Object\.freeze\((.*)\);/)[1]);
const catalog = JSON.parse(readFileSync(join(root,'producto/manifest.json')));
const featured = {
  cocina:'freidora-de-aire-4-2l-sankey', energia:'estacion-de-energia-portatil-oukitel-1800w',
  'mundo-frio':'refrigerador-doble-puerta-18-pies-rukenkov', lavadoras:'lavadora-automatica-9kg-samsung-inverter',
  tecnologia:'bocinas-2-1-logitech-z313', transporte:'moto-electrica-yoazaky-707-galactica',
  ventiladores:'ventilador-recargable-12-eko', miscelanea:'caja-fuerte-digital', 'smart-tv':'smart-tv-43-lg-uhd-ai'
};
function publicPhoto(photo) {
  if (!/^https:\/\/raw\.githubusercontent\.com\/paratuhogar\/paratuhogar-fotos\/main\/img_productos\/[^/?#]+$/i.test(photo)) return;
  const file = decodeURIComponent(photo.split('/').pop());
  if (basename(file)!==file || !/\.(jpe?g|png|webp|avif)$/i.test(file)) return;
  const variant = variants[file]?.webp720;
  if (/^\/img_productos\/optimized\/[0-9a-f]{16}-720\.webp$/.test(variant) && existsSync(join(root,variant))) return join(root,variant);
  if (photos && existsSync(resolve(photos,file))) return resolve(photos,file);
}
const hero = join(root,'assets/home-hero-1000.webp');
const jobs = [
  {file:'tienda-v1.jpg',path:hero,title:'Equipa tu\nhogar',accent:'en Cuba'},
  {file:'comerciales-v1.jpg',path:hero,title:'Vende con',accent:'tu catálogo',footer:'Únete al equipo'}
];
for (const {slug, disponible} of catalog) {
  if (!/^[a-z0-9-]+$/.test(slug)) throw Error('Slug inválido');
  const html = readFileSync(join(root,'producto',slug,'index.html'),'utf8');
  if (!html.includes('content="index,follow')) continue;
  const item = JSON.parse(html.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/)[1])['@graph'].find(row=>row['@type']==='Product');
  const photo = item.image?.[0], path = publicPhoto(photo);
  if (!path) {
    if (disponible) console.warn('Sin foto local para',slug);
    continue;
  }
  for (const [key,model] of Object.entries(featured)) {
    if (slug === model) jobs.push({file:key+'-v1.jpg',path,title:categoryTitles[key]});
  }
  if (disponible) jobs.push({file:productArtwork(item.name,photo),path,title:productTitle(item.name)});
}
mkdirSync(out,{recursive:true});
const browser = await chromium.launch({executablePath:process.env.PTH_CHROMIUM||undefined});
try {
  const page = await browser.newPage({viewport:{width:1200,height:630},deviceScaleFactor:1});
  await page.route(/^https?:/, route=>route.abort());
  await page.goto(new URL('../templates/social-card.html',import.meta.url).href);
  let largest = 0;
  for (const {file,path,title,accent,footer} of jobs) {
    await page.evaluate(async ({src,title,accent,footer})=>{
      document.body.classList.toggle('cover',Boolean(accent));
      const photo = document.querySelector('#photo');
      photo.src = src;
      const text = document.querySelector('h1');
      text.textContent = title;
      if (accent) {
        const highlight = document.createElement('em');
        highlight.textContent = accent;
        text.append(document.createElement('br'),highlight);
      }
      document.querySelector('footer span').textContent = footer || 'Paga al recibir';
      text.style.fontSize = '86px';
      await Promise.all([...document.images].map(img=>img.decode()));
      await document.fonts.ready;
      for (let size=86; text.offsetHeight>290 || text.scrollWidth>510; ) {
        if ((size-=2)<32) throw Error('No cabe el nombre '+title);
        text.style.fontSize = size+'px';
      }
    },{src:pathToFileURL(path).href,title,accent,footer});
    const jpeg = await page.screenshot({type:'jpeg',quality:86});
    largest = Math.max(largest,jpeg.length);
    if (jpeg.length>200000) throw Error('Imagen demasiado pesada '+file);
    writeFileSync(join(out,file),jpeg);
  }
  console.log(jobs.length+' tarjetas. La mayor ocupa '+largest+' bytes.');
} finally { await browser.close(); }
