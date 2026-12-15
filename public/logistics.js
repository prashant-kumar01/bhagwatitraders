const clamp = (n) => Math.max(0, Math.min(1, n));
const ease = (n) => { const t = clamp(n); return t * t * (3 - 2 * t); };
const between = (t, start, end) => ease((t - start) / (end - start));
const mix = (a, b, t) => a + (b - a) * t;
const stackPositions = [[0, 0], [0, 1], [1, 0]];
const stackLogOffset = (row, col) => row * 24 + col * 4;
const logRadius = 12;
const boardLayers = 7;
const boardLayerPitch = 9;
const boardLayerHeight = 8;
export const COLLECTION_LOG_COUNT = 3 * stackPositions.length;

export function getCollectionState(progress) {
  const t = clamp(progress);
  const count = COLLECTION_LOG_COUNT;
  const step = Math.min(t * count, count);
  const active = Math.floor(step);
  const local = step - active;
  const lift = between(local, 0, 0.22);
  const transfer = between(local, 0.22, 0.74);
  const lower = between(local, 0.74, 1);
  const logs = Array.from({ length: count }, (_, i) => {
    const sourceRow = 2 - Math.floor(i / 3);
    const sourceCol = i % 3;
    const sourceX = -790 - 125 + sourceCol * 14 + sourceRow * 7;
    const sourceY = 520 - sourceRow * 20 - sourceCol * 4;
    const [row, col] = stackPositions[i % stackPositions.length];
    const targetX = [-350, -40, 270][Math.floor(i / stackPositions.length)] - 125 + col * 14 + row * 7;
    const targetY = 520 - stackLogOffset(row, col);
    if (i < active) return { x: targetX, y: targetY, location: 'stacked' };
    if (i > active) return { x: sourceX, y: sourceY, location: 'source' };
    const raisedY = Math.min(sourceY, targetY) - 125;
    return {
      x: mix(sourceX, targetX, transfer),
      y: mix(mix(sourceY, raisedY, lift), targetY, lower),
      location: 'moving',
    };
  });
  return { logs, active, cameraX: mix(-840, -650, ease(t)) };
}

export function getLogisticsState(progress) {
  const t = clamp(progress);
  const lift = between(t, 0.08, 0.25);
  const transfer = between(t, 0.25, 0.43);
  const lower = between(t, 0.43, 0.55);
  const retract = between(t, 0.61, 0.68);
  const travel = between(t, 0.68, 1);
  const loaded = t >= 0.55;
  const truckX = 530 + travel * 1800;
  const cargoX = mix(270, 680, transfer);
  const cargoY = 520 - lift * 163 + lower * 137;
  const phase = t < 0.08 ? 'grip' : t < 0.25 ? 'lift' : t < 0.43 ? 'transfer'
    : t < 0.55 ? 'lower' : t < 0.68 ? 'secure' : t < 0.98 ? 'drive' : 'arrived';
  return {
    phase, loaded, travel, truckX,
    sourceShadow: 1 - lift,
    cameraX: travel * 1700,
    cargoX: loaded ? truckX + 150 : cargoX,
    cargoY,
    gripX: mix(cargoX, 310, retract),
    gripY: mix(cargoY - 77, 280, retract),
    clawOpen: 30 - between(t, 0, 0.08) * 18 + between(t, 0.55, 0.61) * 24,
    carrierX: mix(55, 90, between(t, 0, 0.08)),
    straps: between(t, 0.61, 0.68),
    wheelRotation: travel * 1800 / 26,
  };
}

export function getYardCamera(width, height, entry = 1, travelCameraX = 0) {
  const approach = ease(entry);
  const scale = Math.min(width / 1200, height / 760) * mix(1.12, 1, approach);
  return {
    scale,
    x: (width - 1200 * scale) / 2,
    y: Math.min(height * mix(0.61, 0.53, approach) - 350 * scale, height - 640 * scale),
    cameraX: travelCameraX - 650 * (1 - approach),
  };
}

export function getSceneBounds(width, height, camera, zoom = 1) {
  const left = -camera.x / camera.scale;
  const right = (width - camera.x) / camera.scale;
  const bottom = (height - camera.y) / camera.scale;
  return {
    left: 600 + (left - 600) / zoom,
    right: 600 + (right - 600) / zoom,
    bottom: 400 + (bottom - 400) / zoom,
  };
}

export function getRoadsideTrees(cameraX, left = 0, right = 1200) {
  const trees = [];
  for (const [layer, spacing, parallax, height, baseY, opacity] of [
    ['far', 145, 0.2, 125, 430, 0.4],
    ['near', 210, 0.4, 185, 485, 1],
  ]) {
    const offset = cameraX * parallax;
    const first = Math.floor((left + offset) / spacing) - 1;
    const last = Math.ceil((right + offset) / spacing) + 1;
    for (let index = first; index <= last; index++) {
      const h = height + Math.sin(index * 2.7) * 20;
      trees.push({
        layer, index, parallax, opacity,
        x: index * spacing - offset,
        y: baseY - h,
        width: h * 110 / 180,
        height: h,
      });
    }
  }
  return trees;
}

export function drawTimberLog(g, x, y, length, radius) {
  const bark = g.createLinearGradient(0, y - radius, 0, y + radius);
  bark.addColorStop(0, '#bb8c54');
  bark.addColorStop(0.45, '#82512f');
  bark.addColorStop(1, '#57391f');
  g.fillStyle = bark;
  g.fillRect(x, y - radius, length, radius * 2);
  g.strokeStyle = '#d7a665';
  g.lineWidth = Math.max(1, radius * 0.1);
  for (const offset of [-0.5, 0.3]) {
    g.beginPath();
    g.moveTo(x, y + radius * offset);
    g.lineTo(x + length, y + radius * offset);
    g.stroke();
  }
  g.fillStyle = '#edc58b';
  g.beginPath();
  g.ellipse(x + length, y, radius * 0.6, radius, 0, 0, Math.PI * 2);
  g.fill();
  g.strokeStyle = '#a57643';
  g.beginPath();
  g.ellipse(x + length, y, radius * 0.3, radius * 0.65, 0, 0, Math.PI * 2);
  g.stroke();
  g.lineWidth = Math.max(0.6, radius * 0.07);
  for (const ring of [0.2, 0.45, 0.8]) {
    g.beginPath();
    g.ellipse(x + length, y, radius * 0.6 * ring, radius * ring, 0, 0, Math.PI * 2);
    g.stroke();
  }
  for (let line = 0; line < 4; line++) {
    const offset = (line / 3 - 0.5) * radius * 1.4;
    g.strokeStyle = line % 2 ? 'rgba(43,35,22,.45)' : 'rgba(219,180,111,.45)';
    g.beginPath();
    g.moveTo(x, y + offset);
    g.bezierCurveTo(x + length * 0.3, y + offset + radius * 0.2,
      x + length * 0.7, y + offset - radius * 0.2, x + length * 0.97, y + offset);
    g.stroke();
  }
}

export function drawWorker(g, x, feetY, height, pose = 'stand', motion = 0, facing = 1) {
  g.save();
  g.translate(x, feetY);
  g.scale(height / 100 * facing, height / 100);
  g.fillStyle = 'rgba(32,38,31,.18)';
  g.beginPath();
  g.ellipse(0, 0, 22, 4, 0, 0, Math.PI * 2);
  g.fill();
  g.lineCap = 'round';
  g.lineJoin = 'round';
  g.strokeStyle = '#283d48';
  g.lineWidth = 12;
  for (const side of [-1, 1]) {
    g.beginPath();
    g.moveTo(side * 7, -39);
    g.lineTo(side * 9, -23);
    g.lineTo(side * 12, -6);
    g.stroke();
    g.fillStyle = '#202a29';
    g.fillRect(side * 12 - 7, -7, 18, 7);
  }
  g.fillStyle = '#e8a633';
  g.beginPath();
  g.moveTo(-12, -72);
  g.lineTo(12, -72);
  g.lineTo(16, -39);
  g.lineTo(-16, -39);
  g.closePath();
  g.fill();
  g.fillStyle = '#e9edca';
  g.fillRect(-8, -68, 3, 25);
  g.fillRect(5, -68, 3, 25);
  g.fillRect(-15, -48, 30, 4);

  const cutting = pose === 'cut';
  const carrying = pose === 'carry';
  const inspecting = pose === 'inspect';
  if (inspecting) {
    g.fillStyle = '#ede4c9';
    g.fillRect(10, -59, 22, 30);
    g.fillStyle = '#4d655c';
    g.fillRect(16, -61, 10, 4);
    for (let row = 0; row < 3; row++) g.fillRect(14, -51 + row * 6, 14, 1.5);
  }
  const hands = cutting ? [[9, -51 + motion], [28, -50 + motion]]
    : inspecting ? [[5, -55], [28, -48]]
      : [[-18, -35], pose === 'signal' ? [30 + motion * 6, -104] : [20, -35]];
  g.strokeStyle = '#34515a';
  g.lineWidth = 9;
  for (let i = 0; i < 2; i++) {
    const side = i === 0 ? -1 : 1;
    const [hx, hy] = hands[i];
    g.beginPath();
    g.moveTo(side * 13, -65);
    g.lineTo(cutting || inspecting ? side * 16 : side * 23, pose === 'signal' && i === 1 ? -79 : -51);
    g.lineTo(hx, hy);
    g.stroke();
    g.fillStyle = '#e4dfcb';
    g.beginPath();
    g.arc(hx, hy, 4, 0, Math.PI * 2);
    g.fill();
  }
  if (cutting || carrying) {
    g.save();
    g.translate(cutting ? 19 : 21, cutting ? -46 + motion : -30);
    if (carrying) g.rotate(0.65);
    g.fillStyle = '#b7c1bd';
    g.fillRect(8, -3, 30, 7);
    g.strokeStyle = '#43534d';
    g.lineWidth = 2;
    g.strokeRect(8, -3, 30, 7);
    g.fillStyle = '#d8662d';
    g.fillRect(-10, -8, 24, 16);
    g.strokeStyle = '#293c36';
    g.lineWidth = 4;
    g.strokeRect(-8, -13, 14, 8);
    g.restore();
  }
  g.fillStyle = '#a96e48';
  g.fillRect(-4, -78, 8, 9);
  g.beginPath();
  g.arc(0, -83, 10, 0, Math.PI * 2);
  g.fill();
  g.fillRect(7, -85, 5, 5);
  g.fillStyle = '#263d40';
  g.fillRect(3, -86, 4, 2);
  g.fillRect(-11, -86, 5, 10);
  g.fillStyle = '#f2c44f';
  g.beginPath();
  g.arc(0, -90, 12, Math.PI, Math.PI * 2);
  g.fill();
  g.fillRect(-15, -91, 30, 5);
  g.restore();
}

function drawBundle(g, x, bottomY) {
  for (const [row, col] of stackPositions) {
    drawTimberLog(g, x - 125 + col * 14 + row * 7,
      bottomY - stackLogOffset(row, col), 225, logRadius);
  }
}

function drawWheel(g, x, y, radius, rotation) {
  g.save();
  g.translate(x, y);
  g.rotate(rotation);
  g.fillStyle = '#232c2b';
  g.beginPath();
  g.arc(0, 0, radius, 0, Math.PI * 2);
  g.fill();
  g.strokeStyle = '#505953';
  g.lineWidth = 3;
  g.beginPath();
  g.arc(0, 0, radius - 5, 0, Math.PI * 2);
  g.stroke();
  g.fillStyle = '#bec5bd';
  g.beginPath();
  g.arc(0, 0, radius * 0.48, 0, Math.PI * 2);
  g.fill();
  g.fillStyle = '#485750';
  for (let i = 0; i < 5; i++) {
    const angle = i * Math.PI * 2 / 5;
    g.beginPath();
    g.arc(Math.cos(angle) * radius * 0.3, Math.sin(angle) * radius * 0.3, 2, 0, Math.PI * 2);
    g.fill();
  }
  g.restore();
}

export function drawTruck(g, state, cargo = 'logs') {
  g.save();
  g.translate(state.truckX, 0);
  g.fillStyle = 'rgba(32, 38, 31, .18)';
  g.beginPath();
  g.ellipse(225, 575, 245, 12, 0, 0, Math.PI * 2);
  g.fill();
  g.fillStyle = '#303d3a';
  g.fillRect(-12, 510, 450, 21);
  g.fillStyle = '#b5c2b8';
  g.fillRect(-12, 505, 322, 6);
  for (let x = 0; x < 310; x += 44) {
    g.fillStyle = x % 88 === 0 ? '#e5be6c' : '#263f35';
    g.fillRect(x, 512, 32, 5);
  }
  const cab = g.createLinearGradient(330, 410, 440, 535);
  cab.addColorStop(0, '#4b8871');
  cab.addColorStop(1, '#183d32');
  g.fillStyle = cab;
  g.beginPath();
  g.moveTo(330, 510);
  g.lineTo(330, 419);
  g.quadraticCurveTo(330, 408, 342, 408);
  g.lineTo(402, 408);
  g.lineTo(433, 453);
  g.lineTo(445, 510);
  g.closePath();
  g.fill();
  g.fillStyle = '#afd2d5';
  g.beginPath();
  g.moveTo(376, 421);
  g.lineTo(398, 421);
  g.lineTo(421, 455);
  g.lineTo(376, 455);
  g.closePath();
  g.fill();
  g.fillRect(343, 421, 25, 34);
  g.fillStyle = '#cbd3c5';
  g.fillRect(374, 465, 12, 3);
  g.fillRect(425, 496, 23, 8);
  g.fillStyle = '#ffe4a3';
  g.fillRect(433, 478, 10, 11);
  g.fillStyle = '#f9e9c5';
  g.font = '700 11px system-ui';
  g.textAlign = 'center';
  g.fillText('BHAGWATI', 377, 491);
  for (const x of [38, 90, 284, 388]) drawWheel(g, x, 544, 26, state.wheelRotation);
  if (state.loaded) {
    const cargoY = 494;
    if (cargo === 'boards') drawBoardBundle(g, 150, cargoY);
    else drawBundle(g, 150, cargoY);
    const cargoTop = cargo === 'boards'
      ? cargoY - (boardLayers - 1) * boardLayerPitch - boardLayerHeight
      : cargoY - Math.max(...stackPositions.map(([row, col]) => stackLogOffset(row, col))) - logRadius;
    g.globalAlpha = state.straps;
    g.strokeStyle = '#dbaa4a';
    g.lineWidth = 5;
    for (const x of [70, 235]) {
      g.beginPath();
      g.moveTo(x, 510);
      g.lineTo(x, cargoTop);
      g.stroke();
    }
    g.globalAlpha = 1;
  }
  g.restore();
}

function drawCarrier(g, state) {
  const base = state.carrierX;
  g.fillStyle = 'rgba(32, 38, 31, .16)';
  g.beginPath();
  g.ellipse(base + 45, 575, 105, 12, 0, 0, Math.PI * 2);
  g.fill();
  g.fillStyle = '#d7a64b';
  g.fillRect(base - 50, 479, 175, 51);
  g.fillStyle = '#364d47';
  g.fillRect(base - 40, 426, 65, 54);
  g.fillStyle = '#a6cdd0';
  g.fillRect(base - 31, 435, 47, 31);
  const wheelRadius = 28;
  const wheelRotation = base / wheelRadius;
  drawWheel(g, base - 20, 544, wheelRadius, wheelRotation);
  drawWheel(g, base + 96, 544, wheelRadius, wheelRotation);

  const shoulder = { x: base + 85, y: 481 };
  const elbow = { x: base + 165, y: 283 };
  g.lineCap = 'round';
  for (const [color, width] of [['#354b43', 33], ['#dcb15e', 21]]) {
    g.strokeStyle = color;
    g.lineWidth = width;
    g.beginPath();
    g.moveTo(shoulder.x, shoulder.y);
    g.lineTo(elbow.x, elbow.y);
    g.lineTo(state.gripX, state.gripY - 34);
    g.stroke();
  }
  g.strokeStyle = '#a9b5b1';
  g.lineWidth = 7;
  g.beginPath();
  g.moveTo(shoulder.x - 25, shoulder.y);
  g.lineTo(elbow.x - 10, elbow.y + 55);
  g.stroke();
  g.fillStyle = '#354b43';
  g.beginPath();
  g.arc(elbow.x, elbow.y, 13, 0, Math.PI * 2);
  g.fill();
  g.strokeStyle = '#304a40';
  g.lineWidth = 6;
  g.beginPath();
  g.moveTo(state.gripX, state.gripY - 34);
  g.lineTo(state.gripX, state.gripY);
  for (const dir of [-1, 1]) {
    g.moveTo(state.gripX, state.gripY);
    g.lineTo(state.gripX + dir * state.clawOpen, state.gripY + 27);
    g.lineTo(state.gripX + dir * state.clawOpen * 0.7, state.gripY + 77);
  }
  g.stroke();
  g.lineCap = 'butt';
}

export function drawBoardBundle(g, x, bottomY) {
  for (let layer = 0; layer < boardLayers; layer++) {
    const y = bottomY - layer * boardLayerPitch;
    g.fillStyle = layer % 2 ? '#c29a5e' : '#dbb77b';
    g.fillRect(x - 125, y - boardLayerHeight, 250, boardLayerHeight);
    g.fillStyle = '#f0d7a3';
    g.fillRect(x + 105, y - 7, 20, 6);
    g.strokeStyle = 'rgba(116,78,40,.35)';
    g.lineWidth = 1;
    g.beginPath();
    g.moveTo(x - 116, y - 4);
    g.bezierCurveTo(x - 40, y - 7, x + 20, y - 1, x + 95, y - 4);
    g.stroke();
  }
}

export function drawFactoryBuilding(g) {
  g.fillStyle = '#c7baa3';
  g.fillRect(100, 215, 1000, 290);
  g.fillStyle = '#344b43';
  g.beginPath();
  g.moveTo(65, 220);
  g.lineTo(600, 80);
  g.lineTo(1135, 220);
  g.closePath();
  g.fill();
  g.fillStyle = '#9b8b73';
  for (let x = 120; x < 1100; x += 25) g.fillRect(x, 225, 2, 275);
  g.fillStyle = '#283d34';
  g.fillRect(250, 175, 700, 82);
  g.strokeStyle = '#cfa968';
  g.lineWidth = 3;
  g.strokeRect(250, 175, 700, 82);
  g.fillStyle = '#fff0cc';
  g.textAlign = 'center';
  g.font = '700 49px system-ui';
  g.fillText('BHAGWATI INDUSTRIES FACTORY', 600, 232, 650);
  g.fillStyle = '#302b25';
  g.fillRect(450, 300, 300, 205);
  g.fillStyle = '#d9b17a';
  g.fillRect(470, 450, 260, 55);
  g.fillStyle = '#a1c3c4';
  for (const x of [155, 840]) {
    g.fillRect(x, 315, 180, 90);
    g.strokeStyle = '#526760';
    g.strokeRect(x, 315, 180, 90);
    g.beginPath();
    g.moveTo(x + 90, 315);
    g.lineTo(x + 90, 405);
    g.stroke();
  }
}

export function drawLogistics(g, width, height, state, environment) {
  const sky = g.createLinearGradient(0, 0, 0, height);
  sky.addColorStop(0, '#d3ddce');
  sky.addColorStop(0.5, '#f1e5c7');
  sky.addColorStop(1, '#dcc49a');
  g.fillStyle = sky;
  g.fillRect(0, 0, width, height);
  g.save();
  const camera = getYardCamera(width, height, environment?.entry, state.cameraX);
  const collecting = environment?.collectionProgress < 1;
  const collection = collecting ? getCollectionState(environment.collectionProgress) : null;
  if (collection) camera.cameraX = collection.cameraX;
  const { left, right, bottom } = getSceneBounds(width, height, camera);
  g.translate(camera.x, camera.y);
  g.scale(camera.scale, camera.scale);

  for (const [color, baseY, parallax, wavelength, amplitude] of [
    ['#b5c3a9', 305, 0.12, 260, 24],
    ['#a4b497', 350, 0.18, 180, 28],
  ]) {
    g.fillStyle = color;
    g.beginPath();
    g.moveTo(left - 20, 535);
    for (let x = Math.floor(left / 20) * 20; x <= right + 20; x += 20) {
      g.lineTo(x, baseY + Math.sin((x + camera.cameraX * parallax) / wavelength) * amplitude);
    }
    g.lineTo(right + 20, 535);
    g.closePath();
    g.fill();
  }
  const ground = g.createLinearGradient(0, 395, 0, 760);
  ground.addColorStop(0, '#ad9d77');
  ground.addColorStop(1, '#dcc49a');
  g.fillStyle = ground;
  g.fillRect(left, 480, right - left, Math.max(0, bottom - 480));
  g.save();
  const landscapeAlpha = g.globalAlpha;
  g.fillStyle = '#737b70';
  for (const tree of getRoadsideTrees(camera.cameraX, left, right)) {
    g.globalAlpha = landscapeAlpha * tree.opacity;
    if (environment?.trees) {
      const index = (tree.index % environment.trees.length + environment.trees.length) % environment.trees.length;
      g.drawImage(environment.trees[index], tree.x - 40, tree.y, tree.width, tree.height);
    } else {
      g.fillRect(tree.x, tree.y + tree.height * 0.55, 8, tree.height * 0.45);
      g.beginPath();
      g.arc(tree.x + 4, tree.y + tree.height * 0.45, tree.width * 0.3, 0, Math.PI * 2);
      g.fill();
    }
  }
  g.restore();

  g.save();
  g.translate(-camera.cameraX, 0);
  if (environment?.yard) g.drawImage(environment.yard, -650, 0, 1850, 760);
  g.strokeStyle = '#9c9078';
  g.lineWidth = 3;
  for (let x = -650; x <= 1200; x += 45) {
    g.beginPath();
    g.moveTo(x, 450);
    g.lineTo(x, 510);
    g.stroke();
  }
  g.lineWidth = 1;
  for (const y of [470, 495]) {
    g.beginPath();
    g.moveTo(-650, y);
    g.lineTo(1200, y);
    g.stroke();
  }
  g.textAlign = 'center';
  for (const [index, centre] of [-350, -40, 270].entries()) {
    g.save();
    if (index === 2) g.globalAlpha *= state.sourceShadow;
    g.fillStyle = index === environment?.activeArea ? 'rgba(252,232,169,.5)' : 'rgba(56,44,25,.16)';
    g.beginPath();
    g.ellipse(centre + 5, 526, 150, 15, 0, 0, Math.PI * 2);
    g.fill();
    g.restore();
    if (!collecting && index !== 2) {
      const gathered = environment?.gathered ?? 1;
      g.save();
      g.globalAlpha *= gathered;
      for (const offset of [-65, 65]) {
        g.fillStyle = '#665136';
        g.fillRect(centre + offset, 513, 15, 20);
      }
      drawBundle(g, centre, 520 - (1 - gathered) * 65);
      g.restore();
    }
    g.fillStyle = index === environment?.activeArea ? '#294d3b' : '#f0e2bd';
    g.fillRect(centre + 132, 500, 28, 22);
    g.fillStyle = index === environment?.activeArea ? '#fff1cb' : '#4b4d34';
    g.font = '600 11px system-ui';
    g.fillText(`0${index + 1}`, centre + 146, 516);
  }
  drawWorker(g, -250, 522, 95, 'inspect');
  drawWorker(g, -110, 522, 100, 'signal', Math.sin((environment?.time ?? 0) * 1.8), -1);
  drawWorker(g, 1020, 522, 95, 'inspect', 0, -1);
  drawWorker(g, 1140, 522, 100, 'signal', Math.sin(state.travel * 20), -1);
  g.translate(1700, 0);
  drawFactoryBuilding(g);
  drawWorker(g, 370, 522, 105, 'signal', Math.sin(state.travel * 30));
  g.restore();

  g.fillStyle = '#626b65';
  g.fillRect(left, 535, right - left, 105);
  g.fillStyle = '#e2d5ae';
  g.fillRect(left, 535, right - left, 4);
  for (let x = Math.floor((left + camera.cameraX) / 120) * 120 - camera.cameraX; x < right; x += 120) g.fillRect(x, 585.5, 65, 4);

  g.save();
  g.translate(-camera.cameraX, 0);
  if (collection) {
    const gathered = environment?.gathered ?? 1;
    g.save();
    g.globalAlpha *= gathered;
    for (const log of collection.logs) drawTimberLog(g, log.x, log.y, 225, 12);
    const log = collection.logs[collection.active];
    if (log) {
      const gripX = log.x + 125 - 220 * (1 - (environment.collectionArrival ?? 1));
      g.globalAlpha *= 1 - between(environment.collectionProgress, 0.975, 1);
      drawCarrier(g, {
        carrierX: gripX - 220,
        gripX,
        gripY: log.y - 65,
        clawOpen: 18,
      });
    }
    g.restore();
  } else {
    g.save();
    g.globalAlpha *= environment?.vehicleReveal ?? 1;
    if (!state.loaded) {
      const gathered = environment?.gathered ?? 1;
      g.save();
      g.globalAlpha *= gathered;
      drawBundle(g, state.cargoX, state.cargoY - (1 - gathered) * 65);
      g.restore();
    }
    drawTruck(g, state);
    drawCarrier(g, state);
    g.restore();
  }
  g.restore();
  g.restore();
}
