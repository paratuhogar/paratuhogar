#!/usr/bin/env node
import { readFile, writeFile, mkdir, stat, readdir } from 'node:fs/promises';
import { resolve, dirname, join } from 'node:path';
import {socialPreview} from './social-preview.mjs';
import process from 'node:process';
import {categoryEditorial,editorialGuidesFor,renderGuidePage} from './seo-category-editorial.mjs';
import {refreshCategoryEditorial} from './preview-category-editorial.mjs';
import {stripHtml,truncate,metaDescription,reviewedProductCopy,isSolarPanel,relatedProducts} from './seo-product-content.mjs';

const ROOT = resolve(dirname(new URL(import.meta.url).pathname), '..');
const SITE_URL = String(process.env.SITE_URL || 'https://paratuhogar.org').replace(/\/+$/, '');
// Son credenciales públicas de navegador (RLS debe seguir protegiendo las tablas).
// Las variables de entorno permiten reemplazarlas en CI sin editar el archivo.
const SUPABASE_URL = String(process.env.SUPABASE_URL || 'https://ljqwaovevfatkiigirhf.supabase.co').replace(/\/+$/, '');
const SUPABASE_ANON_KEY = String(process.env.SUPABASE_ANON_KEY || 'sb_publishable_DAuFcu0JjUo15yLDAev3MQ_9x5GIVXt');
const JSON_PATH = process.argv.find(arg => arg.startsWith('--json='))?.slice(7)
  || process.env.PRODUCTS_JSON || '';
const TEMPLATE_PATH = join(ROOT, 'templates', 'product-page.html');
const CATEGORY_TEMPLATE_PATH = join(ROOT, 'templates', 'category-page.html');
const OUTPUT_ROOT = join(ROOT, 'producto');
const CATEGORY_OUTPUT_ROOT = join(ROOT, 'categoria');
const PUBLICATION_HISTORY_PATH = join(OUTPUT_ROOT, 'publicados.json');
const CATEGORY_COPY = {
  cocina: {
    label: 'Equipos de cocina',
    description: 'Compara equipos de cocina en Cuba: precios en USD, fotos y características. Consulta disponibilidad, garantía y entrega en La Habana con ParaTuHogar.'
  },
  energia: {
    label: 'Baterías, inversores y energía solar',
    description: 'Consulta baterías, inversores y equipos de energía solar en Cuba. Compara capacidad, potencia y precios en USD; confirma disponibilidad y entrega.'
  },
  lavadoras: {
    label: 'Lavadoras',
    description: 'Compara lavadoras en Cuba por capacidad, características y precio en USD. Revisa fotos, disponibilidad, garantía y entrega en La Habana con ParaTuHogar.'
  },
  'mundo-frio': {
    label: 'Refrigeradores, congeladores y splits',
    description: 'Consulta refrigeradores, congeladores y splits en Cuba. Compara capacidad, consumo y precios en USD; confirma disponibilidad, garantía y entrega.'
  },
  'smart-tv': {
    label: 'Televisores Smart TV',
    description: 'Compara televisores Smart TV en Cuba por tamaño, resolución y precio en USD. Revisa fotos, conexiones, disponibilidad, garantía y opciones de entrega.'
  },
  tecnologia: {
    label: 'Tecnología y accesorios',
    description: 'Explora tecnología y accesorios en Cuba. Consulta especificaciones, compatibilidad y precios en USD; confirma disponibilidad y entrega con ParaTuHogar.'
  },
  transporte: {
    label: 'Motos y bicicletas',
    description: 'Consulta motos y bicicletas en Cuba. Compara características, modelos y precios en USD; confirma disponibilidad, garantía y entrega con ParaTuHogar.'
  },
  ventiladores: {
    label: 'Ventiladores',
    description: 'Compara ventiladores en Cuba: modelos, características y precios en USD. Consulta fotos, disponibilidad, garantía y entrega en La Habana con ParaTuHogar.'
  },
  miscelanea: {
    label: 'Artículos para el hogar',
    description: 'Encuentra artículos para el hogar en Cuba. Revisa fotos, características y precios en USD; confirma disponibilidad, garantía y opciones de entrega.'
  }
};

const htmlEscape = value => String(value ?? '')
  .replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;')
  .replaceAll('"', '&quot;').replaceAll("'", '&#39;');
const attr = htmlEscape;
const slugify = value => String(value ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '')
  .toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 90);
const absoluteUrl = value => {
  const text = String(value ?? '').trim();
  if (!text) return '';
  if (/^https?:\/\//i.test(text)) return text;
  return `${SITE_URL}/${text.replace(/^\/+/, '')}`;
};
const productImageUrl = value => {
  const text = String(value ?? '').trim();
  if (!text) return '';
  if (/^https?:\/\/(?:raw\.githubusercontent\.com|images\.unsplash\.com|res\.cloudinary\.com|.*\.supabase\.co)\//i.test(text)) return text;
  let filename = text.split('/').pop().split('?')[0];
  try { filename = decodeURIComponent(filename); } catch {}
  filename = filename.trim().replace(/['"]/g, '').replace(/\s+/g, '');
  return `https://raw.githubusercontent.com/paratuhogar/paratuhogar-fotos/main/img_productos/${encodeURIComponent(filename)}`;
};
const isAvailable = product => {
  const value = String(product.disponible ?? product.available ?? 'SI').trim().toUpperCase();
  return ['SI', 'SÍ', 'YES', 'TRUE', '1', 'DISPONIBLE', 'EN STOCK'].includes(value);
};
const hasValidPrice = product => {
  const price = Number(product.precio ?? product.price);
  return Number.isFinite(price) && price > 0;
};
const getImages = product => [...new Set([
  product.thumbnail, product.image1, product.image2, product.image3,
  ...(Array.isArray(product.imagenes) ? product.imagenes : []),
  ...(Array.isArray(product.fotos_reales) ? product.fotos_reales : [])
].filter(Boolean).map(productImageUrl))];

function sanitizeHtml(input) {
  let html = String(input ?? '').trim();
  if (!html) return '';
  html = html
    .replace(/<!--[\s\S]*?-->/g, '')
    .replace(/<(script|style|iframe|object|embed|form|input|button|textarea|select|link|meta)[^>]*>[\s\S]*?<\/\1>/gi, '')
    .replace(/<(script|style|iframe|object|embed|form|input|button|textarea|select|link|meta)\b[^>]*\/?>/gi, '')
    .replace(/\son\w+\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+)/gi, '')
    .replace(/\sstyle\s*=\s*(?:"[^"]*"|'[^']*')/gi, '')
    .replace(/\shref\s*=\s*(["'])\s*(?:javascript|data):[\s\S]*?\1/gi, ' href="#"')
    .replace(/\ssrc\s*=\s*(["'])\s*(?:javascript|data:text\/html):[\s\S]*?\1/gi, '');
  return html;
}

async function loadProducts() {
  if (JSON_PATH) {
    const parsed = JSON.parse(await readFile(resolve(ROOT, JSON_PATH), 'utf8'));
    return Array.isArray(parsed) ? parsed : parsed.products || parsed.productos || [];
  }
  if (!SUPABASE_URL || !SUPABASE_ANON_KEY) {
    throw new Error('Define PRODUCTS_JSON/--json o SUPABASE_URL + SUPABASE_ANON_KEY.');
  }
  const response = await fetch(`${SUPABASE_URL}/rest/v1/catalogo_publico?select=*&order=nombre.asc`, {
    headers: { apikey: SUPABASE_ANON_KEY, Authorization: `Bearer ${SUPABASE_ANON_KEY}` }
  });
  if (!response.ok) throw new Error(`Supabase respondió ${response.status}: ${await response.text()}`);
  return response.json();
}

async function loadVerifiedReviews() {
  if (JSON_PATH || !SUPABASE_URL || !SUPABASE_ANON_KEY) return [];
  const query = 'select=id,producto_id,producto_nombre,producto_imagen_url,comentario,valoracion_atencion,valoracion_mensajeria,municipio,mostrar_municipio,foto_url,foto_autorizada,fecha_entrega&aprobada=eq.true&consentimiento_publicacion=eq.true&order=fecha_entrega.desc';
  const response = await fetch(`${SUPABASE_URL}/rest/v1/opiniones_verificadas?${query}`, {
    headers: { apikey: SUPABASE_ANON_KEY, Authorization: `Bearer ${SUPABASE_ANON_KEY}` }
  });
  if (!response.ok) return [];
  return response.json();
}

function parseSpecifications(product) {
  const source = product.especificaciones ?? product.specifications ?? product.caracteristicas;
  if (!source) return [];
  if (Array.isArray(source)) return source.map((item, index) => (
    typeof item === 'object' ? [item.nombre || item.label || `Dato ${index + 1}`, item.valor || item.value || '']
      : [`Dato ${index + 1}`, item]
  ));
  if (typeof source === 'object') return Object.entries(source);
  return String(source).split(/\r?\n|;/).map(line => {
    const [key, ...rest] = line.split(':');
    return rest.length ? [key, rest.join(':')] : ['', key];
  }).filter(([, value]) => String(value).trim());
}

function productDescription(product) {
  return sanitizeHtml(product.descripcion || product.description || '')
    || `<p>${htmlEscape(`${product.nombre}. Consulta sus características, garantía y opciones de entrega con nuestro equipo.`)}</p>`;
}

function render(template, values) {
  return template.replace(/\{\{([A-Z0-9_]+)\}\}/g, (_, key) => values[key] ?? '');
}

const isDcBox = url => /\/cajacombinadoraspanelsolar\.png$/i.test(url);
function cardPhoto(url, variants) {
  if (!isDcBox(url)) return `src="${attr(url)}"`;
  const file = variants[url.split('/').pop()]?.webp720;
  const src = /^\/img_productos\/optimized\/[a-f0-9]{16}-720\.webp$/.test(file || '') ? file : url;
  return `src="${attr(src)}" style="height:auto;object-fit:cover;object-position:54% center"`;
}

function renderProduct(template, product, products, reviews, slugMap, indexable, variants) {
  const slug = slugMap.get(product);

  const name = String(product.nombre || product.name || 'Producto ParaTuHogar').trim();
  const category = String(product.categoria || product.category || 'Productos').trim();
  const price = Number(product.precio ?? product.price) || 0;
  const available = isAvailable(product);
  const images = getImages(product);
  const mainImage = images[0] || `${SITE_URL}/log.jpeg`;
  const gallery = images.map(url => {
    const file = variants[url.split('/').pop()]?.webpDetail;
    return /^\/img_productos\/optimized\/[a-f0-9]{16}-1664\.webp$/.test(file || '') ? file : url;
  });
  const box = gallery[images.findIndex(isDcBox)];
  const canonical = `${SITE_URL}/producto/${slug}/`;
  const categoryCanonical = `${SITE_URL}/categoria/${slugify(category) || 'productos'}/`;
  const reviewedCopy = reviewedProductCopy(product);
  const rawDescription = stripHtml(product.seo_description || reviewedCopy.description || product.descripcion || '');
  const descriptionText = metaDescription(
    rawDescription,
    `${name} en ParaTuHogar, Cuba. Consulta precio en USD, fotos reales, garantía, entrega y atención personalizada. Disponibilidad actualizada.`
  );
  const seoTitle = truncate(product.seo_title || reviewedCopy.title || `${name} | Precio y detalles en Cuba`, 60);
  const term = String(product.garantia ?? '').trim();
  const warranty = /^0(?:\s*d[ií]as?)?$/i.test(term) ? 'Sin garantía' : term || 'Por confirmar';
  const delivery = String(product.mensajeria || 'Entrega coordinada').trim();
  const updated = product.inventario_actualizado_en || product.updated_at || product.fecha_actualizacion;
  const updatedText = updated ? `Inventario actualizado el ${new Intl.DateTimeFormat('es-CU', { dateStyle: 'medium' }).format(new Date(updated))}.` : 'Disponibilidad sujeta a confirmación al realizar el pedido.';
  const specs = parseSpecifications(product);
  const sheet = absoluteUrl(product.ficha_tecnica_url || product.ficha_tecnica || product.pdf_url || '');
  const related = relatedProducts(product, products, isAvailable, hasValidPrice);
  const productReviews = reviews.filter(review =>
    (review.producto_id && String(review.producto_id) === String(product.id))
    || String(review.producto_nombre || '').trim().toLowerCase() === name.toLowerCase()
  );
  const buyBase = `${SITE_URL}/?search=${encodeURIComponent(name)}&accion=pedido`;
  const consultBase = `${SITE_URL}/?search=${encodeURIComponent(name)}&accion=consultar`;

  const jsonLd = {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'Product',
        '@id': `${canonical}#product`,
        name,
        description: descriptionText,
        url: canonical,
        image: images.length ? images : [mainImage],
        sku: String(product.sku || product.id || slug),
        category,
        ...(price > 0 ? { offers: {
          '@type': 'Offer',
          url: canonical,
          priceCurrency: 'USD',
          price: price.toFixed(2),
          availability: available ? 'https://schema.org/InStock' : 'https://schema.org/OutOfStock',
          itemCondition: 'https://schema.org/NewCondition',
          seller: { '@type': 'Organization', name: 'ParaTuHogar', url: SITE_URL }
        } } : {})
      },
      {
        '@type': 'BreadcrumbList',
        itemListElement: [
          { '@type': 'ListItem', position: 1, name: 'Inicio', item: `${SITE_URL}/` },
          { '@type': 'ListItem', position: 2, name: category, item: categoryCanonical },
          { '@type': 'ListItem', position: 3, name, item: canonical }
        ]
      }
    ]
  };
  if (product.marca) jsonLd['@graph'][0].brand = { '@type': 'Brand', name: String(product.marca) };
  if (product.gtin) jsonLd['@graph'][0].gtin = String(product.gtin);
  if (product.mpn) jsonLd['@graph'][0].mpn = String(product.mpn);
  if (productReviews.length) {
    jsonLd['@graph'][0].review = productReviews.map(review => ({
      '@type': 'Review',
      reviewBody: stripHtml(review.comentario),
      datePublished: review.fecha_entrega ? new Date(review.fecha_entrega).toISOString().slice(0, 10) : undefined,
      author: { '@type': 'Person', name: 'Cliente verificado' },
      ...(Number(review.valoracion_atencion) > 0 ? {
        reviewRating: {
          '@type': 'Rating',
          ratingValue: Number(review.valoracion_atencion),
          bestRating: 5,
          worstRating: 1
        }
      } : {})
    }));
    const rated = productReviews.filter(review => Number(review.valoracion_atencion) > 0);
    if (rated.length) {
      jsonLd['@graph'][0].aggregateRating = {
        '@type': 'AggregateRating',
        ratingValue: (rated.reduce((sum, review) => sum + Number(review.valoracion_atencion), 0) / rated.length).toFixed(1),
        reviewCount: rated.length,
        bestRating: 5,
        worstRating: 1
      };
    }
  }

  const thumbnails = gallery.map((image, index) =>
    `<button class="thumb" type="button" data-src="${attr(image)}" data-alt="${attr(`${name}, foto ${index + 1}`)}" aria-label="Ver foto ${index + 1}"><img src="${attr(image)}" alt="" width="72" height="72" ${index ? 'loading="lazy"' : ''}></button>`
  ).join('');
  const specificationsSection = specs.length ? `<section class="section"><h2>Especificaciones</h2><div class="specs">${
    specs.map(([key, value]) => `<div class="spec">${key ? `<strong>${htmlEscape(key)}</strong><br>` : ''}${htmlEscape(value)}</div>`).join('')
  }</div></section>` : '';
  const datasheetSection = sheet ? `<section class="section"><h2>Ficha técnica</h2><div class="sheet"><div><strong>Documento oficial del equipo</strong><br><small>Consulta o descarga sus especificaciones completas.</small></div><a class="js-attributed-link" href="${attr(sheet)}" target="_blank" rel="noopener">Abrir PDF</a></div></section>` : '';
  const relatedSection = related.length ? `<section class="section"><h2>También podría interesarte</h2><div class="related">${
    related.map(item => {
      const itemSlug = slugMap.get(item);
      const image = getImages(item)[0] || `${SITE_URL}/log.jpeg`;
      return `<a class="card" href="/producto/${attr(itemSlug)}/"><img ${cardPhoto(image, variants)} alt="${attr(item.nombre)}" width="320" height="320" loading="lazy"><div class="cardbody"><h3>${htmlEscape(item.nombre)}</h3><strong>$${(Number(item.precio) || 0).toFixed(0)} USD</strong></div></a>`;
    }).join('')
  }</div></section>` : '';
  const reviewsSection = productReviews.length ? `<section class="section"><h2>Opiniones de compras verificadas</h2><div class="reviews">${
    productReviews.map(review => {
      const rating = Math.max(0, Math.min(5, Number(review.valoracion_atencion) || 0));
      const stars = rating ? `<div class="stars" aria-label="${rating} de 5 estrellas">${'★'.repeat(rating)}${'☆'.repeat(5 - rating)}</div>` : '';
      const place = review.mostrar_municipio && review.municipio ? ` · ${htmlEscape(review.municipio)}` : '';
      const date = review.fecha_entrega
        ? new Intl.DateTimeFormat('es-CU', { month: 'long', year: 'numeric' }).format(new Date(review.fecha_entrega))
        : 'Entrega verificada';
      const photo = review.foto_autorizada && review.foto_url
        ? `<img src="${attr(absoluteUrl(review.foto_url))}" alt="Foto real autorizada de la compra entregada" width="560" height="360" loading="lazy">`
        : '';
      return `<article class="review"><div class="verified">✓ Compra entregada</div>${stars}<blockquote>“${htmlEscape(review.comentario)}”</blockquote><small>${htmlEscape(date)}${place} · Identidad protegida</small>${photo}</article>`;
    }).join('')
  }</div></section>` : '';

  return {
    slug,
    product,
    canonical,
    mainImage,
    available,
    indexable,
    updated: updated || '',
    html: render(template, {
      SEO_TITLE: htmlEscape(seoTitle),
      SEO_DESCRIPTION: attr(descriptionText),
      // Conserva los agotados que ya estuvieron publicados, sin indexar borradores.
      // El estado real sigue en Offer.availability y en el botón de compra.
      ROBOTS_DIRECTIVE: indexable
        ? 'index,follow,max-image-preview:large,max-snippet:-1,max-video-preview:-1'
        : 'noindex,follow,max-image-preview:large',
      CANONICAL_URL: attr(canonical),
      SOCIAL_META: socialPreview({canonical, name, photo:mainImage, available:available && hasValidPrice(product)}),
      PRODUCT_NAME: htmlEscape(name),
      PRICE_AMOUNT: price.toFixed(2),
      PRICE_DISPLAY: price.toLocaleString('en-US', { maximumFractionDigits: 2 }),
      JSON_LD: JSON.stringify(jsonLd).replace(/</g, '\\u003c'),
      CATEGORY: htmlEscape(category),
      CATEGORY_URL: attr(categoryCanonical),
      MAIN_IMAGE: attr(gallery[0] || mainImage),
      PHOTO_FOCUS: box ? '.gallery img[src="' + attr(box) + '"]{object-fit:cover;object-position:54% center}' : '',
      THUMBNAILS: thumbnails,
      HERO_CLASS: isSolarPanel(product) ? ' energy-panel' : '',
      PANEL_NAVIGATION: isSolarPanel(product) ? `<nav class="panel-navigation" aria-label="Explorar energía solar"><a href="#informacion-equipo">Ver características del panel</a><a href="${attr(categoryCanonical)}">Comparar equipos de energía</a></nav>` : '',
      STATUS_TEXT: available ? '● Disponible ahora' : 'Temporalmente agotado',
      STATUS_BG: available ? '#ecfdf5' : '#f1f5f9',
      STATUS_COLOR: available ? '#047857' : '#64748b',
      SUMMARY: htmlEscape(descriptionText),
      WARRANTY: htmlEscape(warranty),
      DELIVERY: htmlEscape(delivery),
      CONSULT_URL: attr(consultBase),
      BUY_URL: available ? attr(buyBase) : '#',
      BUY_CLASS: available ? 'buy' : 'disabled',
      BUY_TEXT: available ? 'Pedir ahora' : 'No disponible',
      UPDATED_TEXT: htmlEscape(updatedText),
      DESCRIPTION_HTML: productDescription(product),
      SPECIFICATIONS_SECTION: specificationsSection,
      DATASHEET_SECTION: datasheetSection,
      REVIEWS_SECTION: reviewsSection,
      RELATED_SECTION: relatedSection,
      SUPABASE_URL_JSON: JSON.stringify(SUPABASE_URL),
      SUPABASE_ANON_KEY_JSON: JSON.stringify(SUPABASE_ANON_KEY)
    })
  };
}

async function main() {
  const [template, categoryTemplate, products, reviews,guideTemplate] = await Promise.all([
    readFile(TEMPLATE_PATH, 'utf8'),
    readFile(CATEGORY_TEMPLATE_PATH, 'utf8'),
    loadProducts(),
    loadVerifiedReviews(),
    readFile(join(ROOT,'templates/seo-guide-page.html'),'utf8')
  ]);
  if (!products.length) throw new Error('No se encontraron productos para generar.');
  let publishedIds = [];
  try {
    publishedIds = JSON.parse(await readFile(PUBLICATION_HISTORY_PATH, 'utf8'));
  } catch (error) {
    if (error.code !== 'ENOENT') throw error;
  }
  if (!Array.isArray(publishedIds) || publishedIds.some(id => typeof id !== 'string')) {
    throw new Error('El historial de publicación debe ser una lista de identificadores.');
  }
  const published = new Set(publishedIds);
  await mkdir(OUTPUT_ROOT, { recursive: true });
  const usedSlugs = new Set();
  const slugMap = new Map();
  for (const product of products) {
    const baseSlug = slugify(product.slug || product.nombre) || `producto-${product.id || usedSlugs.size + 1}`;
    let slug = baseSlug, suffix = 2;
    while (usedSlugs.has(slug)) slug = `${baseSlug}-${suffix++}`;
    usedSlugs.add(slug);
    slugMap.set(product, slug);
  }
  const generated = [];
  // The public gallery can also be built without the optional catalogue map.
  const map = await readFile(join(ROOT,'js/image-variants.js'),'utf8').catch(error => {
    if (error.code === 'ENOENT') return '';
    throw error;
  });
  const variants = JSON.parse(map.match(/PTH_IMAGE_VARIANTS=Object\.freeze\((.*)\);/)?.[1] || '{}');
  for (const product of products) {
    const publicationId = product.id ? `id:${product.id}` : `slug:${slugMap.get(product)}`;
    if (isAvailable(product)) published.add(publicationId);
    const indexable = hasValidPrice(product) && published.has(publicationId);
    const page = renderProduct(template, product, products, reviews, slugMap, indexable, variants);
    const directory = join(OUTPUT_ROOT, page.slug);
    await mkdir(directory, { recursive: true });
    await writeFile(join(directory, 'index.html'), page.html, 'utf8');
    generated.push(page);
  }
  await mkdir(CATEGORY_OUTPUT_ROOT, { recursive: true });
  const categories = [...new Set(products.map(product => String(product.categoria || 'Productos').trim()).filter(Boolean))]
    .sort((a, b) => a.localeCompare(b, 'es'));
  const generatedCategories = [];
  const guides=editorialGuidesFor(categories.map(slugify));
  for (const category of categories) {
    const categorySlug = slugify(category) || 'productos';
    const categoryInventory = products.filter(product => String(product.categoria || 'Productos').trim() === category);
    const categoryProducts = categoryInventory.filter(product => isAvailable(product) && hasValidPrice(product));
    const canonical = `${SITE_URL}/categoria/${categorySlug}/`;
    const categoryCopy = CATEGORY_COPY[categorySlug];
    const categoryLabel = categoryCopy?.label || category;
    const title = truncate(`${categoryLabel} en Cuba | ParaTuHogar`, 60);
    const description = categoryCopy?.description || metaDescription('', `Consulta ${category.toLowerCase()} en Cuba: precios en USD, características, disponibilidad y opciones de entrega. Compara modelos en ParaTuHogar.`);
    const itemList = categoryProducts.slice(0, 50).map((product, index) => ({
      '@type': 'ListItem',
      position: index + 1,
      url: `${SITE_URL}/producto/${slugMap.get(product)}/`,
      name: product.nombre
    }));
    const jsonLd = {
      '@context': 'https://schema.org',
      '@graph': [
        { '@type': 'CollectionPage', name: categoryLabel, url: canonical, description },
        { '@type': 'ItemList', itemListElement: itemList },
        {
          '@type': 'BreadcrumbList',
          itemListElement: [
            { '@type': 'ListItem', position: 1, name: 'Inicio', item: `${SITE_URL}/` },
            { '@type': 'ListItem', position: 2, name: categoryLabel, item: canonical }
          ]
        }
      ]
    };
    const cards = categoryProducts.map(product => {
      const productSlug = slugMap.get(product);
      const image = getImages(product)[0] || `${SITE_URL}/log.jpeg`;
      return `<article class="card"><a href="/producto/${attr(productSlug)}/"><img ${cardPhoto(image, variants)} alt="${attr(product.nombre)}" width="420" height="420" loading="lazy"><div><h2>${htmlEscape(product.nombre)}</h2><strong>$${(Number(product.precio) || 0).toFixed(0)} USD</strong><span>Ver detalles</span></div></a></article>`;
    }).join('');
    const editorial=guides.length?categoryEditorial(categorySlug,categoryProducts,slugMap):{html:'',css:'',guideHTML:''};
    // Link previously public panels even while out of stock; never expose drafts.
    const archivedPanels = categorySlug === 'energia' ? generated.filter(page =>
      page.indexable && !page.available && isSolarPanel(page.product)) : [];
    const panelLinks = archivedPanels.length ? `<section class="guide panel-archive" aria-labelledby="otros-paneles"><h2 id="otros-paneles">Otros modelos de paneles solares</h2><p>Estos modelos están temporalmente agotados. Consulta sus características o compara los equipos disponibles del catálogo.</p><ul>${archivedPanels.map(page => `<li><a href="/producto/${attr(page.slug)}/">${htmlEscape(page.product.nombre)}</a></li>`).join('')}</ul></section>` : '';
    const categorySource=editorial.guideHTML?categoryTemplate.replace(/<section class="guide"[\s\S]*?<\/section>/,`<!-- PTH_EDITORIAL_DRAFT_GUIDE_START -->\n${editorial.guideHTML}\n<!-- PTH_EDITORIAL_DRAFT_GUIDE_END -->`):categoryTemplate;
    const html = render(categorySource, {
      CATEGORY_EDITORIAL_CSS:editorial.css?`\n/* PTH_EDITORIAL_DRAFT_CSS_START */\n${editorial.css}\n/* PTH_EDITORIAL_DRAFT_CSS_END */`:'',
      CATEGORY_EDITORIAL_HTML:editorial.html?`\n<!-- PTH_EDITORIAL_DRAFT_INTRO_START -->\n${editorial.html}\n<!-- PTH_EDITORIAL_DRAFT_INTRO_END -->`:'',
      SOCIAL_META: socialPreview({canonical, name:categoryLabel}),
      SEO_TITLE: htmlEscape(title),
      SEO_DESCRIPTION: attr(description),
      CANONICAL_URL: attr(canonical),
      CATEGORY: htmlEscape(categoryLabel),
      SUPABASE_URL_JSON: JSON.stringify(SUPABASE_URL),
      SUPABASE_ANON_KEY_JSON: JSON.stringify(SUPABASE_ANON_KEY),
      CATEGORY_INTRO: htmlEscape(description),
      CATEGORY_SLUG: attr(categorySlug),
      PRODUCT_COUNT: String(categoryProducts.length),
      PRODUCT_CARDS: cards || '<p>No hay equipos disponibles en esta categoría por el momento. <a href="/">Consulta otras opciones del catálogo</a>.</p>',
      CATEGORY_PANEL_LINKS: panelLinks,
      JSON_LD: JSON.stringify(jsonLd).replace(/</g, '\\u003c')
    });
    const directory = join(CATEGORY_OUTPUT_ROOT, categorySlug);
    await mkdir(directory, { recursive: true });
    await writeFile(join(directory, 'index.html'), html, 'utf8');
    const lastmod = categoryInventory
      .map(product => product.inventario_actualizado_en || product.updated_at || product.fecha_actualizacion)
      .filter(Boolean)
      .sort()
      .at(-1) || '';
    generatedCategories.push({ canonical, category, lastmod });
  }
  const navigation=render(categoryTemplate.match(/<!-- PTH_AFFILIATE_NAVIGATION_START -->[\s\S]*?<!-- PTH_AFFILIATE_NAVIGATION_END -->/)[0],{SUPABASE_URL_JSON:JSON.stringify(SUPABASE_URL),SUPABASE_ANON_KEY_JSON:JSON.stringify(SUPABASE_ANON_KEY)});
  const generatedGuides=[];
  for(const guide of guides){
    const page=renderGuidePage(guideTemplate,guide,{siteURL:SITE_URL,navigation});
    const directory=join(CATEGORY_OUTPUT_ROOT,guide.slug);
    await mkdir(directory,{recursive:true});
    await writeFile(join(directory,'index.html'),page.html,'utf8');
    generatedGuides.push(page);
  }
  const xmlEscape = value => String(value ?? '')
    .replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;').replaceAll("'", '&apos;');
  const toIsoDate = value => {
    const date = new Date(value || 0);
    return Number.isNaN(date.getTime()) ? '' : date.toISOString().slice(0, 10);
  };
  const fileDate = async filename => {
    try { return toIsoDate((await stat(join(ROOT, filename))).mtime); } catch { return ''; }
  };
  const staticUrls = [
    { loc: `${SITE_URL}/`, lastmod: await fileDate('index.html') },
    { loc: `${SITE_URL}/gestores.html`, lastmod: await fileDate('gestores.html') }
  ];
  const sitemapEntries = [
    ...staticUrls.map(item => `  <url><loc>${xmlEscape(item.loc)}</loc><lastmod>${item.lastmod}</lastmod></url>`),
    ...generatedCategories.map(item => `  <url><loc>${xmlEscape(item.canonical)}</loc><lastmod>${toIsoDate(item.lastmod) || staticUrls[0].lastmod}</lastmod></url>`),
    ...generatedGuides.map(item=>`  <url><loc>${xmlEscape(item.canonical)}</loc><lastmod>${item.lastmod}</lastmod></url>`),
    ...generated.filter(page => page.indexable).map(page => {
      const lastmod = toIsoDate(page.updated) || toIsoDate(new Date());
      const image = page.mainImage
        ? `<image:image><image:loc>${xmlEscape(page.mainImage)}</image:loc><image:title>${xmlEscape(page.product.nombre)}</image:title></image:image>`
        : '';
      return `  <url><loc>${xmlEscape(page.canonical)}</loc><lastmod>${lastmod}</lastmod>${image}</url>`;
    })
  ];
  const sitemap = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:image="http://www.google.com/schemas/sitemap-image/1.1">\n${sitemapEntries.join('\n')}\n</urlset>\n`;
  await writeFile(join(ROOT, 'sitemap.xml'), sitemap, 'utf8');

  // Reuse public prices from this run. No extra requests or seller-specific data.
  const invitation = await readFile(join(ROOT, 'vender.html'), 'utf8').catch(error => {
    if (error.code === 'ENOENT') return '';
    throw error;
  });
  if (invitation) {
    const featured = new Set([...invitation.matchAll(/href="producto\/([a-z0-9-]+)\/"/g)].map(m => m[1]));
    const live = generated.filter(p => p.available && p.indexable);
    const preview = {
      count: live.length,
      categories: new Set(live.map(p => String(p.product.categoria || '').trim()).filter(Boolean)).size,
      prices: Object.fromEntries(live.filter(p => featured.has(p.slug))
        .map(p => [p.slug, Number(p.product.precio ?? p.product.price)]))
    };
    await writeFile(join(OUTPUT_ROOT, 'vitrina.json'), JSON.stringify(preview) + '\n');
  }
  const manifest = generated.map(page => ({
    id: page.product.id,
    slug: page.slug,
    nombre: page.product.nombre,
    categoria: page.product.categoria || '',
    disponible: page.available,
    url: page.canonical,
    updated_at: page.updated || null
  }));
  await writeFile(join(ROOT, 'producto', 'manifest.json'), `${JSON.stringify(manifest, null, 2)}\n`, 'utf8');
  await writeFile(PUBLICATION_HISTORY_PATH, `${JSON.stringify([...published].sort(), null, 2)}\n`, 'utf8');

  console.log(`SEO: ${generated.length} páginas generadas en ${OUTPUT_ROOT}`);
  console.log(generated.slice(0, 5).map(page => page.canonical).join('\n'));
  if (generated.length > 5) console.log(`… y ${generated.length - 5} más.`);
  console.log(`Sitemap: ${sitemapEntries.length} URLs canónicas.`);
  console.log(`Categorías SEO: ${generatedCategories.length}.`);
  console.log(`Guías de compra: ${generatedGuides.length}.`);
}

// Bounded technical releases can refresh navigation without reading inventory,
// changing prices/reviews, or regenerating sitemap and publication history.
async function refreshNavigation() {
  const productTemplate = await readFile(TEMPLATE_PATH, 'utf8');
  const theme = /  <style id="pth-product-theme">[\s\S]*?\/\* theme:end \*\/<\/script>\n/;
  const header = /<header class="top">[\s\S]*?<\/header>/;
  const themeBlock = productTemplate.match(theme)[0];
  const productHeader = productTemplate.match(header)[0];
  const marker = /<!-- PTH_AFFILIATE_NAVIGATION_START -->[\s\S]*?<!-- PTH_AFFILIATE_NAVIGATION_END -->/;
  const markup = render(productTemplate.match(marker)[0], {
    SUPABASE_URL_JSON: JSON.stringify(SUPABASE_URL),
    SUPABASE_ANON_KEY_JSON: JSON.stringify(SUPABASE_ANON_KEY)
  });
  const gallery = productTemplate.match(/<script>\s*\(\(\) => \{\s*\/\* PTH_PRODUCT_GALLERY \*\/[\s\S]*?<\/script>/)[0];
  const updates = [];
  for (const [directory, product] of [[OUTPUT_ROOT, true], [CATEGORY_OUTPUT_ROOT, false]]) {
    const folders = (await readdir(directory, {withFileTypes: true})).filter(entry => entry.isDirectory());
    for (const folder of folders) {
      const path = join(directory, folder.name, 'index.html');
      const original = await readFile(path, 'utf8');
      let html = original;
      if (marker.test(html)) html = html.replace(marker, markup);
      else {
        const anchor = '<script defer src="/js/google-measurement.js';
        if (!html.includes(anchor)) throw new Error(`Falta ancla de navegación: ${folder.name}`);
        html = html.replace(anchor, markup + '\n' + anchor);
      }
      if (product) {
        if (!header.test(html)) throw new Error(`Falta cabecera de producto: ${folder.name}`);
        html = html.replace(theme, '').replace(marker, part => themeBlock + part).replace(header, productHeader);
        const oldGallery = /<script>\s*\(\(\) => \{\s*(?:const SB_URL=|\/\* PTH_PRODUCT_GALLERY \*\/)[\s\S]*?<\/script>/;
        if (!oldGallery.test(html)) throw new Error(`Falta navegación anterior: ${folder.name}`);
        html = html.replace(oldGallery, gallery);
      }
      if (html !== original) updates.push([path, html]);
    }
  }
  for(const guide of editorialGuidesFor((await readdir(CATEGORY_OUTPUT_ROOT,{withFileTypes:true})).filter(entry=>entry.isDirectory()).map(entry=>entry.name))){
    const path=join(CATEGORY_OUTPUT_ROOT,guide.slug,'index.html');
    let original;
    try{original=await readFile(path,'utf8');}catch(error){if(error.code==='ENOENT')continue;throw error;}
    if(!marker.test(original))throw new Error(`Falta navegación de guía: ${guide.slug}`);
    const html=original.replace(marker,markup);
    if(html!==original)updates.push([path,html]);
  }
  // Validate all source anchors before writing any page.
  for (const [path, html] of updates) await writeFile(path, html, 'utf8');
  console.log(`Navegación SEO regenerada: ${updates.length} páginas; inventario, contenido e indexación conservados.`);
}

(process.argv.includes('--refresh-navigation') ? refreshNavigation() : process.argv.includes('--refresh-editorial')?refreshCategoryEditorial(JSON_PATH,SITE_URL):main()).catch(error => {
  console.error(`Error generando páginas SEO: ${error.message}`);
  process.exitCode = 1;
});
