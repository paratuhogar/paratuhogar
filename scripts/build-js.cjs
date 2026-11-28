// Whitespace/comment reduction only: preserve names and disable optimizations.
const fs = require('node:fs');
const path = require('node:path');
const { minify } = require('terser');
const root = path.resolve(__dirname, '..');
const entries = ['storefront', 'storefront-extras', 'sales-tools'];
const options = { compress: false, mangle: false, format: { comments: false } };
// Async entry points only: retain names/signatures and every original body.
// Authentication, checkout submission and commercial calculations stay in core.
const deferredTools = [
  'loadProDashboard', 'loadFullDashboard', 'loadAnalyticsPro',
  'loadProtectedCustomerCount', 'loadGestorWarrantyCases',
  'loadAdminDataPass', 'loadMensajerosEnAdmin', 'loadTrafficAnalytics',
  'loadAdminReports', 'loadAdminCategorias',
  'exportToExcel', 'exportInventoryExcel', 'exportLogisticaExcel',
  // Optional read-only reviews and reports. Never submission,
  // credentials, vouchers/WhatsApp send, prices or commission calculations.
  'loadProductReviews', 'loadBeatrizPayoutRequests', 'renderRescueMissions'
];
async function splitStorefront(source) {
  const { ast } = await minify(source, { ...options, format: { ast: true, code: false } });
  const selected = deferredTools.map(name => {
    const matches = ast.body.filter(node => node.TYPE === 'Defun' && node.name.name === name);
    if (matches.length !== 1 || !matches[0].async) throw Error('Unsafe deferred entry: ' + name);
    return matches[0];
  });
  const bodies = selected.map(node => source.slice(node.start.pos, node.end.pos + 1));
  let core = source;
  for (const node of selected.sort((a,b) => b.start.pos - a.start.pos)) {
    const name = node.name.name;
    const facade = `async function ${name}(...args){return window.PTHAssets.invoke('storefrontTools', '${name}', this, args);}`;
    core = core.slice(0, node.start.pos) + facade + core.slice(node.end.pos + 1);
  }
  // No strict-mode change: these bodies originally execute as classic scripts.
  const tools = `(function(root){if(root.PTHStorefrontTools)return;\n${bodies.join('\n')}\nroot.PTHStorefrontTools=Object.freeze({${deferredTools.join(',')}});})(window);`;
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
async function build(check = false) {
  for (const entry of entries) {
    let source = fs.readFileSync(path.join(root, `js/${entry}.js`), 'utf8');
    if (entry === 'storefront') {
      const split = await splitStorefront(source);
      source = split.core;
      emit('storefront-tools', (await minify(split.tools, options)).code + '\n', check);
    }
    const output = (await minify(source, options)).code + '\n';
    emit(entry, output, check);
  }
}
if (require.main === module) build(process.argv.includes('--check')).catch(error => {
  console.error(error.message);
  process.exitCode = 1;
});
module.exports = { build };
