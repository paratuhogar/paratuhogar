// Preserve globals, named functions, CSS hooks and public entrypoints.
// Keep property names and the public API intact.
const fs = require('node:fs');
const path = require('node:path');
const { minify } = require('terser');
const root = path.resolve(__dirname, '..');
const entries = ['storefront', 'storefront-extras', 'sales-tools'];
const options = { compress: false, mangle: false, format: { comments: false } };
// Retain names/signatures and every original body.
// Authentication, checkout submission and commercial calculations stay in core.
const deferredTools = [
  'loadProDashboard', 'loadReferralNotices', 'loadAnalyticsPro',
  'loadProtectedCustomerCount', 'loadGestorWarrantyCases',
  'loadAdminDataPass', 'loadOlderLogistics', 'loadMensajerosEnAdmin', 'loadTrafficAnalytics',
  'loadAdminReports', 'loadAdminCategorias',
  'exportToExcel', 'exportInventoryExcel', 'exportLogisticaExcel',
  // Optional read-only reviews and reports. Never submission,
  // credentials, vouchers/WhatsApp send, prices or commission calculations.
  'loadProductReviews', 'loadBeatrizPayoutRequests', 'renderRescueMissions'
];
// These renderers share the module that first loads the admin orders.
// Keep filter and page changes synchronous once the panel has loaded.
const adminRenderers = [
  'renderAdminLogistica', 'populateLogisticaFilters', 'updateAdminStats',
  'renderAdminMensajerosEquipo', 'renderAdminCortes', 'renderAdminInventario',
  'populateInventarioProveedorFilter', 'renderAdminReports', 'renderAdminCategorias',
  'calculateProductSales', 'renderProductSalesTable'
];
async function splitStorefront(source) {
  const { ast } = await minify(source, { ...options, format: { ast: true, code: false } });
  const names = [...deferredTools, ...adminRenderers];
  const selected = names.map(name => {
    const matches = ast.body.filter(node => node.TYPE === 'Defun' && node.name.name === name);
    if (matches.length !== 1 || !!matches[0].async !== deferredTools.includes(name)) throw Error('Unsafe deferred entry: ' + name);
    return matches[0];
  });
  const bodies = selected.map(node => source.slice(node.start.pos, node.end.pos + 1));
  let core = source;
  for (const node of selected.sort((a,b) => b.start.pos - a.start.pos)) {
    const name = node.name.name;
    const invoke = `return window.PTHAssets.invoke('storefrontTools', '${name}', this, args);`;
    const facade = node.async
      ? `async function ${name}(...args){${invoke}}`
      : `function ${name}(...args){if(window.PTHStorefrontTools)return window.PTHStorefrontTools.${name}(...args);if(window.PTHWorkView?.isAdminView(window.currentUserData))${invoke}}`;
    core = core.slice(0, node.start.pos) + facade + core.slice(node.end.pos + 1);
  }
  // No strict-mode change: these bodies originally execute as classic scripts.
  const tools = `(function(root){if(root.PTHStorefrontTools)return;\n${bodies.join('\n')}\nroot.PTHStorefrontTools=Object.freeze({${names.join(',')}});})(window);`;
  return { core, tools };
}
function emit(entry, output, check) {
  const target = path.join(root, `js/${entry}.min.js`);
  if (check) {
    if (!fs.existsSync(target) || fs.readFileSync(target, 'utf8') !== output) {
      throw Error(`Rebuild js/${entry}.min.js with npm run build:js.`);
    }
  } else fs.writeFileSync(target, output);
}
// Only classic, self-contained helpers. Leave the SDK, signed gateway,
// mutable photo map and modules shared with standalone offline pages separate.
const startup = [
  'catalog-search',
  'mini-photos',
  'icon-names',
  'icon-font',
  'gestor-guide',
  'work-welcome',
  'admin-panel-data',
  'product-availability-form',
  'product-description-editor',
  'checkout-submit-guard',
  'checkout-recovery',
  'affiliate-links',
  'short-links',
  'gestor-invitation',
  'coupon-economics',
  'coupons',
  'public-name-editor',
  'offline-storefront-adapter',
  'feedback-announcement',
  'product-description-loader',
  'admin-work-view',
  'admin-push-links',
  'gestor-questionnaire',
  'gestor-registration-steps',
  'checkout-confirmation',
  'catalogue-start',
];
async function build(check = false) {
  // Start the anonymous read in the first bytes of HTML. Use the same source
  // as the offline reader, including its field allowlist, timeouts and paging.
  const publicReader = fs.readFileSync(path.join(root,'js/public-catalog-api.js'),'utf8');
  const early = '(function(window){'+publicReader+'\nreturn window.PTHPublicCatalog.available(!params.get("catalog_q")).catch(()=>null);})({fetch:fetch.bind(globalThis)})';
  const earlyCode = (await minify('window.PTHQuickProducts='+early, { ...options, mangle:true })).code;
  const home = path.join(root,'index.html');
  const html = fs.readFileSync(home, 'utf8');
  const marker = /\/\* quick-read:start \*\/[\s\S]*?\/\* quick-read:end \*\//g;
  if (html.match(marker)?.length !== 1) throw Error('Missing unique quick-read markers');
  const theme = /\/\* theme:start \*\/[\s\S]*?\/\* theme:end \*\//g;
  if (html.match(theme)?.length !== 1) throw Error('Missing unique theme markers');
  const themeCode = (await minify(fs.readFileSync(path.join(root,'js/theme.js'),'utf8'),{...options,mangle:true})).code;
  const pagePath = path.join(root,'templates/product-page.html');
  const page = fs.readFileSync(pagePath,'utf8');
  if (page.match(theme)?.length !== 1) throw Error('Missing unique product theme markers');
  const embedTheme = () => '/* theme:start */'+themeCode+'/* theme:end */';
  const updatedPage = page.replace(theme, embedTheme);
  if (page !== updatedPage) {
    if (check) throw Error('Rebuild the product theme with npm run build:js.');
    fs.writeFileSync(pagePath, updatedPage);
  }
  const output = html.replace(marker, () => '/* quick-read:start */'+earlyCode+'/* quick-read:end */')
    .replace(theme, embedTheme);
  if (html !== output) {
    if (check) throw Error('Rebuild the early catalogue request with npm run build:js.');
    fs.writeFileSync(home, output);
  }

  // Private helper instances: never replace the full store's session, referral
  // provenance or pending reads if this optional script arrives late.
  const quick = ['catalog-search','mini-photos','affiliate-links','low-connectivity','public-catalog-api','quick-catalogue']
    .map(name => fs.readFileSync(path.join(root,'js',name+'.js'),'utf8')).join(';\n');
  const isolated = '(function(window){'+quick+'\n})({location:location,atob:atob.bind(globalThis),localStorage:localStorage,fetch:fetch.bind(globalThis)});';
  emit('quick-catalogue', (await minify(isolated, { ...options, mangle:true })).code+'\n', check);
  // The fast sales view shares the signed gateway and the existing cart
  // draft and thumbnail helpers. The deferred gateway attaches the SDK later.
  const sales = ['catalog-search','low-connectivity','mini-photos','catalog-stock-dates','sales-start']
    .map(name => fs.readFileSync(path.join(root,'js',name+'.js'),'utf8')).join(';\n');
  const boot = '(function(){if(!window.PTHSecureData || window.PTHStoreReady)return;'+sales+'\n})();';
  emit('sales-start', (await minify(boot, { ...options, mangle:true })).code+'\n', check);
  // Keep the gateway standalone so early session restoration and deferred
  // startup reuse one request. Preserve function names for diagnostics.
  const gateway = fs.readFileSync(path.join(root,'js/secure-data.js'),'utf8');
  const gatewayBuild = await minify(gateway, { ...options, mangle: { keep_fnames:true, keep_classnames:true } });
  emit('secure-data', gatewayBuild.code + '\n', check);
  // Keep the pending queue UI standalone and preserve names for diagnostics.
  const pending = fs.readFileSync(path.join(root,'js/pending-checkout-storefront.js'),'utf8');
  const pendingBuild = await minify(pending, { ...options, mangle: { keep_fnames:true, keep_classnames:true } });
  emit('pending-checkout-storefront', pendingBuild.code + '\n', check);
  const scripts = [];
  for (const name of startup) {
    const input = fs.readFileSync(path.join(root, 'js', name + '.js'), 'utf8');
    // Parse independently to preserve each module's directives and boundaries.
    const { code } = await minify(input, { ...options, mangle: { keep_fnames: true, keep_classnames: true } });
    scripts.push(code);
  }
  emit('storefront-support', scripts.join(';\n') + '\n', check);

  for (const entry of entries) {
    let source = fs.readFileSync(path.join(root, `js/${entry}.js`), 'utf8');
    if (entry === 'storefront') {
      const split = await splitStorefront(source);
      // Share one download with core so the customer cards mount only once.
      source = fs.readFileSync(path.join(root,'js/catalog-stock-dates.js'),'utf8') + ';\n' + split.core + ';\n' + fs.readFileSync(path.join(root,'js/shop-flow.js'),'utf8') + ';\n' + fs.readFileSync(path.join(root,'js/sala.js'),'utf8');
      emit('storefront-tools', (await minify(split.tools, options)).code + '\n', check);
    }
    const settings = entry === 'storefront' || entry === 'storefront-extras'
      ? {
          ...options,
          compress: { defaults: false, booleans: true, join_vars: true },
          mangle: { keep_fnames: true, keep_classnames: true }
        }
      : options;
    const output = (await minify(source, settings)).code + '\n';
    emit(entry, output, check);
  }
}
if (require.main === module) build(process.argv.includes('--check')).catch(error => {
  console.error(error.message);
  process.exitCode = 1;
});
module.exports = { build };
