import test from 'node:test';
import assert from 'node:assert/strict';
import { cp, mkdtemp, mkdir, readFile, writeFile, chmod, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { execFileSync, spawnSync } from 'node:child_process';

const root = new URL('../', import.meta.url);
const git = (cwd, ...args) => execFileSync('git', args, { cwd, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }).trim();

async function fixture(t) {
  const dir = await mkdtemp(join(tmpdir(), 'pth-seo-publish-'));
  t.after(() => rm(dir, { recursive: true, force: true }));
  const origin = join(dir, 'origin.git'), work = join(dir, 'work'), bin = join(dir, 'bin');
  await mkdir(work); await mkdir(bin);
  git(dir, 'init', '--bare', '--initial-branch=main', origin);
  git(work, 'init', '--initial-branch=main');
  git(work, 'config', 'user.name', 'SEO test');
  git(work, 'config', 'user.email', 'test@example.invalid');
  await mkdir(join(work, 'producto')); await mkdir(join(work, 'categoria'));
  await writeFile(join(work, 'producto/manifest.json'), '[]');
  await writeFile(join(work, 'categoria/index.html'), 'category');
  await writeFile(join(work, 'sitemap.xml'), '<urlset/>');
  git(work, 'add', '.'); git(work, 'commit', '-m', 'Initial');
  git(work, 'remote', 'add', 'origin', origin); git(work, 'push', '-u', 'origin', 'main');
  // Read the actual workflow's publication step, including the original broken
  // inline implementation. Only the external GitHub API is replaced; Git is real.
  const workflow = await readFile(new URL('.github/workflows/seo-products.yml', root), 'utf8');
  const block = [...workflow.matchAll(/^        run: \|\n((?:          .*\n|\n)+)/gm)].at(-1)?.[1];
  assert.ok(block, 'publication step exists');
  try { await cp(new URL('.github/scripts', root), join(work, '.github/scripts'), { recursive: true }); }
  catch (error) { if (error.code !== 'ENOENT') throw error; }
  const log = join(dir, 'api.log');
  await writeFile(log, '');
  await writeFile(join(bin, 'gh'), `#!/bin/sh
printf '%s\\n' "$*" >> "$API_LOG"
case "$*" in
  *'--method POST'*) exit "\u0024{POST_EXIT:-0}" ;;
  *) printf '%s\\n' "$DEPLOYED_SHA" ;;
esac
`);
  await chmod(join(bin, 'gh'), 0o755);
  const initial = git(work, 'rev-parse', 'HEAD');
  return { work, origin, initial, async run(env = {}) {
    const result = spawnSync('bash', ['-e', '-o', 'pipefail', '-c', block.replace(/^          /gm, '')], {
      cwd: work, encoding: 'utf8', env: { ...process.env, PATH: `${bin}:${process.env.PATH}`,
        GITHUB_REPOSITORY: 'paratuhogar/paratuhogar', API_LOG: log, DEPLOYED_SHA: 'old-deployment', ...env }
    });
    const calls = (await readFile(log, 'utf8')).trim().split('\n').filter(Boolean);
    return { ...result, posts: calls.filter(line => line.includes('--method POST')), calls };
  } };
}

test('un catálogo sin cambios recupera un despliegue anterior pendiente', async t => {
  const f = await fixture(t), result = await f.run();
  assert.equal(result.status, 0, result.stderr);
  assert.equal(result.posts.length, 1, 'request Pages even without another SEO commit');
  assert.equal(git(f.work, 'rev-parse', 'HEAD'), f.initial, 'do not create an empty commit');
});

test('una ficha nueva se publica aunque sea el único archivo cambiado', async t => {
  const f = await fixture(t);
  await mkdir(join(f.work, 'producto/bomba-saco'));
  await writeFile(join(f.work, 'producto/bomba-saco/index.html'), '<h1>Bomba SACO</h1>');
  await writeFile(join(f.work, 'unrelated.txt'), 'must stay local');
  const result = await f.run();
  assert.equal(result.status, 0, result.stderr);
  assert.equal(git(f.origin, 'show', 'main:producto/bomba-saco/index.html'), '<h1>Bomba SACO</h1>');
  assert.equal(result.posts.length, 1);
  assert.doesNotMatch(git(f.origin, 'ls-tree', '-r', '--name-only', 'main'), /unrelated|\.github/);
});

test('no se vuelve a desplegar el mismo commit si Pages ya lo tiene publicado', async t => {
  const f = await fixture(t), result = await f.run({ DEPLOYED_SHA: f.initial });
  assert.equal(result.status, 0, result.stderr);
  assert.equal(result.posts.length, 0);
  assert.equal(git(f.work, 'rev-parse', 'HEAD'), f.initial);
});

test('un error al solicitar Pages hace fallar la tarea para que no anuncie éxito falso', async t => {
  const f = await fixture(t), result = await f.run({ POST_EXIT: '1' });
  assert.notEqual(result.status, 0, 'surface the publication error');
  assert.equal(result.posts.length, 1);
});

test('una publicación concurrente se conserva antes de subir las fichas', async t => {
  const f = await fixture(t), other = join(f.work, '..', 'other');
  git(f.work, 'clone', f.origin, other);
  git(other, 'config', 'user.name', 'Other publisher');
  git(other, 'config', 'user.email', 'other@example.invalid');
  await writeFile(join(other, 'index.html'), '<h1>Concurrent release</h1>');
  git(other, 'add', 'index.html'); git(other, 'commit', '-m', 'Concurrent release'); git(other, 'push');
  await writeFile(join(f.work, 'sitemap.xml'), '<urlset><url/></urlset>');
  const result = await f.run();
  assert.equal(result.status, 0, result.stderr);
  assert.equal(git(f.origin, 'show', 'main:index.html'), '<h1>Concurrent release</h1>');
  assert.equal(git(f.origin, 'show', 'main:sitemap.xml'), '<urlset><url/></urlset>');
  assert.equal(result.posts.length, 1);
});
