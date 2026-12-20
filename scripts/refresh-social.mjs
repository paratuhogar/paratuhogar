// Refresh only public social tags from the structured data already on disk.
// Do not query production or recompute prices, referral links or sitemap dates.
import {readFileSync,readdirSync,writeFileSync} from 'node:fs';
import {socialPreview} from './social-preview.mjs';

const root = new URL('../',import.meta.url);
const files = ['index.html','gestores.html'];
for (const dir of ['producto','categoria']) {
  const sub = new URL(dir+'/',root);
  for (const file of readdirSync(sub,{recursive:true})) {
    if (file.endsWith('/index.html')) files.push(dir+'/'+file);
  }
}
let updated = 0;
for (const file of files) {
  const path = new URL(file,root);
  const source = readFileSync(path,'utf8');
  const canonical = source.match(/<link rel="canonical" href="([^"]+)"/)?.[1];
  const landing = !file.includes('/');
  const data = landing ? {} : JSON.parse(source.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/)[1])['@graph'][0];
  if (!landing && data.url !== canonical) throw Error('URL incoherente en '+file);
  const tags = socialPreview({canonical,name:data.name,guide:data.headline,
    photo:data.image?.[0],available:data.offers?.availability==='https://schema.org/InStock'});
  const meta = /^([ ]*)<meta (?:property="og:|name="twitter:)[^\n]+\n/gm;
  let inserted = false;
  const html = source.replace(meta,(_,indent)=>{
    if (inserted) return '';
    inserted = true;
    return indent + tags.replaceAll('\n  ','\n'+indent)+'\n';
  });
  if (!inserted) throw Error('Sin bloque social en '+file);
  if (html!==source) { writeFileSync(path,html); updated++; }
}
console.log(updated+' páginas actualizadas de '+files.length);
