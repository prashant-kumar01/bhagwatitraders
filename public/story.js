import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { COLLECTION_LOG_COUNT, drawLogistics, drawTimberLog, drawWorker, getLogisticsState, getYardCamera, getCollectionState } from './logistics.js';
import { createLandscape } from './landscape.js';
import { getLogConversionState, getFactoryStage, getFactoryCameraSettings } from './production.js';
import { getDeliveryState, drawDelivery } from './dispatch.js';
import { createGodown, getGodownState } from './godown.js';

const BACKUP_VIDEO_SRC = 'https://d2ol7oe51mr4n9.cloudfront.net/user_38xzZboKViGWJOttwIXH07lWA1P/409763c0-95f4-49d3-a601-dc564d55072b.mp4';
const useBackupVideo = new URLSearchParams(location.search).get('logistics') === 'backup';
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;

const clamp = (n, lo = 0, hi = 1) => Math.max(lo, Math.min(hi, n));
const smooth = (x) => { const t = clamp(x); return t * t * (3 - 2 * t); };
const rnd = (n) => { const x = Math.sin(n * 12.9898) * 43758.5453; return x - Math.floor(x); };

const story = document.getElementById('story');
const storyTimeline = document.getElementById('story-timeline');
const factoryRunway = document.getElementById('factory-runway');
const showroomRunway = document.getElementById('showroom-runway');
const showroomTransition = document.getElementById('showroom-transition');
const showroomWash = document.getElementById('showroom-wash');
const catalogue = document.getElementById('catalogue');
const forestCanvas = document.getElementById('forest');
const logisticsCanvas = document.getElementById('logistics');
const logisticsCtx = logisticsCanvas.getContext('2d');
const dispatchCanvas = document.getElementById('dispatch');
const dispatchCtx = dispatchCanvas.getContext('2d');
const dispatchCopy = document.getElementById('dispatch-copy');
const deliveryTitle = document.getElementById('delivery-title');
const deliveryDetail = document.getElementById('delivery-detail');
const godownEl = document.getElementById('godown');
const godownHud = document.getElementById('godown-hud');
const godownButtons = [...document.querySelectorAll('[data-godown-view]')];
const godownCopy = {
  all: 'Godown',
  boards: 'Boards',
  doors: 'Doors',
  windows: 'Windows',
};
let selectedGodownZone = null;
let guidedGodownZone = 'all';
godownButtons.forEach(button => button.addEventListener('click', () => {
  selectedGodownZone = button.dataset.godownView;
}));
const deliveryCopy = {
  loading: ['Finished boards, ready to travel.'],
  secured: ['Loaded. Secured. Ready.'],
  driving: ['On the way to Bhagwati Godown.'],
  arrived: ['Welcome to Bhagwati Godown.'],
  unloading: ['From the trailer into storage.'],
  stored: ['Delivered. Now step inside.'],
};
const video = document.getElementById('kv-video');
const factoryEl = document.getElementById('factory');
const factoryHeader = document.querySelector('.factory-header');
const factoryViewbar = document.querySelector('.factory-copy .factory-viewbar');
const siteHeader = document.querySelector('.site-header');
const chapters = [...story.querySelectorAll('.chapter')];
const productInfo = document.getElementById('product-info');
const scrollHint = document.getElementById('scroll-hint');
const videoNote = document.getElementById('video-note');
const logisticsStep = document.getElementById('logistics-step');
const logisticsCopy = {
  grip: 'The carrier grips a bundle of logs from the collection yard.',
  lift: 'The carrier lifts the timber clear of the stockpile.',
  transfer: 'The boom carries the logs across to the waiting truck.',
  lower: 'The timber is lowered onto the trailer.',
  secure: 'The carrier releases the bundle and the load is secured.',
  drive: 'Loaded and ready: our truck heads to Bhagwati Factory.',
  arrived: 'The loaded truck has arrived at Bhagwati Factory.',
};
if (useBackupVideo) logisticsStep.textContent = 'Backup freight footage is enabled for this preview.';

// ---------- Chapters 1–2: forest and felling (canvas) ----------
const ctx = forestCanvas.getContext('2d');
let W = 0, H = 0;
let landscape;
const grovePointer = { x: 0, y: 0, targetX: 0, targetY: 0 };
const yardDetail = document.getElementById('yard-detail');
const collectionStatus = document.getElementById('collection-status');
const yardButtons = [...document.querySelectorAll('[data-yard-area]')];
const yardAreas = [
  'Freshly gathered timber is checked here before joining the stock.',
  'Logs are grouped and supported on bearers, leaving clear handling aisles.',
  'The dispatch stack is prepared for the carrier and the journey to our factory.',
];
let activeYardArea = 0;
let grovePress = null;

function selectYardArea(index) {
  activeYardArea = index;
  yardButtons.forEach((button, i) => button.setAttribute('aria-pressed', String(i === index)));
  yardDetail.textContent = yardAreas[index];
}
yardButtons.forEach((button, index) => button.addEventListener('click', () => selectYardArea(index)));

function yardAreaAt(event) {
  const bounds = forestCanvas.getBoundingClientRect();
  if (p < 0.38 || p >= 0.49) return -1;
  const camera = getYardCamera(W, H, clamp((p - 0.45) / 0.11));
  if (p < 0.45) camera.cameraX = getCollectionState(clamp((p - 0.36) / 0.09)).cameraX;
  const x = (event.clientX - bounds.left - camera.x) / camera.scale + camera.cameraX;
  const y = (event.clientY - bounds.top - camera.y) / camera.scale;
  return y >= 450 && y <= 533 ? [-350, -40, 270].findIndex(centre => x >= centre - 130 && x <= centre + 160) : -1;
}
forestCanvas.addEventListener('pointermove', (event) => {
  const bounds = forestCanvas.getBoundingClientRect();
  grovePointer.targetX = clamp((event.clientX - bounds.left) / bounds.width * 2 - 1, -1, 1);
  grovePointer.targetY = clamp((event.clientY - bounds.top) / bounds.height * 2 - 1, -1, 1);
  forestCanvas.style.cursor = yardAreaAt(event) >= 0 ? 'pointer' : 'default';
}, { passive: true });
forestCanvas.addEventListener('pointerleave', () => {
  grovePointer.targetX = 0;
  grovePointer.targetY = 0;
  grovePress = null;
});
forestCanvas.addEventListener('pointerdown', (event) => {
  grovePress = { x: event.clientX, y: event.clientY };
}, { passive: true });
forestCanvas.addEventListener('pointercancel', () => { grovePress = null; });
forestCanvas.addEventListener('pointerup', (event) => {
  if (!grovePress) return;
  const moved = Math.hypot(event.clientX - grovePress.x, event.clientY - grovePress.y);
  grovePress = null;
  const area = yardAreaAt(event);
  if (moved < 8 && area >= 0) selectYardArea(area);
});
const trees = Array.from({ length: 13 }, (_, i) => ({
  x: 0.05 + i * (0.9 / 12) + (rnd(i) - 0.5) * 0.02,
  h: 0.43 + rnd(i + 7) * 0.23,
  dir: rnd(i + 3) < 0.5 ? -1 : 1,
  start: 0.16 + i * 0.008,
  phase: rnd(i + 11) * Math.PI * 2,
}));

function resizeForest() {
  const dpr = Math.min(devicePixelRatio || 1, 2);
  W = forestCanvas.clientWidth;
  H = forestCanvas.clientHeight;
  if (!W || !H) return;
  forestCanvas.width = Math.round(W * dpr);
  forestCanvas.height = Math.round(H * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  logisticsCanvas.width = forestCanvas.width;
  logisticsCanvas.height = forestCanvas.height;
  logisticsCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
  dispatchCanvas.width = forestCanvas.width;
  dispatchCanvas.height = forestCanvas.height;
  dispatchCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
  landscape = createLandscape(W, H);
}

function drawYardScene(g, progress, time) {
  drawLogistics(g, W, H, getLogisticsState((progress - 0.56) / 0.34), {
    yard: landscape.yard,
    trees: landscape.trees,
    entry: clamp((progress - 0.45) / 0.11),
    activeArea: activeYardArea,
    gathered: smooth((progress - 0.33) / 0.03),
    collectionProgress: clamp((progress - 0.36) / 0.09),
    collectionArrival: smooth((progress - 0.33) / 0.03),
    vehicleReveal: smooth((progress - 0.45) / 0.025),
    time,
  });
}

function drawTimberYard(p, t) {
  const reveal = smooth((p - 0.32) / 0.06);
  if (!reveal) return;
  ctx.save();
  ctx.globalAlpha = reveal;
  drawYardScene(ctx, p, t);
  ctx.restore();
}

function drawTree(x, y, h, lean, index) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(lean);
  ctx.drawImage(landscape.trees[index % landscape.trees.length], -h * 180 / 548, -h, h * 360 / 548, h * 560 / 548);
  ctx.restore();
}

function drawForest(t, p) {
  if (!W) return;
  const groundY = H * 0.8;
  const s = Math.max(6, H * 0.022);
  grovePointer.x += (grovePointer.targetX - grovePointer.x) * 0.06;
  grovePointer.y += (grovePointer.targetY - grovePointer.y) * 0.06;
  const pointerX = grovePointer.x;
  const pointerY = grovePointer.y;
  ctx.drawImage(landscape.forest, -8 + pointerX * 4, -5 + pointerY * 2, W + 16, H + 10);

  for (const [index, tr] of trees.entries()) {
    if (W <= 600 && ![0, 2, 6, 10, 12].includes(index)) continue;
    const f = smooth((p - tr.start) / 0.07);
    const x = tr.x * W + pointerX * (3 + rnd(index + 9) * 5);
    const h = tr.h * H;
    const nearby = Math.max(0, 1 - Math.abs(tr.x - (pointerX + 1) / 2) * 3);
    const sway = Math.sin(t * 0.6 + tr.phase) * 0.009 + pointerX * nearby * 0.018;
    const lean = (1 - f) * sway + f * tr.dir * (Math.PI / 2) * 0.98;
    ctx.fillStyle = 'rgba(17,41,26,.17)';
    ctx.beginPath();
    ctx.ellipse(x + h * 0.09, groundY + 3, h * 0.22, h * 0.028, 0.08, 0, Math.PI * 2);
    ctx.fill();
    if (f >= 1) {
      drawTimberLog(ctx, tr.dir > 0 ? x : x - h * 0.45, groundY + 5, h * 0.45, s * 0.4);
      ctx.fillStyle = '#8a6240';
      ctx.beginPath();
      ctx.ellipse(x, groundY, s * 0.9, s * 0.35, 0, 0, Math.PI * 2);
      ctx.fill();
    } else {
      drawTree(x, groundY, h, lean, index);
    }
  }
  const light = ctx.createRadialGradient(W * 0.76, H * 0.13, 0, W * 0.76, H * 0.13, H * 0.85);
  light.addColorStop(0, 'rgba(255,244,198,.35)');
  light.addColorStop(0.5, 'rgba(255,239,181,.08)');
  light.addColorStop(1, 'rgba(245,233,180,0)');
  ctx.fillStyle = light;
  ctx.fillRect(0, 0, W, H);
  const shaft = ctx.createLinearGradient(0, 0, 0, H);
  shaft.addColorStop(0, 'rgba(255,243,188,.13)');
  shaft.addColorStop(1, 'rgba(255,243,188,0)');
  ctx.fillStyle = shaft;
  for (let ray = 0; ray < 4; ray++) {
    ctx.beginPath();
    ctx.moveTo(W * (0.74 + ray * 0.06), 0);
    ctx.lineTo(W * (0.15 + ray * 0.18) + pointerX * 8, H);
    ctx.lineTo(W * (0.25 + ray * 0.18) + pointerX * 8, H);
    ctx.closePath();
    ctx.fill();
  }
  for (let mote = 0; mote < 20; mote++) {
    const x = (rnd(mote + 19) * W + Math.sin(t * 0.25 + mote) * 18 + pointerX * 5 + W) % W;
    const y = H * (0.22 + rnd(mote + 3) * 0.62) + Math.sin(t * 0.35 + mote) * 9;
    ctx.fillStyle = `rgba(255,242,179,${0.25 + rnd(mote + 6) * 0.4})`;
    ctx.beginPath();
    ctx.arc(x, y, 1 + rnd(mote) * 1.3, 0, Math.PI * 2);
    ctx.fill();
  }
  const crewOpacity = smooth((p - 0.145) / 0.02) * (1 - smooth((p - 0.31) / 0.025));
  if (crewOpacity > 0) {
    ctx.save();
    ctx.globalAlpha = crewOpacity;
    const height = Math.min(145, H * 0.17, W * 0.26);
    for (const index of [2, 6, 10]) {
      const tree = trees[index];
      const felled = smooth((p - tree.start) / 0.07);
      const retreat = smooth((felled - 0.15) / 0.6);
      const x = tree.x * W - tree.dir * height * (0.42 + retreat * 0.45);
      drawWorker(ctx, Math.max(height * 0.25, Math.min(W - height * 0.25, x)),
        groundY + height * 0.08, height, felled < 0.3 ? 'cut' : 'carry',
        Math.sin(t * 7 + index), tree.dir);
    }
    ctx.restore();
  }

  drawTimberYard(p, t);
}

// The original clip is opt-in only; the normal journey never requests it.
let videoReady = false;
video.hidden = !useBackupVideo;
if (useBackupVideo) {
  video.src = BACKUP_VIDEO_SRC;
  video.preload = 'auto';
  video.addEventListener('loadeddata', () => { videoReady = true; });
  video.addEventListener('error', () => { videoNote.hidden = false; });
}

function seekVideo(fraction) {
  if (!videoReady || !Number.isFinite(video.duration)) return;
  const target = fraction * Math.max(0, video.duration - 0.05);
  if (!video.seeking && Math.abs(video.currentTime - target) > 0.04) video.currentTime = target;
}

// ---------- Chapter 6: 3D factory interior (Three.js) ----------
const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 2));
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.2;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
factoryEl.appendChild(renderer.domElement);
renderer.domElement.style.touchAction = 'pan-y';

const scene = new THREE.Scene();
scene.background = new THREE.Color(0xe4ddcb);
scene.fog = new THREE.Fog(0xe4ddcb, 45, 85);
const camera = new THREE.PerspectiveCamera(38, 1, 0.1, 300);
camera.position.set(0, 11, 24);
scene.add(new THREE.HemisphereLight(0xfff6e5, 0x8a6a48, 1.4));
const sun = new THREE.DirectionalLight(0xffffff, 1.6);
sun.position.set(-8, 18, 10);
sun.castShadow = true;
sun.shadow.mapSize.set(1024, 1024);
Object.assign(sun.shadow.camera, { left: -22, right: 22, top: 18, bottom: -14, near: 0.5, far: 60 });
sun.shadow.normalBias = 0.03;
scene.add(sun);

const controls = new OrbitControls(camera, renderer.domElement);
controls.target.set(0, 2, 0);
controls.enableDamping = true;
controls.enablePan = false;
controls.enableZoom = false;
controls.minPolarAngle = Math.PI * 0.25;
controls.maxPolarAngle = Math.PI * 0.47;
controls.minAzimuthAngle = -Math.PI * 0.35;
controls.maxAzimuthAngle = Math.PI * 0.35;
renderer.domElement.style.touchAction = 'pan-y';

const factoryViews = {
  overview: { label: 'Factory overview', title: 'Full production floor', description: 'Five stages. One connected line.', target: [-3, 2, 0], distance: 30, halfWidth: 18 },
  conversion: { label: 'Stage 01', title: 'Logs to boards', description: 'Logs are sawn into flat boards.', target: [-15.2, 1.8, -1], distance: 10, halfWidth: 4.2 },
  feed: { label: 'Stage 02', title: 'Timber feed', description: 'Rollers carry boards to the saw.', target: [-7.5, 1.6, -1], distance: 10, halfWidth: 3.8 },
  cutting: { label: 'Stage 03', title: 'Cutting', description: 'Boards are cut to size.', target: [-2, 1.9, -1], distance: 9.5, halfWidth: 3.1 },
  press: { label: 'Stage 04', title: 'Board press', description: 'Boards pass through the working press.', target: [4.2, 2, -1], distance: 10, halfWidth: 3.5 },
  products: { label: 'Stage 05', title: 'Finished products', description: 'Tap boards, doors or windows to explore.', target: [0, 1.5, 5.5], distance: 18, halfWidth: 8.5 },
};
let activeFactoryView = 'conversion';
let factoryTourTouched = false;
let guidedFactoryView = 'conversion';
let cameraMove = null;
controls.addEventListener('start', () => { cameraMove = null; factoryTourTouched = true; });

function addBox(w, h, d, mat, x, y, z) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
  m.castShadow = true;
  m.receiveShadow = true;
  m.position.set(x, y, z);
  scene.add(m);
  return m;
}

const floorMat = new THREE.MeshStandardMaterial({ color: 0xa5aaa0, roughness: 1 });
const floor = new THREE.Mesh(new THREE.PlaneGeometry(60, 60), floorMat);
floor.rotation.x = -Math.PI / 2;
scene.add(floor);
floor.receiveShadow = true;
const wallMat = new THREE.MeshStandardMaterial({ color: 0xd7d4c3, roughness: 0.9 });
const steelMat = new THREE.MeshStandardMaterial({ color: 0x354c49, metalness: 0.55, roughness: 0.5 });
const safetyMat = new THREE.MeshStandardMaterial({ color: 0xe8b444, roughness: 0.7 });
const windowMat = new THREE.MeshStandardMaterial({ color: 0xb9dce1, emissive: 0x678e95, emissiveIntensity: 0.4 });
addBox(42, 15, 0.4, wallMat, 0, 7.5, -12);
addBox(0.4, 15, 28, wallMat, -21, 7.5, 2);
addBox(0.4, 15, 28, wallMat, 21, 7.5, 2);
for (const x of [-18, 0, 18]) {
  addBox(0.3, 14, 0.4, steelMat, x, 7, -11.6).name = 'factory-roof-column';
  addBox(0.2, 0.3, 24, steelMat, x, 14, 0).name = 'factory-roof-beam';
}
for (let x = -18; x <= 18; x += 6) {
  addBox(4.5, 2.2, 0.15, windowMat, x, 7.5, -11.7);
  addBox(0.18, 2.2, 0.18, steelMat, x, 7.5, -11.55);
}
const lampMat = new THREE.MeshStandardMaterial({ color: 0xfff8df, emissive: 0xffe6aa, emissiveIntensity: 1.5 });
for (const x of [-12, 0, 12]) {
  addBox(4, 0.12, 0.6, lampMat, x, 12.5, -3);
}
for (const z of [-3.1, 1.1]) addBox(22, 0.02, 0.1, safetyMat, 0, 0.02, z);
for (let x = -9; x <= 9; x += 3) {
  const arrow = new THREE.Shape();
  arrow.moveTo(-0.4, -0.22);
  arrow.lineTo(0.35, -0.22);
  arrow.lineTo(0.35, -0.45);
  arrow.lineTo(0.95, 0);
  arrow.lineTo(0.35, 0.45);
  arrow.lineTo(0.35, 0.22);
  arrow.lineTo(-0.4, 0.22);
  arrow.closePath();
  const marking = new THREE.Mesh(new THREE.ShapeGeometry(arrow), safetyMat);
  marking.rotation.x = -Math.PI / 2;
  marking.position.set(x, 0.025, 1.8);
  scene.add(marking);
}
const stationRing = new THREE.Mesh(
  new THREE.RingGeometry(2.5, 2.6, 64),
  new THREE.MeshBasicMaterial({ color: 0xf1bc52, side: THREE.DoubleSide }),
);
stationRing.rotation.x = -Math.PI / 2;
stationRing.visible = false;
scene.add(stationRing);

const textureCache = {};
function woodTexture(kind) {
  if (textureCache[kind]) return textureCache[kind];
  const presets = {
    ply: { base: '#d9a866', stripe: '#8a5a2b', count: 30, jitter: 6 },
    mdf: { base: '#d8bb92', stripe: '#c9a878', count: 8, jitter: 1 },
    block: { base: '#c99a5e', stripe: '#f1dcb0', count: 14, jitter: 2 },
    door: { base: '#9b6a3e', stripe: '#5b3a1e', count: 26, jitter: 10 },
    window: { base: '#b98a52', stripe: '#6e4a28', count: 18, jitter: 3 },
  };
  const { base, stripe, count, jitter } = presets[kind];
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;
  const g = c.getContext('2d');
  g.fillStyle = base;
  g.fillRect(0, 0, 512, 512);
  for (let i = 0; i < count; i++) {
    const y0 = rnd(i * 3 + kind.length) * 512;
    g.strokeStyle = stripe;
    g.globalAlpha = 0.2 + rnd(i + 5) * 0.3;
    g.lineWidth = 1 + rnd(i + 9) * 3;
    g.beginPath();
    for (let x = 0; x <= 512; x += 32) g.lineTo(x, y0 + Math.sin(x / 60 + i) * jitter);
    g.stroke();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  textureCache[kind] = tex;
  return tex;
}
const woodMat = (kind) => new THREE.MeshStandardMaterial({ map: woodTexture(kind), roughness: 0.65 });

function factoryLabel(text, x, y, z, width) {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 128;
  const g = canvas.getContext('2d');
  g.fillStyle = '#213d35';
  g.fillRect(0, 0, canvas.width, canvas.height);
  g.strokeStyle = '#dbb56e';
  g.lineWidth = 6;
  g.strokeRect(3, 3, 1018, 122);
  g.fillStyle = '#fff2d4';
  g.font = '700 72px system-ui';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillText(text, 512, 64, 970);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  const label = new THREE.Sprite(new THREE.SpriteMaterial({ map: texture, depthTest: false, depthWrite: false }));
  label.position.set(x, y, z);
  label.scale.set(width, width / 8, 1);
  label.userData.anchor = label.position.clone();
  label.renderOrder = 10;
  scene.add(label);
  return label;
}

const factoryNameboard = factoryLabel('BHAGWATI FACTORY', 0, 11, -8, 8);
factoryNameboard.name = 'factory-nameboard';
const stationLabels = {
  conversion: factoryLabel('01 / LOGS TO BOARDS', -15.2, 5.4, -1, 4.4),
  feed: factoryLabel('02 / TIMBER FEED', -7.5, 5.4, -1, 4.4),
  cutting: factoryLabel('03 / CUTTING', -2, 5.4, -1, 4.4),
  press: factoryLabel('04 / BOARD PRESS', 4.2, 5.4, -1, 4.4),
  products: factoryLabel('05 / FINISHED PRODUCTS', 0, 0.5, 7.1, 4.4),
};
for (const [key, label] of Object.entries(stationLabels)) label.name = 'factory-stage-' + key;

function updateFactoryLabels() {
  const canvas = renderer.domElement.getBoundingClientRect();
  const panels = [...factoryHeader.children].map(panel => {
    const r = panel.getBoundingClientRect();
    return { left: r.left - canvas.left, right: r.right - canvas.left, top: r.top - canvas.top, bottom: r.bottom - canvas.top };
  });
  const overlaps = (a, b) => a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top;
  const bounds = (x, y, width) => ({ left: x - width / 2, right: x + width / 2, top: y - width / 16, bottom: y + width / 16 });
  camera.updateMatrixWorld();
  const place = (label, x, y, width, z) => {
    label.position.set(x / canvas.width * 2 - 1, 1 - y / canvas.height * 2, z).unproject(camera);
    // Match CSS-pixel size rather than letting perspective enlarge nearer signs.
    const depth = -label.position.clone().applyMatrix4(camera.matrixWorldInverse).z;
    const unit = 2 * depth / (camera.projectionMatrix.elements[5] * canvas.height);
    label.scale.set(width * unit, width / 8 * unit, 1);
  };
  const occupied = [...panels, { left: 0, right: canvas.width, top: 0, bottom: siteHeader.getBoundingClientRect().bottom - canvas.top }];
  if (factoryNameboard.visible) {
    const width = Math.min(canvas.width < 600 ? canvas.width * 0.7 : canvas.height < 700 && canvas.width > canvas.height ? canvas.width * 0.44 : 560, canvas.width - 32);
    let top = Math.max(12, Math.min(...panels.map(panel => panel.top)));
    if (panels.some(panel => overlaps(bounds(canvas.width / 2, top + width / 16, width), panel))) {
      top = Math.max(...panels.map(panel => panel.bottom)) + 12;
    }
    place(factoryNameboard, canvas.width / 2, top + width / 16, width, 0);
    occupied.push(bounds(canvas.width / 2, top + width / 16, width));
  }
  for (const label of Object.values(stationLabels).filter(label => label.visible)) {
    const p = label.userData.anchor.clone().project(camera);
    const width = activeFactoryView === 'overview' ? Math.min(230, Math.max(140, canvas.width * 0.16)) : Math.min(360, canvas.width - 32);
    const x = clamp((p.x + 1) * canvas.width / 2, width / 2 + 8, canvas.width - width / 2 - 8);
    let y = Math.max(width / 16 + 12, (1 - p.y) * canvas.height / 2);
    for (const obstacle of occupied.toSorted((a, b) => a.bottom - b.bottom)) {
      if (overlaps(bounds(x, y, width), obstacle)) y = obstacle.bottom + 12 + width / 16;
    }
    if (label === stationLabels.products) {
      y = Math.min(y, factoryViewbar.getBoundingClientRect().top - canvas.top - 12 - width / 16);
    }
    place(label, x, y, width, p.z);
    occupied.push(bounds(x, y, width));
  }
}

const rollerMat = new THREE.MeshStandardMaterial({ color: 0xbac7c8, metalness: 0.8, roughness: 0.3 });
const machineMat = new THREE.MeshStandardMaterial({ color: 0x2d6959, metalness: 0.35, roughness: 0.55 });
const darkMat = new THREE.MeshStandardMaterial({ color: 0x273b38, metalness: 0.4, roughness: 0.6 });
const rollers = [];
for (const z of [-2.25, 0.25]) addBox(31, 0.3, 0.18, steelMat, -5, 1.3, z);
for (let x = -19; x <= 10; x += 0.55) {
  const roller = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.13, 2.4, 12), rollerMat);
  roller.rotation.x = Math.PI / 2;
  roller.position.set(x, 1.35, -1);
  scene.add(roller);
  // A dark seam makes each roller's rotation visible.
  const seam = new THREE.Mesh(new THREE.BoxGeometry(0.04, 2.3, 0.025), darkMat);
  seam.position.z = 0.13;
  roller.add(seam);
  rollers.push(roller);
}
for (const x of [-19, -15, -11, -5, 0, 5, 9]) {
  for (const z of [-2.1, 0.1]) addBox(0.18, 1.15, 0.18, steelMat, x, 0.58, z);
}

addBox(2.6, 1.2, 3.2, machineMat, -2, 0.6, -1);
const saw = new THREE.Group();
saw.position.set(-2, 1.9, -1);
const bladeMat = new THREE.MeshStandardMaterial({
  color: 0xd9e1df, metalness: 0.85, roughness: 0.25, side: THREE.DoubleSide,
});
saw.add(new THREE.Mesh(new THREE.CircleGeometry(0.8, 48), bladeMat));
for (let i = 0; i < 6; i++) {
  const angle = i * Math.PI / 3;
  const vent = new THREE.Mesh(new THREE.CircleGeometry(0.09, 12), darkMat);
  vent.position.set(Math.cos(angle) * 0.48, Math.sin(angle) * 0.48, 0.015);
  saw.add(vent);
}
for (let i = 0; i < 24; i++) {
  const angle = i * Math.PI * 2 / 24;
  const tooth = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.13, 0.05), bladeMat);
  tooth.position.set(Math.cos(angle) * 0.8, Math.sin(angle) * 0.8, 0);
  tooth.rotation.z = angle;
  saw.add(tooth);
}
scene.add(saw);
addBox(2.1, 0.75, 0.6, safetyMat, -2, 2.8, -1);
addBox(0.22, 2.2, 0.22, steelMat, -2, 2.2, -2.35);
addBox(0.38, 3, 0.38, darkMat, -2, 4.3, -2.35);
addBox(6.5, 0.38, 0.38, darkMat, 1.1, 5.6, -2.35);

addBox(3.2, 1.2, 3.6, machineMat, 4.2, 0.6, -1);
for (const x of [2.8, 5.6]) {
  for (const z of [-2.5, 0.5]) addBox(0.3, 2.8, 0.3, steelMat, x, 2.1, z);
}
addBox(3.4, 0.55, 3.7, machineMat, 4.2, 3.55, -1);
const screenMat = new THREE.MeshStandardMaterial({ color: 0x203e36, emissive: 0x366857, emissiveIntensity: 0.4 });
for (const x of [-2, 4.2]) {
  addBox(0.85, 0.5, 0.1, darkMat, x, 0.75, 0.85);
  addBox(0.48, 0.26, 0.025, screenMat, x - 0.1, 0.8, 0.915);
  addBox(0.1, 0.1, 0.04, safetyMat, x + 0.28, 0.72, 0.93);
  for (let i = 0; i < 4; i++) addBox(0.45, 0.025, 0.025, darkMat, x - 0.75, 0.4 + i * 0.1, 0.85);
}
const pressHead = addBox(2.8, 0.3, 2.5, rollerMat, 4.2, 2.35, -1);
const piston = addBox(0.25, 1.2, 0.25, rollerMat, 4.2, 2.7, -1);
const runningLight = new THREE.MeshStandardMaterial({ color: 0x63df88, emissive: 0x32cd65, emissiveIntensity: 1.2 });
addBox(0.18, 0.35, 0.18, runningLight, 5.6, 4, 0.5);

const timberMat = woodMat('door');
const boardMat = woodMat('ply');
const endGrain = document.createElement('canvas');
endGrain.width = endGrain.height = 128;
const endGrainCtx = endGrain.getContext('2d');
endGrainCtx.fillStyle = '#d7b17b';
endGrainCtx.fillRect(0, 0, 128, 128);
endGrainCtx.strokeStyle = '#a27b4b';
for (let radius = 7; radius < 64; radius += 7) {
  endGrainCtx.beginPath();
  endGrainCtx.ellipse(62, 65, radius, radius * 0.94, 0.1, 0, Math.PI * 2);
  endGrainCtx.stroke();
}
const endGrainTexture = new THREE.CanvasTexture(endGrain);
endGrainTexture.colorSpace = THREE.SRGBColorSpace;
const endGrainMat = new THREE.MeshStandardMaterial({ map: endGrainTexture, roughness: 0.9 });
const rawLogGeometry = new THREE.CylinderGeometry(0.48, 0.51, 2.1, 20);
const logMaterials = [timberMat, endGrainMat, endGrainMat];
addBox(2.5, 1.1, 3.3, machineMat, -15.2, 0.55, -1);
for (const z of [-2.5, 0.5]) {
  addBox(0.3, 3.1, 0.3, steelMat, -15.2, 1.9, z);
}
addBox(1.25, 0.6, 3.6, machineMat, -15.2, 3.55, -1);
addBox(0.5, 0.45, 3.4, safetyMat, -15.2, 3.08, -1);
const conversionBlades = [];
for (let i = 0; i < 5; i++) {
  const blade = addBox(0.08, 1.65, 0.025, rollerMat, -15.2, 2.12, -1 + (i - 2) * 0.22);
  blade.name = 'conversion-blade';
  conversionBlades.push(blade);
}
const conversionPieces = [];
for (let i = 0; i < 2; i++) {
  const log = new THREE.Mesh(rawLogGeometry, logMaterials);
  log.name = 'conversion-log';
  log.rotation.z = -Math.PI / 2;
  log.castShadow = log.receiveShadow = true;
  const boards = new THREE.Group();
  boards.name = 'conversion-boards';
  for (let layer = 0; layer < 4; layer++) {
    const board = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.16, layer === 0 || layer === 3 ? 0.63 : 0.93), boardMat);
    board.position.y = (layer - 1.5) * 0.19;
    board.castShadow = board.receiveShadow = true;
    boards.add(board);
  }
  scene.add(log, boards);
  conversionPieces.push({ log, boards });
}
for (let row = 0; row < 2; row++) {
  for (let col = 0; col < 3 - row; col++) {
    const log = new THREE.Mesh(rawLogGeometry, logMaterials);
    log.rotation.z = -Math.PI / 2;
    log.position.set(-19, 0.5 + row * 0.85, -4.1 - col + row * 0.5);
    log.castShadow = log.receiveShadow = true;
    scene.add(log);
  }
}
for (let i = 0; i < 6; i++) {
  addBox(2, 0.08, 0.22, timberMat, -13.4 + (i % 2) * 0.2, 0.08 + i * 0.08, -4);
}
const workpieces = [];
for (let i = 0; i < 4; i++) {
  const timber = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.45, 1.5), timberMat);
  const boards = new THREE.Group();
  for (let j = 0; j < 3; j++) {
    const board = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.12, 0.46), boardMat);
    board.position.z = (j - 1) * 0.54;
    boards.add(board);
  }
  scene.add(timber, boards);
  workpieces.push({ timber, boards });
}
for (const x of [13]) {
  for (let i = 0; i < 7; i++) {
    addBox(2.8, 0.16, 1.8, x < 0 ? timberMat : boardMat, x, 0.08 + i * 0.17, -2);
  }
}

const workwearMat = new THREE.MeshStandardMaterial({ color: 0x304c5d, roughness: 0.9 });
const vestMat = new THREE.MeshStandardMaterial({ color: 0xe9a52f, roughness: 0.8 });
const reflectiveMat = new THREE.MeshStandardMaterial({ color: 0xe6edce, roughness: 0.65 });
const helmetMat = new THREE.MeshStandardMaterial({ color: 0xf3cb52, roughness: 0.6 });
const gloveMat = new THREE.MeshStandardMaterial({ color: 0xdcd8c8, roughness: 1 });

function makeFactoryWorker(station, x, skinColor) {
  const worker = new THREE.Group();
  worker.name = 'factory-operator';
  worker.userData.station = station;
  worker.position.set(x, 0, 2.4);
  worker.rotation.y = Math.PI;
  const skinMat = new THREE.MeshStandardMaterial({ color: skinColor, roughness: 0.9 });
  function part(geometry, material, px, py, pz, parent = worker) {
    const mesh = new THREE.Mesh(geometry, material);
    mesh.position.set(px, py, pz);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    parent.add(mesh);
    return mesh;
  }
  for (const side of [-1, 1]) {
    part(new THREE.BoxGeometry(0.23, 0.16, 0.4), darkMat, side * 0.15, 0.08, 0.06);
    part(new THREE.CylinderGeometry(0.1, 0.09, 0.65, 8), workwearMat, side * 0.15, 0.45, 0);
    for (const z of [-0.19, 0.19]) {
      part(new THREE.BoxGeometry(0.055, 0.4, 0.025), reflectiveMat, side * 0.14, 1.15, z);
    }
    part(new THREE.BoxGeometry(0.6, 0.065, 0.39), reflectiveMat, 0, 0.93, 0);
  }
  part(new THREE.BoxGeometry(0.48, 0.12, 0.3), workwearMat, 0, 0.78, 0);
  part(new THREE.BoxGeometry(0.58, 0.6, 0.36), vestMat, 0, 1.1, 0);
  part(new THREE.CylinderGeometry(0.085, 0.085, 0.14, 8), skinMat, 0, 1.44, 0);
  const head = new THREE.Group();
  head.position.y = 1.65;
  worker.add(head);
  part(new THREE.SphereGeometry(0.18, 12, 8), skinMat, 0, 0, 0, head);
  part(new THREE.SphereGeometry(0.22, 12, 6, 0, Math.PI * 2, 0, Math.PI / 2), helmetMat, 0, 0.13, 0, head);
  part(new THREE.CylinderGeometry(0.26, 0.26, 0.045, 12), helmetMat, 0, 0.14, 0, head);
  for (const side of [-1, 1]) {
    part(new THREE.BoxGeometry(0.065, 0.15, 0.13), darkMat, side * 0.19, 0, 0, head);
    part(new THREE.SphereGeometry(0.018, 6, 4), darkMat, side * 0.065, 0.025, 0.16, head);
  }
  const elbows = [];
  for (const side of [-1, 1]) {
    const shoulder = new THREE.Group();
    shoulder.position.set(side * 0.34, 1.34, 0);
    shoulder.rotation.x = -0.5;
    worker.add(shoulder);
    part(new THREE.CylinderGeometry(0.085, 0.075, 0.37, 8), workwearMat, 0, -0.185, 0, shoulder);
    const elbow = new THREE.Group();
    elbow.position.y = -0.37;
    elbow.rotation.x = -0.85;
    shoulder.add(elbow);
    part(new THREE.CylinderGeometry(0.075, 0.06, 0.32, 8), workwearMat, 0, -0.16, 0, elbow);
    part(new THREE.SphereGeometry(0.085, 8, 6), gloveMat, 0, -0.35, 0, elbow);
    elbows.push(elbow);
  }
  scene.add(worker);
  addBox(0.12, 0.9, 0.12, steelMat, x, 0.45, 1.7);
  addBox(0.65, 0.35, 0.18, darkMat, x, 1.05, 1.7);
  addBox(0.35, 0.19, 0.025, screenMat, x - 0.08, 1.08, 1.805);
  addBox(0.07, 0.07, 0.04, safetyMat, x + 0.23, 1, 1.82);
  return { head, elbows };
}

const factoryWorkers = [
  makeFactoryWorker('Log conversion', -12.8, 0xa96e48),
  makeFactoryWorker('Timber feed', -8.3, 0xa96e48),
  makeFactoryWorker('Saw line', -3.5, 0x855336),
  makeFactoryWorker('Board press', 5.3, 0xc28b60),
];

const machineryToggle = document.getElementById('machinery-toggle');
let machineryPaused = reducedMotion;
let machineTime = 0;
function updateMachineryButton() {
  machineryToggle.setAttribute('aria-pressed', String(machineryPaused));
  machineryToggle.textContent = machineryPaused ? 'Start' : 'Pause';
  machineryToggle.setAttribute('aria-label', machineryPaused ? 'Start machinery' : 'Pause machinery');
  const status = document.getElementById('factory-run-state');
  status.textContent = machineryPaused ? 'Line paused' : 'Line running';
  status.classList.toggle('is-paused', machineryPaused);
  runningLight.color.set(machineryPaused ? 0xe6b04d : 0x63df88);
  runningLight.emissive.set(machineryPaused ? 0xaa711b : 0x32cd65);
}
updateMachineryButton();
machineryToggle.addEventListener('click', () => {
  machineryPaused = !machineryPaused;
  updateMachineryButton();
});

function animateMachinery(delta) {
  if (!machineryPaused) machineTime += delta;
  conversionPieces.forEach(({ log, boards }, index) => {
    const state = getLogConversionState(machineTime, index);
    log.visible = state.logLength > 0.001;
    log.scale.y = state.logLength / state.length;
    log.position.set(state.logX, 1.9, -1);
    boards.visible = state.boardLength > 0.001;
    boards.scale.x = state.boardLength / state.length;
    boards.position.set(state.boardX, 1.9, -1);
  });
  conversionBlades.forEach((blade, index) => {
    blade.position.y = 2.12 + Math.sin(machineTime * 18 + index * 0.4) * 0.035;
  });
  factoryWorkers.forEach(({ head, elbows }, index) => {
    const phase = machineTime * 1.2 + index * 1.7;
    head.rotation.y = Math.sin(phase * 0.4) * 0.1;
    elbows.forEach((elbow, side) => {
      elbow.rotation.x = -0.85 + Math.sin(phase + side * Math.PI) * 0.13;
    });
  });
  saw.rotation.z = -machineTime * 5;
  for (const roller of rollers) roller.rotation.y = -machineTime * 3;
  let engagement = 0;
  for (let i = 0; i < workpieces.length; i++) {
    const x = -10 + ((machineTime * 0.95 + i * 5) % 20);
    const { timber, boards } = workpieces[i];
    timber.position.set(x, 1.7, -1);
    boards.position.set(x, 1.54, -1);
    timber.visible = x < -2;
    boards.visible = x >= -2;
    engagement = Math.max(engagement, 1 - smooth(Math.abs(x - 4.2) / 1.4));
  }
  pressHead.position.y = 2.25 - engagement * 0.5;
  const pistonBottom = pressHead.position.y + 0.15;
  piston.position.y = (3.3 + pistonBottom) / 2;
  piston.scale.y = (3.3 - pistonBottom) / 1.2;
}

function sheetStack(kind, sheets) {
  const g = new THREE.Group();
  const mat = woodMat(kind);
  for (let i = 0; i < sheets; i++) {
    const m = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.18, 1.2), mat);
    m.position.y = 0.09 + i * 0.18;
    g.add(m);
  }
  return g;
}

function makeDoor() {
  const g = new THREE.Group();
  const slab = new THREE.Mesh(new THREE.BoxGeometry(1.1, 2.1, 0.12), woodMat('door'));
  slab.position.y = 1.05;
  g.add(slab);
  const panelMat = new THREE.MeshStandardMaterial({ color: 0x4a2e17, roughness: 0.7 });
  for (const y of [0.55, 1.5]) {
    const p = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.6, 0.02), panelMat);
    p.position.set(0, y, 0.07);
    g.add(p);
  }
  return g;
}

function makeWindow() {
  const g = new THREE.Group();
  const mat = woodMat('window');
  const t = 0.12;
  const parts = [
    [1.3, t, 0.12, 0, 1.4 - t / 2],
    [1.3, t, 0.12, 0, t / 2],
    [t, 1.4, 0.12, -0.65 + t / 2, 0.7],
    [t, 1.4, 0.12, 0.65 - t / 2, 0.7],
    [t, 1.4, 0.12, 0, 0.7],
  ];
  for (const [w, h, d, x, y] of parts) {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
    m.position.set(x, y, 0);
    g.add(m);
  }
  const glass = new THREE.Mesh(
    new THREE.PlaneGeometry(1.1, 1.2),
    new THREE.MeshPhysicalMaterial({ color: 0xbfe3ef, transparent: true, opacity: 0.35, roughness: 0.05 }),
  );
  glass.position.set(0, 0.7, 0.01);
  g.add(glass);
  return g;
}

const pedestalMat = new THREE.MeshStandardMaterial({ color: 0x3d2a18, roughness: 0.8 });
const hoverable = [];

const products = [
  { x: -6.4, build: () => sheetStack('ply', 3), info: { title: 'Natural-Face Plywood Sheet', text: 'See the supplied product photos in our catalogue. Grades, dimensions and prices are confirmed on enquiry.', category: 'boards' } },
  { x: -3.2, build: () => sheetStack('mdf', 3), info: { title: 'Branded Plywood Sheet', text: 'Explore the photo collection and ask our team about available board specifications.', category: 'boards' } },
  { x: 0, build: () => sheetStack('block', 3), info: { title: 'Layered Plywood Stack', text: 'Plywood sheets with visible layered edges. Enquire for sizes, thicknesses and pricing.', category: 'boards' } },
  { x: 3.2, build: makeDoor, info: { title: 'Decorative & Panel Doors', text: 'Explore floral and natural-look door designs in the catalogue. Confirm wood type, size and finish with our team.', category: 'doors' } },
  { x: 6.4, build: makeWindow, info: { title: 'Wooden Windows', text: 'Explore divided-light and canopy window designs in the catalogue. Specifications and prices on enquiry.', category: 'windows' } },
];

for (const item of products) {
  const pedestal = new THREE.Mesh(new THREE.BoxGeometry(2.8, 1, 1.6), pedestalMat);
  pedestal.position.set(item.x, 0.5, 5.5);
  scene.add(pedestal);
  const group = item.build();
  group.position.set(item.x, 1, 5.5);
  group.userData.info = item.info;
  group.userData.baseScale = 1;
  group.traverse((o) => {
    if (o.isMesh) {
      o.userData.root = group;
      o.castShadow = true;
      o.receiveShadow = true;
    }
  });
  scene.add(group);
  hoverable.push(group);
}

const raycaster = new THREE.Raycaster();
const pointer = new THREE.Vector2();
let hovered = null;

function setPointer(event) {
  const rect = renderer.domElement.getBoundingClientRect();
  pointer.x = ((event.clientX - rect.left) / rect.width) * 2 - 1;
  pointer.y = -((event.clientY - rect.top) / rect.height) * 2 + 1;
}

function pick() {
  raycaster.setFromCamera(pointer, camera);
  const hit = raycaster.intersectObjects(hoverable, true)[0];
  return hit ? hit.object.userData.root : null;
}

function hideProductInfo() {
  productInfo.hidden = true;
  document.querySelectorAll('[data-factory-product]').forEach((button) => {
    button.setAttribute('aria-pressed', 'false');
  });
}

function showInfo(group, trigger = null) {
  const info = group.userData.info;
  const title = document.createElement('h3');
  title.textContent = info.title;
  const text = document.createElement('p');
  text.textContent = info.text;
  const close = document.createElement('button');
  close.type = 'button';
  close.className = 'info-close';
  close.setAttribute('aria-label', 'Close details');
  close.textContent = '✕';
  close.addEventListener('click', () => {
    hideProductInfo();
    if (trigger) trigger.focus({ preventScroll: true });
  });
  const enquire = document.createElement('a');
  enquire.className = 'btn primary';
  enquire.href = '#enquire';
  enquire.textContent = 'Enquire about this';
  const collection = document.createElement('a');
  collection.className = 'btn ghost';
  collection.href = '#catalogue';
  collection.dataset.showroomCategory = info.category;
  collection.textContent = 'View real product photos';
  productInfo.replaceChildren(close, title, text, collection, enquire);
  productInfo.hidden = false;
  document.querySelectorAll('[data-factory-product]').forEach((button) => {
    button.setAttribute('aria-pressed', String(hoverable[Number(button.dataset.factoryProduct)] === group));
  });
  if (trigger) close.focus({ preventScroll: true });
}

const productPicker = document.getElementById('factory-product-picker');
const productNames = ['Natural-face', 'Branded sheet', 'Layered boards', 'Doors', 'Windows'];
hoverable.forEach((group, index) => {
  const button = document.createElement('button');
  button.type = 'button';
  button.textContent = productNames[index];
  button.dataset.factoryProduct = String(index);
  button.setAttribute('aria-label', 'Explore ' + group.userData.info.title);
  button.setAttribute('aria-pressed', 'false');
  button.addEventListener('click', () => showInfo(group, button));
  productPicker.append(button);
});

function factoryCameraPose(view, distance) {
  const target = new THREE.Vector3(...view.target);
  const position = target.clone().add(new THREE.Vector3(0, distance * 0.42, distance));
  return { target, position };
}

function moveFactoryCamera(immediate = false) {
  const view = factoryViews[activeFactoryView];
  const { fov, distance } = getFactoryCameraSettings(view, camera.aspect, activeFactoryView === 'overview');
  const { target, position } = factoryCameraPose(view, distance);
  // Flush any remaining drag damping before starting a guided camera move.
  controls.enableDamping = false;
  controls.update();
  controls.enableDamping = true;
  if (immediate || reducedMotion) {
    camera.fov = fov;
    camera.updateProjectionMatrix();
    camera.position.copy(position);
    controls.target.copy(target);
    cameraMove = null;
    controls.update();
  } else {
    cameraMove = { from: camera.position.clone(), fromTarget: controls.target.clone(), fromFov: camera.fov, position, target, fov, elapsed: 0 };
  }
}

function updateFactoryLabelVisibility() {
  factoryNameboard.visible = activeFactoryView === 'overview';
  for (const [key, label] of Object.entries(stationLabels)) {
    label.visible = activeFactoryView === key || (activeFactoryView === 'overview' && camera.aspect >= 0.75);
  }
}

function selectFactoryView(name, immediate = false) {
  activeFactoryView = name;
  const view = factoryViews[activeFactoryView];
  factoryEl.dataset.view = activeFactoryView;
  document.querySelectorAll('[data-factory-view]').forEach((item) => {
    item.setAttribute('aria-pressed', String(item.dataset.factoryView === name));
  });
  const views = document.querySelector('.factory-views');
  const selected = views.querySelector(`[data-factory-view="${name}"]`);
  const bounds = views.getBoundingClientRect();
  const selectedBounds = selected.getBoundingClientRect();
  if (selectedBounds.left < bounds.left) views.scrollLeft -= bounds.left - selectedBounds.left;
  else if (selectedBounds.right > bounds.right) views.scrollLeft += selectedBounds.right - bounds.right;
  document.getElementById('factory-station-label').textContent = view.label;
  document.getElementById('factory-station-title').textContent = view.title;
  document.getElementById('factory-station-description').textContent = view.description;
  hideProductInfo();
  productPicker.hidden = activeFactoryView !== 'products';
  document.getElementById('factory-next-station').hidden = activeFactoryView !== 'conversion';
  stationRing.visible = !['overview', 'products'].includes(activeFactoryView);
  stationRing.position.set(view.target[0], 0.035, view.target[2]);
  updateFactoryLabelVisibility();
  moveFactoryCamera(immediate);
}
document.querySelector('.factory-viewbar').addEventListener('click', (event) => {
  const button = event.target.closest('[data-factory-view]');
  if (!button) return;
  factoryTourTouched = true;
  selectFactoryView(button.dataset.factoryView);
});
document.getElementById('factory-next-station').addEventListener('click', () => {
  factoryTourTouched = true;
  selectFactoryView('feed');
});
selectFactoryView(activeFactoryView, true);

let dragStart = null;
renderer.domElement.addEventListener('pointerdown', (e) => { dragStart = { x: e.clientX, y: e.clientY }; });
renderer.domElement.addEventListener('pointermove', (e) => {
  setPointer(e);
  const target = pick();
  hovered = target;
  renderer.domElement.style.cursor = target ? 'pointer' : 'grab';
});
renderer.domElement.addEventListener('pointerleave', () => { hovered = null; dragStart = null; });
renderer.domElement.addEventListener('pointercancel', () => { dragStart = null; });
renderer.domElement.addEventListener('pointerup', (e) => {
  if (!dragStart) return;
  const moved = Math.hypot(e.clientX - dragStart.x, e.clientY - dragStart.y);
  dragStart = null;
  if (moved > 5) return;
  setPointer(e);
  const target = pick();
  if (target) showInfo(target);
});

function resizeFactory() {
  const w = factoryEl.clientWidth;
  const h = factoryEl.clientHeight;
  if (!w || !h) return;
  renderer.setSize(w, h);
  camera.aspect = w / h;
  scene.fog.near = camera.aspect < 0.75 ? 100 : 45;
  scene.fog.far = camera.aspect < 0.75 ? 200 : 85;
  floor.scale.setScalar(camera.aspect < 0.75 ? 4 : 1);
  updateFactoryLabelVisibility();
  godown.resize(w, h);
  moveFactoryCamera(true);
}

const godown = createGodown({
  boardModels: ['ply', 'mdf', 'block'].map(kind => sheetStack(kind, 10)),
  doorModel: makeDoor(),
  windowModel: makeWindow(),
});

// ---------- Scroll-driven loop ----------
let p = 0;
function progressNow() {
  const r = storyTimeline.getBoundingClientRect();
  const extra = innerHeight * 5;
  const originalTravel = storyTimeline.offsetHeight - innerHeight - extra;
  const distance = Math.max(0, -r.top);
  const start = originalTravel * 0.36;
  const end = originalTravel * 0.45;
  if (distance <= start) return clamp(distance / originalTravel);
  if (distance < end + extra) return 0.36 + (distance - start) / (end - start + extra) * 0.09;
  return clamp((distance - extra) / originalTravel);
}

function setOpacity(el, a) {
  el.style.opacity = a.toFixed(3);
}

let lastFrameTime = null;
let natureTime = 0;
function frame(now) {
  const delta = lastFrameTime === null ? 0 : Math.min((now - lastFrameTime) / 1000, 0.05);
  lastFrameTime = now;
  p = progressNow();
  const collectionProgress = clamp((p - 0.36) / 0.09);
  collectionStatus.hidden = p < 0.36 || collectionProgress >= 1;
  if (!collectionStatus.hidden) {
    const text = `Crane stacking log ${Math.floor(collectionProgress * COLLECTION_LOG_COUNT) + 1} of ${COLLECTION_LOG_COUNT}.`;
    if (collectionStatus.textContent !== text) collectionStatus.textContent = text;
  }
  // Count the conversion view already visible during factory arrival.
  const factoryLeadIn = innerHeight + (storyTimeline.offsetHeight - innerHeight * 6) * 0.06;
  const factoryProgress = clamp((factoryLeadIn - factoryRunway.getBoundingClientRect().top) / (factoryRunway.offsetHeight + factoryLeadIn - innerHeight * 0.2));
  const outboundDistance = innerHeight * 6;
  const godownDistance = innerHeight * 4;
  const runwayTravel = -showroomRunway.getBoundingClientRect().top;
  const deliveryProgress = clamp(runwayTravel / outboundDistance);
  const godownProgress = clamp((runwayTravel - outboundDistance) / godownDistance);
  const godownState = getGodownState(godownProgress);
  const showroomProgress = clamp((runwayTravel - outboundDistance - godownDistance) / (showroomRunway.offsetHeight - outboundDistance - godownDistance - innerHeight * 0.4));
  const outboundA = smooth(deliveryProgress / 0.08);
  const godownA = godownState.opacity;
  const dispatchA = outboundA * (1 - godownA);
  const showroomOpacity = smooth((showroomProgress - 0.12) / 0.2) * (1 - smooth((showroomProgress - 0.72) / 0.28));
  setOpacity(showroomTransition, showroomOpacity);
  showroomTransition.inert = showroomOpacity < 0.1;
  setOpacity(showroomWash, smooth(showroomProgress));
  story.dataset.phase = showroomProgress > 0 ? (showroomProgress < 1 ? 'showroom-entry' : 'catalogue')
    : godownProgress > 0 ? 'godown' : deliveryProgress > 0 ? 'dispatch' : factoryProgress > 0 ? 'factory-tour' : 'journey';
  const forestA = 1 - smooth((p - 0.49) / 0.04);
  const videoA = useBackupVideo ? smooth((p - 0.49) / 0.04) * (1 - smooth((p - 0.81) / 0.04)) : 0;
  const logisticsA = smooth((p - (useBackupVideo ? 0.81 : 0.49)) / 0.04) * (1 - smooth((p - 0.9) / 0.04));
  const factoryA = smooth((p - 0.9) / 0.04) * (1 - outboundA);
  const nextGuidedView = getFactoryStage(factoryProgress);
  if (guidedFactoryView !== nextGuidedView) {
    guidedFactoryView = nextGuidedView;
    factoryTourTouched = false;
  }
  if (!factoryTourTouched && deliveryProgress === 0 && activeFactoryView !== guidedFactoryView) {
    selectFactoryView(guidedFactoryView, factoryA < 0.5);
  }
  setOpacity(forestCanvas, forestA);
  setOpacity(video, videoA);
  setOpacity(logisticsCanvas, logisticsA);
  setOpacity(factoryEl, factoryA);
  setOpacity(dispatchCanvas, dispatchA);
  setOpacity(godownEl, godownA * (1 - smooth((showroomProgress - 0.1) / 0.9)));
  const godownHudOpacity = godownA * (1 - smooth(showroomProgress / 0.2));
  setOpacity(godownHud, godownHudOpacity);
  godownHud.inert = godownHudOpacity < 0.1;
  if (guidedGodownZone !== godownState.zone) {
    guidedGodownZone = godownState.zone;
    selectedGodownZone = null;
  }
  const godownZone = selectedGodownZone ?? godownState.zone;
  if (godownEl.dataset.view !== godownZone) {
    godownEl.dataset.view = godownZone;
    godownButtons.forEach(button => button.setAttribute('aria-pressed', String(button.dataset.godownView === godownZone)));
    document.getElementById('godown-title').textContent = godownCopy[godownZone];
  }
  const deliveryCopyOpacity = dispatchA * (1 - smooth(godownProgress / 0.1));
  setOpacity(dispatchCopy, deliveryCopyOpacity);
  dispatchCopy.inert = deliveryCopyOpacity < 0.1;
  factoryEl.style.pointerEvents = factoryA > 0.5 && deliveryProgress === 0 ? 'auto' : 'none';
  controls.enabled = deliveryProgress === 0;
  if ((factoryA <= 0.5 || deliveryProgress > 0) && !productInfo.hidden) hideProductInfo();

  if (forestA > 0.01) {
    natureTime += delta;
    drawForest(natureTime, p);
  }
  if (videoA > 0) seekVideo(clamp((p - 0.53) / 0.28));
  if (logisticsA > 0) {
    const state = getLogisticsState((p - 0.56) / 0.34);
    drawYardScene(logisticsCtx, p, natureTime);
    if (logisticsCanvas.dataset.phase !== state.phase) {
      logisticsCanvas.dataset.phase = state.phase;
      logisticsStep.textContent = useBackupVideo ? 'Backup freight footage is enabled for this preview.' : logisticsCopy[state.phase];
    }
  }
  if (dispatchA > 0.01 && catalogue.getBoundingClientRect().top > -innerHeight) {
    const state = getDeliveryState(deliveryProgress);
    drawDelivery(dispatchCtx, W, H, state, landscape.trees, reducedMotion ? 0 : smooth(godownProgress / 0.22));
    if (dispatchCanvas.dataset.phase !== state.phase) {
      dispatchCanvas.dataset.phase = state.phase;
      deliveryTitle.textContent = deliveryCopy[state.phase][0];
      deliveryDetail.textContent = deliveryCopy[state.phase][1];
    }
  }
  if (godownA > 0.01 && catalogue.getBoundingClientRect().top > -innerHeight) {
    if (renderer.domElement.parentElement !== godownEl) godownEl.appendChild(renderer.domElement);
    godown.update(godownProgress, selectedGodownZone, reducedMotion);
    renderer.render(godown.scene, godown.camera);
  }

  for (const c of chapters) {
    const a = Number(c.dataset.from);
    const b = Number(c.dataset.to);
    const inA = a === 0 ? 1 : smooth((p - a) / 0.03);
    const outA = b === 1 ? 1 : smooth((b - p) / 0.03);
    const o = Math.min(inA, outA) * (c.classList.contains('factory-copy') ? 1 - outboundA : 1);
    c.style.opacity = o.toFixed(3);
    c.style.translate = `0 ${((1 - o) * 16).toFixed(1)}px`;
    c.inert = o < 0.1;
  }
  scrollHint.style.opacity = p > 0.02 ? '0' : '1';

  if (factoryA > 0.02 && catalogue.getBoundingClientRect().top > -innerHeight) {
    if (renderer.domElement.parentElement !== factoryEl) factoryEl.appendChild(renderer.domElement);
    animateMachinery(delta);
    if (cameraMove) {
      cameraMove.elapsed += delta;
      const amount = smooth(cameraMove.elapsed / 0.85);
      camera.position.lerpVectors(cameraMove.from, cameraMove.position, amount);
      controls.target.lerpVectors(cameraMove.fromTarget, cameraMove.target, amount);
      camera.fov = THREE.MathUtils.lerp(cameraMove.fromFov, cameraMove.fov, amount);
      camera.updateProjectionMatrix();
      if (amount === 1) cameraMove = null;
    }
    controls.update();
    updateFactoryLabels();
    for (const g of hoverable) {
      const target = g === hovered ? 1.05 : 1;
      g.scale.setScalar(g.scale.x + (target - g.scale.x) * 0.2);
    }
    renderer.render(scene, camera);
  }
  requestAnimationFrame(frame);
}

resizeForest();
resizeFactory();
window.addEventListener('resize', () => { resizeForest(); resizeFactory(); });
requestAnimationFrame(frame);
