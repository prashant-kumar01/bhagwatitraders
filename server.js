'use strict';

const path = require('node:path');
const crypto = require('node:crypto');
const express = require('express');
const { db, DB_FILE } = require('./db');

const app = express();
const PORT = Number(process.env.PORT) || 3000;
const ADMIN_TOKEN = process.env.ADMIN_TOKEN || '';
const CATEGORIES = ['boards', 'doors', 'windows', 'custom'];

app.disable('x-powered-by');
app.use(express.json({ limit: '50kb' }));
app.use('/vendor/three', express.static(path.join(__dirname, 'node_modules', 'three')));
app.use(express.static(path.join(__dirname, 'public')));

function requireAdmin(req, res, next) {
  if (!ADMIN_TOKEN) return res.status(403).json({ error: 'Admin access is disabled. Set ADMIN_TOKEN to enable it.' });
  const given = Buffer.from(String(req.get('x-admin-token') || ''));
  const expected = Buffer.from(ADMIN_TOKEN);
  if (given.length !== expected.length || !crypto.timingSafeEqual(given, expected)) {
    return res.status(401).json({ error: 'Invalid admin token.' });
  }
  next();
}

function toProduct(row) {
  return { ...row, in_stock: Boolean(row.in_stock) };
}

function validateProduct(body) {
  const errors = [];
  const str = (key, max = 200) => {
    const v = typeof body[key] === 'string' ? body[key].trim() : '';
    if (!v) errors.push(`${key} is required`);
    else if (v.length > max) errors.push(`${key} must be at most ${max} characters`);
    return v;
  };
  const name = str('name', 120);
  const wood = str('wood_type', 80);
  const category = str('category', 20);
  if (category && !CATEGORIES.includes(category)) errors.push(`category must be one of: ${CATEGORIES.join(', ')}`);
  const price = Number(body.price_inr);
  if (!Number.isInteger(price) || price < 0) errors.push('price_inr must be a whole number of 0 or more');
  const thickness = body.thickness_mm === undefined || body.thickness_mm === null || body.thickness_mm === ''
    ? null : Number(body.thickness_mm);
  if (thickness !== null && (!Number.isInteger(thickness) || thickness <= 0)) errors.push('thickness_mm must be a positive whole number');

  return {
    errors,
    product: {
      name, category, wood_type: wood,
      description: typeof body.description === 'string' ? body.description.trim().slice(0, 1000) : '',
      thickness_mm: thickness,
      size: typeof body.size === 'string' ? body.size.trim().slice(0, 60) : '',
      price_inr: price,
      unit: typeof body.unit === 'string' && body.unit.trim() ? body.unit.trim().slice(0, 20) : 'piece',
      in_stock: body.in_stock === false ? 0 : 1,
      image_url: typeof body.image_url === 'string' ? body.image_url.trim().slice(0, 300) : '',
    },
  };
}

// ---------- Public API ----------

app.get('/api/health', (req, res) => {
  res.json({ ok: true, database: DB_FILE });
});

app.get('/api/categories', (req, res) => {
  const rows = db.prepare(`
    SELECT category, COUNT(*) AS count FROM products GROUP BY category
  `).all();
  res.json(CATEGORIES.map(c => ({ category: c, count: rows.find(r => r.category === c)?.count ?? 0 })));
});

app.get('/api/products', (req, res) => {
  const where = [];
  const params = [];

  if (req.query.category) {
    if (!CATEGORIES.includes(req.query.category)) return res.status(400).json({ error: 'Unknown category.' });
    where.push('category = ?');
    params.push(req.query.category);
  }
  if (req.query.q) {
    const term = `%${String(req.query.q).trim().slice(0, 80)}%`;
    where.push('(name LIKE ? OR wood_type LIKE ? OR description LIKE ?)');
    params.push(term, term, term);
  }
  const sort = { price_asc: 'price_inr ASC', price_desc: 'price_inr DESC', newest: 'id DESC' }[req.query.sort] || 'id ASC';
  const sql = `SELECT * FROM products ${where.length ? 'WHERE ' + where.join(' AND ') : ''} ORDER BY ${sort}`;
  res.json(db.prepare(sql).all(...params).map(toProduct));
});

app.get('/api/products/:id', (req, res) => {
  const row = db.prepare('SELECT * FROM products WHERE id = ?').get(Number(req.params.id));
  if (!row) return res.status(404).json({ error: 'Product not found.' });
  res.json(toProduct(row));
});

app.post('/api/enquiries', (req, res) => {
  const b = req.body || {};
  const errors = [];
  const name = String(b.name || '').trim();
  const phone = String(b.phone || '').trim();
  const email = String(b.email || '').trim();
  const message = String(b.message || '').trim().slice(0, 1000);
  const quantity = b.quantity === undefined || b.quantity === '' ? 1 : Number(b.quantity);
  const productId = b.product_id ? Number(b.product_id) : null;

  if (!name || name.length > 100) errors.push('Name is required (max 100 characters).');
  if (!/^\+?[0-9 ()-]{7,20}$/.test(phone)) errors.push('A valid phone number is required.');
  if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) errors.push('Email address is not valid.');
  if (!Number.isInteger(quantity) || quantity < 1 || quantity > 10000) errors.push('Quantity must be between 1 and 10000.');
  if (productId !== null && !db.prepare('SELECT 1 FROM products WHERE id = ?').get(productId)) {
    errors.push('Selected product does not exist.');
  }
  if (errors.length) return res.status(400).json({ error: errors.join(' ') });

  const result = db.prepare(`
    INSERT INTO enquiries (product_id, name, phone, email, quantity, message)
    VALUES (?, ?, ?, ?, ?, ?)
  `).run(productId, name, phone, email, quantity, message);

  res.status(201).json({ id: Number(result.lastInsertRowid), message: 'Thank you. Our team will contact you shortly.' });
});

// ---------- Admin API (requires x-admin-token header) ----------

app.get('/api/admin/enquiries', requireAdmin, (req, res) => {
  const rows = db.prepare(`
    SELECT e.*, p.name AS product_name
    FROM enquiries e LEFT JOIN products p ON p.id = e.product_id
    ORDER BY e.id DESC LIMIT 200
  `).all();
  res.json(rows);
});

app.post('/api/admin/products', requireAdmin, (req, res) => {
  const { errors, product } = validateProduct(req.body || {});
  if (errors.length) return res.status(400).json({ error: errors.join('; ') });

  const result = db.prepare(`
    INSERT INTO products (name, category, wood_type, description, thickness_mm, size, price_inr, unit, in_stock, image_url)
    VALUES (@name, @category, @wood_type, @description, @thickness_mm, @size, @price_inr, @unit, @in_stock, @image_url)
  `).run(product);
  res.status(201).json(toProduct(db.prepare('SELECT * FROM products WHERE id = ?').get(Number(result.lastInsertRowid))));
});

app.put('/api/admin/products/:id', requireAdmin, (req, res) => {
  const id = Number(req.params.id);
  if (!db.prepare('SELECT 1 FROM products WHERE id = ?').get(id)) return res.status(404).json({ error: 'Product not found.' });
  const { errors, product } = validateProduct(req.body || {});
  if (errors.length) return res.status(400).json({ error: errors.join('; ') });

  db.prepare(`
    UPDATE products SET name = @name, category = @category, wood_type = @wood_type, description = @description,
      thickness_mm = @thickness_mm, size = @size, price_inr = @price_inr, unit = @unit,
      in_stock = @in_stock, image_url = @image_url,
      stock_confirmed = CASE WHEN @stock_supplied THEN 1 ELSE stock_confirmed END
    WHERE id = @id
  `).run({ ...product, id, stock_supplied: typeof req.body.in_stock === 'boolean' ? 1 : 0 });
  res.json(toProduct(db.prepare('SELECT * FROM products WHERE id = ?').get(id)));
});

app.delete('/api/admin/products/:id', requireAdmin, (req, res) => {
  const result = db.prepare('DELETE FROM products WHERE id = ?').run(Number(req.params.id));
  if (!result.changes) return res.status(404).json({ error: 'Product not found.' });
  res.status(204).end();
});

app.use('/api', (req, res) => res.status(404).json({ error: 'Not found.' }));

// Express 5 forwards async/sync errors here; malformed JSON also lands here.
app.use((err, req, res, next) => {
  if (err.type === 'entity.parse.failed') return res.status(400).json({ error: 'Malformed JSON body.' });
  if (err.type === 'entity.too.large') return res.status(413).json({ error: 'Request body too large.' });
  console.error(err);
  res.status(500).json({ error: 'Something went wrong. Please try again.' });
});

if (require.main === module) {
  app.listen(PORT, () => {
    console.log(`Bhagwati Industries running at http://localhost:${PORT}`);
    console.log(`SQLite database file: ${DB_FILE}`);
  });
}

module.exports = app;
