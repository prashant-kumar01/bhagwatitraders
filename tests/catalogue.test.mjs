import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { existsSync, unlinkSync } from 'node:fs';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const require = createRequire(import.meta.url);

function initialise(file) {
  const result = spawnSync(process.execPath, ['-e', "const { db } = require('./db'); db.close();"], {
    cwd: root,
    env: { ...process.env, DB_FILE: file },
    encoding: 'utf8',
  });
  assert.equal(result.status, 0, result.stderr);
}

test('admin can confirm stock without an unrelated edit claiming availability', async () => {
  const file = path.join(tmpdir(), `bhagwati-catalogue-${randomUUID()}.db`);
  const previousFile = process.env.DB_FILE;
  const previousToken = process.env.ADMIN_TOKEN;
  process.env.DB_FILE = file;
  process.env.ADMIN_TOKEN = 'catalogue-test-token';
  const app = require('../server.js');
  const { db } = require('../db.js');
  const server = app.listen(0, '127.0.0.1');
  try {
    await new Promise((resolve, reject) => {
      server.once('listening', resolve);
      server.once('error', reject);
    });
    const url = `http://127.0.0.1:${server.address().port}/api/admin/products/9`;
    const product = db.prepare('SELECT * FROM products WHERE id = 9').get();
    const { in_stock, ...edit } = product;
    const update = async (body) => {
      const response = await fetch(url, {
        method: 'PUT',
        headers: { 'content-type': 'application/json', 'x-admin-token': 'catalogue-test-token' },
        body: JSON.stringify(body),
      });
      assert.equal(response.status, 200);
      return response.json();
    };
    assert.equal((await update(edit)).stock_confirmed, 0);
    const confirmed = await update({ ...edit, in_stock: false });
    assert.equal(confirmed.stock_confirmed, 1);
    assert.equal(confirmed.in_stock, false);
  } finally {
    await new Promise((resolve, reject) => server.close(err => err ? reject(err) : resolve()));
    db.close();
    if (previousFile === undefined) delete process.env.DB_FILE;
    else process.env.DB_FILE = previousFile;
    if (previousToken === undefined) delete process.env.ADMIN_TOKEN;
    else process.env.ADMIN_TOKEN = previousToken;
    for (const suffix of ['', '-wal', '-shm']) {
      if (existsSync(file + suffix)) unlinkSync(file + suffix);
    }
  }
});

test('photo catalogue upgrades existing data once and also seeds a fresh database', () => {
  const file = path.join(tmpdir(), `bhagwati-catalogue-${randomUUID()}.db`);
  try {
    initialise(file);
    let db = new DatabaseSync(file);
    assert.deepEqual(
      db.prepare('SELECT category, count(*) AS count FROM products GROUP BY category ORDER BY category').all().map(row => [row.category, row.count]),
      [['boards', 8], ['doors', 6], ['windows', 4]],
    );
    assert.equal(db.prepare('SELECT count(*) AS count FROM products WHERE stock_confirmed = 0').get().count, 10);
    for (const { image_url } of db.prepare('SELECT image_url FROM products').all()) {
      assert(existsSync(path.join(root, 'public', image_url)), `Missing photo: ${image_url}`);
    }

    db.exec(`
      DELETE FROM products WHERE id > 8;
      ALTER TABLE products DROP COLUMN stock_confirmed;
      INSERT INTO enquiries (product_id, name, phone) VALUES (1, 'Test customer', '1234567890');
      INSERT INTO products (name, category, wood_type, price_inr, image_url)
        VALUES ('Existing edited product', 'boards', 'Custom type', 1234, '/images/products/timberline-plywood.jpeg');
      PRAGMA user_version = 1;
    `);
    const existingId = db.prepare("SELECT id FROM products WHERE name = 'Existing edited product'").get().id;
    db.close();

    initialise(file);
    db = new DatabaseSync(file);
    assert.equal(db.prepare('SELECT count(*) AS count FROM products').get().count, 18);
    assert.equal(db.prepare('SELECT product_id FROM enquiries').get().product_id, 1);
    assert.equal(db.prepare('SELECT price_inr FROM products WHERE id = ?').get(existingId).price_inr, 1234);
    assert.equal(db.prepare('SELECT stock_confirmed FROM products WHERE id = ?').get(existingId).stock_confirmed, 1);
    assert.equal(db.prepare('SELECT count(*) AS count FROM products WHERE stock_confirmed = 0').get().count, 9);
    assert.equal(db.prepare("SELECT count(*) AS count FROM products WHERE image_url = '/images/products/timberline-plywood.jpeg'").get().count, 1);
    db.prepare("DELETE FROM products WHERE image_url = '/images/products/wood-steel-gold-plywood.jpeg'").run();
    db.close();

    initialise(file);
    db = new DatabaseSync(file);
    assert.equal(db.prepare('SELECT count(*) AS count FROM products').get().count, 17);
    assert.equal(db.prepare('PRAGMA user_version').get().user_version, 2);
    db.close();
  } finally {
    for (const suffix of ['', '-wal', '-shm']) {
      if (existsSync(file + suffix)) unlinkSync(file + suffix);
    }
  }
});
