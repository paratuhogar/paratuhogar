import test from 'node:test';
import assert from 'node:assert/strict';
import { cp, mkdtemp, readFile, writeFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { execFileSync } from 'node:child_process';
import vm from 'node:vm';

const root = new URL('../', import.meta.url);
const longSlug = 'chasis-gaming-cougar-archon-2-mesh-rgb-semitorre-atx-matx-panel-frontal-mesh-vidrio-templado-usb-3-0-negro';
const publishedSlug = 'chasis-gaming-cougar-archon-2-mesh-rgb-semitorre-atx-matx-panel-frontal-mesh-vidrio-templa';

async function storefrontLinks() {
  const source = await readFile(new URL('js/storefront.js', root), 'utf8');
  const start = source.indexOf('function createStableProductSlug(');
  const end = source.indexOf('function openProductCard(', start);
  assert.ok(start >= 0 && end > start, 'load the production URL helpers');
  const context = { window: { location: { origin: 'https://paratuhogar.org' } } };
  vm.runInNewContext(source.slice(start, end), context);
  return context;
}

test('el catálogo enlaza al mismo canonical publicado cuando el slug guardado supera 90 caracteres', async t => {
  const product = Object.freeze({ id: 'cougar', nombre: 'Chasis Cougar', categoria: 'TECNOLOGIA',
    slug: longSlug, precio: 95, comision: 5, disponible: 'SI' });
  const dir = await mkdtemp(join(tmpdir(), 'pth-seo-link-'));
  t.after(() => rm(dir, { recursive: true, force: true }));
  await cp(new URL('scripts', root), join(dir, 'scripts'), { recursive: true });
  await cp(new URL('templates', root), join(dir, 'templates'), { recursive: true });
  await writeFile(join(dir, 'products.json'), JSON.stringify([product]));
  execFileSync(process.execPath, ['scripts/generate-product-pages.mjs', '--json=products.json'], { cwd: dir });
  const [page] = JSON.parse(await readFile(join(dir, 'producto/manifest.json'), 'utf8'));
  const links = await storefrontLinks();
  assert.equal(page.slug, publishedSlug, 'preserve the existing canonical instead of moving it');
  assert.equal(links.getPermanentProductUrl(product, true), page.url);
  assert.equal(links.getPermanentProductUrl(product), `/producto/${publishedSlug}/`);
  assert.match(await readFile(join(dir, 'producto', publishedSlug, 'index.html'), 'utf8'), /name="robots" content="index,follow/);
  assert.equal(product.precio, 95);
  assert.equal(product.comision, 5);
  assert.equal(product.slug, longSlug, 'do not rewrite commercial data or the stored slug');
});

test('los enlaces cortos y los slugs existentes se conservan aunque cambie el nombre comercial', async () => {
  const links = await storefrontLinks();
  assert.equal(links.getPermanentProductUrl({ slug: 'bomba-de-agua-saco', nombre: 'Nombre nuevo' }), '/producto/bomba-de-agua-saco/');
  assert.equal(links.getPermanentProductUrl({ nombre: 'Batería portátil' }), '/producto/bateria-portatil/');
});
