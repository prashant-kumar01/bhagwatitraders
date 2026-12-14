import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const require = createRequire(import.meta.url);
const express = require('express');

test('static build serves a catalogue and local 3D assets under a repository path', async () => {
  const temp = mkdtempSync(path.join(tmpdir(), 'bhagwati-pages-'));
  const output = path.join(temp, 'site');
  let server;
  try {
    const build = spawnSync(process.execPath, ['scripts/build-pages.cjs', output], { cwd: root, encoding: 'utf8' });
    assert.equal(build.status, 0, build.stderr);
    const repeated = spawnSync(process.execPath, ['scripts/build-pages.cjs', output], { cwd: root, encoding: 'utf8' });
    assert.notEqual(repeated.status, 0);

    const app = express();
    app.use('/repository', express.static(output));
    server = app.listen(0, '127.0.0.1');
    await new Promise((resolve, reject) => {
      server.once('listening', resolve);
      server.once('error', reject);
    });
    const base = `http://127.0.0.1:${server.address().port}/repository/`;
    const html = await (await fetch(base)).text();
    assert.match(html, /data-site-mode="static"/);
    assert.match(html, /id="enquiry-form"/);
    assert.match(html, /type="submit" disabled aria-describedby="form-msg"/);
    assert.match(html, /Enquiry submission is currently unavailable/);
    assert.doesNotMatch(html, /Learning project only/);
    assert.match(html, /"\.\/vendor\/three\/build\/three\.module\.js"/);
    const products = await (await fetch(base + 'products.json')).json();
    assert.equal(products.length, 18);
    for (const product of products) {
      assert(!product.image_url.startsWith('/'));
      assert.equal((await fetch(base + product.image_url)).status, 200);
    }
    for (const asset of ['story.js', 'vendor/three/build/three.module.js', 'vendor/three/examples/jsm/controls/OrbitControls.js']) {
      assert.equal((await fetch(base + asset)).status, 200);
    }
    assert.equal((await fetch(base + 'data/bhagwati.db')).status, 404);
    assert.equal(JSON.parse(readFileSync(path.join(output, 'products.json'), 'utf8')).length, 18);
  } finally {
    if (server) await new Promise((resolve, reject) => server.close(err => err ? reject(err) : resolve()));
    rmSync(temp, { recursive: true, force: true });
  }
});
