'use strict';

const fs = require('node:fs');
const path = require('node:path');
const { DatabaseSync } = require('node:sqlite');

const DB_FILE = process.env.DB_FILE || path.join(__dirname, 'data', 'bhagwati.db');

fs.mkdirSync(path.dirname(DB_FILE), { recursive: true });

const db = new DatabaseSync(DB_FILE);
db.exec('PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON;');

db.exec(`
  CREATE TABLE IF NOT EXISTS products (
    id          INTEGER PRIMARY KEY AUTOINCREMENT,
    name        TEXT    NOT NULL,
    category    TEXT    NOT NULL CHECK (category IN ('boards', 'doors', 'windows', 'custom')),
    wood_type   TEXT    NOT NULL,
    description TEXT    NOT NULL DEFAULT '',
    thickness_mm INTEGER,
    size        TEXT    NOT NULL DEFAULT '',
    price_inr   INTEGER NOT NULL CHECK (price_inr >= 0),
    unit        TEXT    NOT NULL DEFAULT 'sheet',
    in_stock    INTEGER NOT NULL DEFAULT 1,
    image_url   TEXT    NOT NULL DEFAULT '',
    created_at  TEXT    NOT NULL DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS enquiries (
    id          INTEGER PRIMARY KEY AUTOINCREMENT,
    product_id  INTEGER REFERENCES products(id) ON DELETE SET NULL,
    name        TEXT    NOT NULL,
    phone       TEXT    NOT NULL,
    email       TEXT    NOT NULL DEFAULT '',
    quantity    INTEGER NOT NULL DEFAULT 1,
    message     TEXT    NOT NULL DEFAULT '',
    created_at  TEXT    NOT NULL DEFAULT (datetime('now'))
  );
`);

const photoCatalogue = [
  ['Commercial Plywood 18mm', 'Natural-Face Plywood Sheet', 'boards', 'A single wood-faced sheet with a natural finish. Enquire for available grades, sizes and thicknesses.', 'natural-plywood-sheet.jpeg'],
  ['Marine Plywood 12mm', 'Warehouse Plywood Sheets', 'boards', 'Plywood sheets pictured alongside stacked warehouse stock. Confirm the grade and dimensions with our team.', 'warehouse-plywood.jpeg'],
  ['MDF Board 16mm', 'Branded Plywood Sheet', 'boards', 'A branded wood-faced sheet from our photo collection. Ask our team about specifications and availability.', 'branded-plywood-sheet.jpeg'],
  ['Block Board 19mm', 'Layered Plywood Stack', 'boards', 'Stacked plywood sheets showing their layered edges and smooth faces. Sizes, thicknesses and pricing on enquiry.', 'layered-plywood-stack.webp'],
  ['Flush Door Skin 35mm', 'Decorative Floral Door', 'doors', 'A dark-finish door with golden floral detailing. Enquire about this design and available specifications.', 'decorative-floral-door.jpg'],
  ['Teak Panel Door', 'Natural Wood Panel Door', 'doors', 'A natural-look door with vertical panel detailing and a dark handle. Confirm wood type, finish and size before ordering.', 'natural-panel-door.jpeg'],
  ['Sal Wood Window Frame', 'Divided-Light Wooden Window', 'windows', 'A warm-finish wooden window with divided glass panes. Enquire about wood options, fittings and dimensions.', 'divided-light-window.jpeg'],
  ['Teak Casement Window', 'Wooden Window with Canopy', 'windows', 'A wooden window with a projecting top canopy and matching sill. Ask our team about sizes and finish options.', 'canopy-window.jpeg'],
].map(([previousName, name, category, description, image]) => ({
  previousName, name, category, description,
  wood_type: 'Confirm with our team',
  thickness_mm: null,
  size: 'Sizes on enquiry',
  price_inr: 0,
  unit: category === 'boards' ? 'sheet' : 'piece',
  image_url: '/images/products/' + image,
}));

const additionalPhotos = [
  ['Timberline Branded Plywood Sheet', 'boards', 'A Timberline-branded plywood sheet. Confirm grade, dimensions and availability with our team.', 'timberline-plywood.jpeg'],
  ['Wood Steel Gold Plywood Sheet', 'boards', 'A Wood Steel Gold branded plywood sheet. Enquire for specifications and availability.', 'wood-steel-gold-plywood.jpeg'],
  ['Wood-Faced Branded Board', 'boards', 'A wood-faced branded board. Ask our team about its material, grade and dimensions.', 'wood-faced-branded-board.jpeg'],
  ['Dark-Face Plywood Sheet', 'boards', 'A dark-faced plywood sheet with visible layered edges. Confirm specifications with our team.', 'dark-face-plywood.jpeg'],
  ['Raised Panel Wooden Door', 'doors', 'A wooden door with raised rectangular panels. Enquire about material, size and finish.', 'raised-panel-door.jpeg'],
  ['Plain Wood-Finish Door', 'doors', 'A plain wood-finish door with a dark handle. Confirm material, dimensions and finish.', 'plain-wood-finish-door.jpeg'],
  ['Carved Decorative Wooden Door', 'doors', 'A light-finish door with a carved decorative design. Enquire about available specifications.', 'carved-decorative-door.jpeg'],
  ['Multi-Panel Wooden Door', 'doors', 'A wooden door with multiple inset panels. Ask our team about materials and dimensions.', 'glazed-panel-door.jpeg'],
  ['Wide Two-Panel Wooden Window', 'windows', 'A wooden window with two panels. Confirm dimensions and fittings with our team.', 'sliding-wooden-window.jpeg'],
  ['Two-Panel Wooden Window', 'windows', 'A wooden window with two panels. Enquire about dimensions, fittings and finish.', 'two-panel-wooden-window.jpeg'],
].map(([name, category, description, image]) => ({
  name, category, description,
  wood_type: 'Confirm with our team',
  thickness_mm: null,
  size: 'Sizes on enquiry',
  price_inr: 0,
  unit: category === 'boards' ? 'sheet' : 'piece',
  image_url: '/images/products/' + image,
}));

function initialiseCatalogue() {
  db.exec('BEGIN');
  try {
    const { count } = db.prepare('SELECT COUNT(*) AS count FROM products').get();
    if (count === 0) {
      const insert = db.prepare(`
        INSERT INTO products (name, category, wood_type, description, thickness_mm, size, price_inr, unit, image_url)
        VALUES (@name, @category, @wood_type, @description, @thickness_mm, @size, @price_inr, @unit, @image_url)
      `);
      for (const { previousName, ...product } of photoCatalogue) insert.run(product);
    }

    const { user_version: version } = db.prepare('PRAGMA user_version').get();
    if (version < 1) {
      // Upgrade the original unillustrated samples once, preserving their IDs.
      const update = db.prepare(`
        UPDATE products SET name = @name, wood_type = @wood_type, description = @description,
          thickness_mm = @thickness_mm, size = @size, price_inr = @price_inr, unit = @unit, image_url = @image_url
        WHERE name = @previousName AND category = @category AND image_url = ''
      `);
      for (const product of photoCatalogue) update.run(product);
      db.exec(`
        DELETE FROM products WHERE name = 'Custom Wooden Item' AND category = 'custom'
          AND image_url = '' AND price_inr = 0
          AND NOT EXISTS (SELECT 1 FROM enquiries WHERE enquiries.product_id = products.id);
        PRAGMA user_version = 1;
      `);
    }
    if (version < 2) {
      db.exec('ALTER TABLE products ADD COLUMN stock_confirmed INTEGER NOT NULL DEFAULT 1');
      const insert = db.prepare(`
        INSERT INTO products (name, category, wood_type, description, thickness_mm, size, price_inr, unit, image_url, stock_confirmed)
        SELECT @name, @category, @wood_type, @description, @thickness_mm, @size, @price_inr, @unit, @image_url, 0
        WHERE NOT EXISTS (SELECT 1 FROM products WHERE image_url = @image_url)
      `);
      for (const product of additionalPhotos) insert.run(product);
      db.exec('PRAGMA user_version = 2');
    }
    db.exec('COMMIT');
  } catch (err) {
    db.exec('ROLLBACK');
    throw err;
  }
}

initialiseCatalogue();

module.exports = { db, DB_FILE };
