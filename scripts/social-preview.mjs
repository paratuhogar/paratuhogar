// Build-time only. Public URLs and immutable local artwork, independent of the referral.
import {createHash} from 'node:crypto';
import {existsSync} from 'node:fs';
import {truncate} from './seo-product-content.mjs';

const brand = 'Para Tu Hogar';
const cover = 'tienda-v1.jpg';
const categories = {
  cocina: 'Equipos de cocina', energia: 'Energía para tu hogar', lavadoras: 'Lavadoras y secadoras',
  miscelanea: 'Artículos para el hogar', 'mundo-frio': 'Refrigeración y clima', 'smart-tv': 'Televisores Smart TV',
  tecnologia: 'Tecnología y accesorios', transporte: 'Transporte eléctrico', ventiladores: 'Ventiladores'
};
export const categoryTitles = Object.freeze(categories);
export function productTitle(name) {
  let text = String(name ?? '').replaceAll('*','').replace(/\s+/g,' ').trim();
  if (text.length > 59) {
    text = text.split(' | ')[0].replace('Estación de energía portátil ', 'Estación portátil ')
      .replace(/^(Combo .+?) de cocina de inducción /i, '$1 de inducción ');
    text = truncate(text,59).replace(/\s*\([^)]*$/, '').replace(/\s+(?:con|de|y|para|[+\-\/|])$/i,'');
  }
  return truncate(text,59) || 'Equipo para el hogar';
}
export function productArtwork(name, photo) {
  const key = createHash('sha256').update(JSON.stringify([productTitle(name), photo])).digest('hex').slice(0, 20);
  return 'equipo-' + key + '-v1.jpg';
}
const escape = text => String(text).replaceAll('&','&amp;').replaceAll('"','&quot;').replaceAll('<','&lt;').replaceAll('>','&gt;');
export function socialPreview({canonical, name, photo, available, guide}) {
  const url = new URL(canonical);
  const category = url.pathname.split('/')[2];
  const asset = file => url.origin + '/assets/social/' + file;
  let title = 'Para Tu Hogar · Electrodomésticos y energía en Cuba';
  let description = 'Elige tu equipo, consulta la entrega y paga al recibirlo.';
  let image = asset(cover), alt = 'Para Tu Hogar · Una mujer cocina en casa', type = 'website';
  if (url.pathname === '/gestores.html') {
    title = 'Vende con Para Tu Hogar';
    description = 'Comparte tu catálogo, recibe pedidos y consulta tus comisiones.';
    image = asset('comerciales-v1.jpg');
    alt = 'Para Tu Hogar · Vende con tu propio catálogo';
  } else if (url.pathname.startsWith('/producto/')) {
    type = 'product';
    title = productTitle(name);
    description = available ? 'Consulta el precio, las condiciones de entrega y la garantía. Paga al recibir.'
      : 'Temporalmente agotado. Consulta los detalles y otras opciones del catálogo.';
    if (photo && photo !== url.origin + '/log.jpeg') {
      const filename = productArtwork(name, photo);
      // New products can use the original public photo until the next artwork build.
      if (existsSync(new URL('../assets/social/' + filename, import.meta.url))) {
        image = asset(filename);
        alt = brand + ' · ' + title;
      } else if (/^https:\/\/raw\.githubusercontent\.com\/paratuhogar\/paratuhogar-fotos\/main\/img_productos\/[^/?#]+$/i.test(photo)) {
        image = photo;
        alt = title;
      }
    }
  } else if (url.pathname.startsWith('/categoria/')) {
    type = guide ? 'article' : 'website';
    title = truncate(guide || name, 59);
    description = guide ? 'Consejos para comparar modelos y saber qué preguntar antes de comprar.'
      : 'Compara modelos, precios y condiciones de entrega. Paga al recibir.';
    if (Object.hasOwn(categories, category)) {
      image = asset(category + '-v1.jpg');
      alt = brand + ' · ' + categories[category];
    }
  }
  const local = image.startsWith(asset(''));
  const fields = {
    'og:title':title, 'og:description':description, 'og:url':url.origin + url.pathname,
    'og:type':type, 'og:site_name':brand, 'og:locale':'es_CU', 'og:image':image,
    ...(local ? {'og:image:type':'image/jpeg','og:image:width':1200,'og:image:height':630} : {}),
    'og:image:alt':alt, 'twitter:card':'summary_large_image', 'twitter:title':title,
    'twitter:description':description, 'twitter:image':image, 'twitter:image:alt':alt
  };
  return Object.entries(fields).map(([key,value]) =>
    '<meta ' + (key.startsWith('twitter:') ? 'name' : 'property') + '="' + key + '" content="' + escape(value) + '">'
  ).join('\n  ');
}
