import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync, readdirSync} from 'node:fs';
import {socialPreview, productArtwork, productTitle} from '../scripts/social-preview.mjs';

const root = new URL('../',import.meta.url);
const read = file => readFileSync(new URL(file,root),'utf8');
const origin = 'https://paratuhogar.org';
function inspect(html) {
  const head = html.slice(0,html.indexOf('</head>'));
  const fields = new Map();
  for (const match of head.matchAll(/<meta (?:property|name)="((?:og|twitter):[^"]+)" content="([^"]*)">/g)) {
    const [,key,value]=match;
    assert.ok(!fields.has(key), 'Etiqueta duplicada '+key);
    assert.ok(value.trim());
    assert.ok(Buffer.byteLength(head.slice(0,match.index+match[0].length))<300000);
    fields.set(key,value);
  }
  for (const key of ['title','description','url','type','image','image:alt']) assert.ok(fields.has('og:'+key), key);
  for (const key of ['title','description','image','image:alt']) assert.equal(fields.get('twitter:'+key),fields.get('og:'+key));
  assert.equal(fields.get('og:site_name'),'Para Tu Hogar');
  assert.equal(fields.get('og:url'),head.match(/<link rel="canonical" href="([^"]+)"/)[1]);
  assert.ok(new URL(fields.get('og:url')).search==='');
  assert.ok(fields.get('og:title').replace(/&(?:amp|quot|lt|gt);/g,'x').length<60);
  assert.ok(fields.get('og:description').length<=80);
  const image = new URL(fields.get('og:image'));
  assert.equal(image.protocol,'https:');
  assert.equal(image.search,'');
  assert.ok(!image.pathname.endsWith('/log.jpeg'));
  if (image.origin===origin) {
    assert.match(image.pathname,/^\/assets\/social\/[a-z0-9-]+\.jpg$/);
    assert.equal(fields.get('og:image:width'),'1200');
    assert.equal(fields.get('og:image:height'),'630');
    assert.equal(fields.get('og:image:type'),'image/jpeg');
    const data=readFileSync(new URL('.'+image.pathname,root));
    assert.ok(data.length<200000);
    assert.equal(data.readUInt16BE(0),0xffd8);
    const sof=data.indexOf(Buffer.from([0xff,0xc0,0x00,0x11,0x08]));
    assert.ok(sof>0);
    assert.equal(data.readUInt16BE(sof+5),630);
    assert.equal(data.readUInt16BE(sof+7),1200);
  } else assert.equal(image.hostname,'raw.githubusercontent.com');
  return fields;
}

test('tienda, invitación y categorías ofrecen una portada sin solicitudes de imágenes en el HTML visible',()=>{
  for (const file of ['index.html','gestores.html',...readdirSync(new URL('categoria/',root),{recursive:true}).filter(f=>f.endsWith('/index.html')).map(f=>'categoria/'+f)]) {
    const html=read(file);
    const tags=inspect(html);
    assert.match(tags.get('og:image'),/^https:\/\/paratuhogar\.org\/assets\/social\//);
    assert.doesNotMatch(html.replace(/<meta [^>]+>/g,''),/assets\/social\//);
  }
  const home=read('index.html');
  assert.match(home,/Paga al recibir|paga al recibir/);
  const preview=socialPreview({canonical:origin+'/?s=abc123&ref=private#contact'});
  assert.ok(home.includes(preview.replaceAll('\n  ','\n    ')));
  assert.doesNotMatch(preview,/abc123|private|#contact/);
  const robots=read('robots.txt');
  assert.match(robots,/User-agent: \*[\s\S]*?Disallow: \/\*\?s=/);
  assert.match(robots,/User-agent: WhatsApp[\s\S]*?Allow: \/\?s=[\s\S]*?Allow: \/assets\/social\//);
});

test('las fichas muestran el modelo correcto y mantienen el estado y la dirección pública',()=>{
  for(const product of JSON.parse(read('producto/manifest.json'))) {
    const html=read('producto/'+product.slug+'/index.html');
    const fields=inspect(html);
    const item=JSON.parse(html.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/)[1])['@graph'][0];
    const available=item.offers?.availability==='https://schema.org/InStock';
    const photo=item.image?.[0];
    assert.equal(fields.get('og:type'),'product');
    if (fields.get('og:image').includes('/equipo-')) assert.equal(fields.get('og:image'),origin+'/assets/social/'+productArtwork(item.name,photo));
    assert.ok(html.includes(socialPreview({canonical:item.url,name:item.name,photo,available})),product.slug);
    if (!available) assert.doesNotMatch(fields.get('og:description'),/Paga al recibir/);
  }
});

test('sin arte propio, solo se usa una foto pública sin parámetros o la portada',()=>{
  const params={canonical:origin+'/producto/nuevo/',name:'Nevera "X" & Y',available:true};
  const photo='https://raw.githubusercontent.com/paratuhogar/paratuhogar-fotos/main/img_productos/nueva.jpg';
  const meta=socialPreview({...params,photo});
  assert.ok(meta.includes('content="'+photo+'"'));
  assert.ok(meta.includes('Nevera &quot;X&quot; &amp; Y'));
  assert.doesNotMatch(meta,/og:image:width/);
  for(const value of [photo+'?token=private','https://example.com/private','',origin+'/log.jpeg']) {
    const fallback=socialPreview({...params,photo:value});
    assert.ok(fallback.includes('/assets/social/tienda-v1.jpg'));
    assert.doesNotMatch(fallback,/private/);
  }
  assert.equal(productTitle('Estación de energía portátil Marsriva MP6 Plus de 600 W y 512 Wh'),'Estación portátil Marsriva MP6 Plus de 600 W y 512 Wh');
});
