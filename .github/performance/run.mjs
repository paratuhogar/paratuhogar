import { mkdirSync } from 'node:fs';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { startCatalogue } from './server.mjs';

const runs = 3;
const dir = 'mobile-reports';
mkdirSync(dir, {recursive:true});
const catalogue = await startCatalogue();
async function run(command, flags) {
  try {
    const child = spawn(command, flags, {stdio:'inherit', timeout:240000});
    const [code,signal] = await once(child, 'close');
    if (code !== 0) throw Error(command+' failed ('+(signal || code)+')');
  } catch (error) {
    console.error(error.message);
    process.exitCode = 1;
  }
}

try {
  await run('sitespeed.io', [
    catalogue.origin+'/', '--mobile', '--plugins.add', 'analysisstorer', '--headless', '--video=false', '--visualMetrics=false',
    '--chrome.binaryPath', process.env.CHROME_PATH,
    '--chrome.chromedriverPath', process.env.CHROMEDRIVER_PATH,
    '--preScript', '.github/performance/slow.cjs',
    '-c', 'custom', '--downstreamKbps', '256', '--upstreamKbps', '128', '--latency', '450',
    '--browsertime.connectivity.alias', '256kbps', '--connectivity.engine', 'external',
    '--maxLoadTime', '60000', '-n', String(runs), '--outputFolder', dir+'/sitespeed'
  ]);
  for (let i = 1; i <= runs; i++) {
    await run('lighthouse', [
      catalogue.origin+'/', '--form-factor=mobile', '--only-categories=performance',
      '--throttling-method=simulate', '--chrome-flags=--headless --disable-dev-shm-usage',
      '--quiet', '--no-enable-error-reporting', '--output=json', '--output=html',
      '--output-path='+dir+'/lighthouse-'+i
    ]);
  }
} finally {
  await catalogue.close();
}
