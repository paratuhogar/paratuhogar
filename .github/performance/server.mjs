// Loopback only. Use the real bundled storefront and the checkout tests' synthetic gateway.
import { createServer } from 'node:http';
import { readFileSync } from 'node:fs';
import { gzipSync } from 'node:zlib';
import { startFixture } from '../../tests/fixtures/offline-normal-http.cjs';

const remote = 'https://ljqwaovevfatkiigirhf.supabase.co';
const mime = { html:'text/html', js:'text/javascript', mjs:'text/javascript', css:'text/css',
  woff2:'font/woff2', svg:'image/svg+xml', jpeg:'image/jpeg', jpg:'image/jpeg',
  png:'image/png', webp:'image/webp', avif:'image/avif', webmanifest:'application/manifest+json' };

// User Timing captures a rendered product, even if the banner paints much earlier.
const marker = `<script>
new MutationObserver(function (_, observer) {
  const light = document.documentElement.hasAttribute('data-pth-light');
  const card = document.querySelector('#pth-quick[data-confirmed] article, #productos-container article');
  const search = document.querySelector('#pth-quick input') || document.getElementById('search-bar');
  if (!card?.querySelector('h3')?.textContent.trim() || !card.getClientRects().length ||
      !card.textContent.includes('USD') || !search || search.disabled) return;
  if (light && (card.getBoundingClientRect().top >= innerHeight || !search.getClientRects().length)) return;
  observer.disconnect();
  requestAnimationFrame(() => performance.mark(light ? 'pth-catalogue-light' : 'pth-catalogue'));
}).observe(document, { childList:true, subtree:true, attributes:true, attributeFilter:['class','hidden','data-confirmed','data-pth-quick'] });
</script>`;

export async function startCatalogue() {
  const images = readFileSync('scripts/active-catalog-images.txt','utf8').trim().split(/\r?\n/);
  const fixture = await startFixture();
  const { rows } = fixture.f;
  rows.productos = Array.from({length:134}, (_, i) => ({
    ...rows.productos[0], id:'item-'+i, nombre:'Cocina de inducción '+i, precio:30+i,
    thumbnail:'/img_productos/'+images[i % images.length]
  }));
  const server = createServer(async (req,res) => {
    try {
      const url = new URL(req.url, origin);
      const path = url.pathname;
      let body, type;
      if (path.startsWith('/functions/') || path.startsWith('/rest/')) {
        const chunks = [];
        for await (const chunk of req) chunks.push(chunk);
        const response = await fetch(fixture.origin+path+url.search, {
          method:req.method, body:chunks.length ? Buffer.concat(chunks) : undefined,
          headers:{'content-type':'application/json',accept:req.headers.accept || '*/*'}
        });
        res.statusCode = response.status;
        body = Buffer.from(await response.arrayBuffer());
        type = 'application/json';
      } else {
        const file = path === '/' ? 'index.html' : path.slice(1);
        if (file.includes('..') || !/^(index\.html|offline(?:-order|-catalog)?\.html|service-worker\.js|log\.jpeg|(?:js|css|assets|icons|img_productos)\/[\w./-]+|manifest\.webmanifest)$/.test(file)) {
          return res.writeHead(404).end();
        }
        type = mime[file.split('.').pop()];
        if (!type) return res.writeHead(404).end();
        body = readFileSync(file);
        if (type === 'text/javascript' || type === 'text/html') {
          let source = body.toString().replaceAll(remote,origin);
          if (file === 'index.html') {
            source = source.replace('<head>', '<head>'+marker);
            res.setHeader('Content-Security-Policy', "default-src 'self' 'unsafe-inline' 'unsafe-eval' data: blob:; connect-src 'self'");
          }
          body = Buffer.from(source);
        }
      }
      if (/^(text\/|application\/|image\/svg)/.test(type) && req.headers['accept-encoding']?.includes('gzip')) {
        body = gzipSync(body);
        res.setHeader('Content-Encoding','gzip');
      }
      res.setHeader('Content-Type',type);
      res.setHeader('Content-Length',body.length);
      res.end(body);
    } catch (error) {
      if (error.code !== 'ENOENT') console.error(error);
      res.writeHead(error.code === 'ENOENT' ? 404 : 500).end();
    }
  });
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  const origin = 'http://127.0.0.1:'+server.address().port;
  return {origin, async close() {
    server.closeAllConnections();
    server.close();
    await fixture.close();
    if (fixture.f.writes) throw Error('Unexpected writes on the test gateway');
  }};
}
