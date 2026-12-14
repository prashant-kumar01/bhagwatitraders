'use strict';

const fs = require('node:fs');
const path = require('node:path');

const root = path.resolve(__dirname, '..');
const destination = path.resolve(process.argv[2] || path.join(root, 'pages-site'));
const source = path.join(root, 'public');

if (destination === root || destination.startsWith(source + path.sep) || destination === source) {
  throw new Error('Choose an output directory outside the project root and public source directory.');
}
if (fs.existsSync(destination)) {
  throw new Error(`Output already exists: ${destination}. Choose a new directory to avoid overwriting files.`);
}

// Generate only the built-in sample catalogue, never the existing SQLite file or enquiries.
process.env.DB_FILE = ':memory:';
const { db } = require('../db');
const products = db.prepare('SELECT * FROM products ORDER BY id').all().map(product => ({
  ...product,
  stock_confirmed: 0,
  image_url: product.image_url.replace(/^\//, ''),
}));
db.close();

fs.cpSync(source, destination, { recursive: true, errorOnExist: true });
const vendor = path.join(destination, 'vendor', 'three');
fs.mkdirSync(path.join(vendor, 'build'), { recursive: true });
fs.mkdirSync(path.join(vendor, 'examples', 'jsm', 'controls'), { recursive: true });
fs.copyFileSync(path.join(root, 'node_modules/three/build/three.module.js'), path.join(vendor, 'build/three.module.js'));
fs.copyFileSync(path.join(root, 'node_modules/three/examples/jsm/controls/OrbitControls.js'), path.join(vendor, 'examples/jsm/controls/OrbitControls.js'));
fs.copyFileSync(path.join(root, 'node_modules/three/LICENSE'), path.join(vendor, 'LICENSE'));
fs.writeFileSync(path.join(destination, 'products.json'), JSON.stringify(products, null, 2) + '\n');

const index = path.join(destination, 'index.html');
let html = fs.readFileSync(index, 'utf8');
for (const [from, to] of [
  ['<body>', '<body data-site-mode="static">'],
  ['"/vendor/three/', '"./vendor/three/'],
  ['Send us your requirement, size or drawing. We reply with pricing and availability.', 'Enquiry submission is currently unavailable.'],
  ['<button class="btn primary" type="submit">Send enquiry</button>', '<button class="btn primary" type="submit" disabled aria-describedby="form-msg">Send enquiry</button>'],
  ['<p class="form-msg full" id="form-msg" role="alert"></p>', '<p class="form-msg full" id="form-msg" role="alert">Enquiry submission is currently unavailable.</p>'],
]) {
  if (!html.includes(from)) throw new Error(`Cannot prepare static site: missing ${from}`);
  html = html.replaceAll(from, to);
}
fs.writeFileSync(index, html);
console.log(`Static site prepared at ${destination}`);
