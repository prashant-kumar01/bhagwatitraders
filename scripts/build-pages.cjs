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
  ['</header>\n\n  <main', '</header>\n  <p class="static-notice">Learning project only. This static website cannot accept enquiries.</p>\n\n  <main'],
  ['      <a href="#enquire">Enquire</a>\n', ''],
  ['"/vendor/three/', '"./vendor/three/'],
  ['Now explore the real collection and tell us what you want to create.', 'Now explore the product collection.'],
  ['Confirm material, grade, sizes and pricing with our team.', 'Product details are illustrative.'],
]) {
  if (!html.includes(from)) throw new Error(`Cannot prepare static site: missing ${from}`);
  html = html.replaceAll(from, to);
}
for (const [start, end] of [
  ['        <div class="catalogue-outro">', '\n      </section>'],
  ['      <section id="enquire"', '\n    </section>\n  </main>'],
]) {
  const from = html.indexOf(start);
  const to = html.indexOf(end, from);
  if (from < 0 || to < 0) throw new Error(`Cannot prepare static site: missing ${start}`);
  html = html.slice(0, from) + html.slice(to);
}
fs.writeFileSync(index, html);
fs.appendFileSync(path.join(destination, 'styles.css'), `

/* The GitHub Pages build is a static learning site. */
body[data-site-mode="static"] a[href="#enquire"] { display: none; }
.static-notice { margin: 0; padding: .7rem 1rem; text-align: center; background: #e8dcc0; color: #3c3828; }
`);
console.log(`Static site prepared at ${destination}`);
