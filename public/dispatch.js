import { drawBoardBundle, drawFactoryBuilding, drawTruck, drawWorker, getSceneBounds, getYardCamera } from './logistics.js';

const clamp = (x) => Math.max(0, Math.min(1, x));
const ease = (x) => { const t = clamp(x); return t * t * (3 - 2 * t); };
const between = (t, a, b) => ease((t - a) / (b - a));
const mix = (a, b, t) => a + (b - a) * t;

export function getDeliveryState(progress) {
  const t = clamp(progress);
  const travel = between(t, 0.32, 0.72);
  const load = between(t, 0.07, 0.2);
  const unload = between(t, 0.81, 0.88);
  const truckX = 530 + travel * 1800;
  const cargoX = t < 0.24 ? mix(330, 680, load) : mix(truckX + 150, 2300, unload);
  const cargoY = t < 0.24 ? 480 - between(t, 0, 0.07) * 50 + between(t, 0.2, 0.24) * 64
    : 494 - between(t, 0.78, 0.81) * 64 + between(t, 0.88, 0.92) * 48;
  return {
    phase: t < 0.24 ? 'loading' : t < 0.32 ? 'secured' : t < 0.72 ? 'driving'
      : t < 0.78 ? 'arrived' : t < 0.92 ? 'unloading' : 'stored',
    truckX,
    cameraX: travel * 1700,
    wheelRotation: travel * 1800 / 26,
    loaded: t >= 0.24 && t < 0.78,
    straps: between(t, 0.24, 0.3) * (1 - between(t, 0.73, 0.78)),
    cargoX, cargoY,
    loadingForkliftX: t < 0.24 ? cargoX - 125 : mix(555, 200, between(t, 0.24, 0.32)),
    loadingForkY: t < 0.24 ? cargoY + 2 : mix(496, 506, between(t, 0.24, 0.32)),
    receivingForkliftX: t < 0.78 ? mix(2140, 2355, between(t, 0.72, 0.78))
      : t < 0.92 ? cargoX - 125 : mix(2175, 1980, between(t, 0.92, 0.99)),
    receivingForkY: t < 0.78 ? 496 : t < 0.92 ? cargoY + 2 : mix(480, 500, between(t, 0.92, 0.99)),
  };
}

function forklift(g, x, forkY) {
  g.fillStyle = 'rgba(39,44,31,.18)';
  g.beginPath();
  g.ellipse(x - 35, 554, 90, 12, 0, 0, Math.PI * 2);
  g.fill();
  g.fillStyle = '#d5a246';
  g.fillRect(x - 110, 482, 110, 50);
  g.fillStyle = '#354b43';
  g.fillRect(x - 75, 414, 7, 75);
  g.fillRect(x - 20, 414, 7, 75);
  g.fillRect(x - 82, 410, 76, 8);
  g.fillRect(x, 402, 10, 141);
  g.fillRect(x, forkY, 145, 7);
  g.fillStyle = '#304c5d';
  g.fillRect(x - 58, 453, 25, 30);
  g.fillStyle = '#b28058';
  g.beginPath();
  g.arc(x - 45, 445, 9, 0, Math.PI * 2);
  g.fill();
  g.fillStyle = '#efc34e';
  g.fillRect(x - 58, 433, 26, 7);
  for (const wheelX of [x - 90, x - 5]) {
    g.fillStyle = '#293c36';
    g.beginPath();
    g.arc(wheelX, 538, 18, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = '#b7c1ad';
    g.beginPath();
    g.arc(wheelX, 538, 8, 0, Math.PI * 2);
    g.fill();
  }
}

function godown(g) {
  g.fillStyle = '#b8af97';
  g.fillRect(80, 235, 1040, 270);
  g.fillStyle = '#526458';
  g.beginPath();
  g.moveTo(45, 245);
  g.lineTo(600, 100);
  g.lineTo(1155, 245);
  g.closePath();
  g.fill();
  g.strokeStyle = 'rgba(87,92,72,.25)';
  g.lineWidth = 2;
  for (let x = 95; x < 1110; x += 22) {
    g.beginPath();
    g.moveTo(x, 245);
    g.lineTo(x, 500);
    g.stroke();
  }
  g.fillStyle = '#263d33';
  g.fillRect(220, 180, 760, 72);
  g.strokeStyle = '#cfb17a';
  g.strokeRect(220, 180, 760, 72);
  g.fillStyle = '#fff0cd';
  g.font = '700 43px system-ui';
  g.textAlign = 'center';
  g.fillText('BHAGWATI INDUSTRIES GODOWN', 600, 230);
  g.fillStyle = '#394337';
  g.fillRect(365, 290, 475, 215);
  g.fillStyle = '#c9b894';
  g.fillRect(375, 453, 455, 52);
  g.fillStyle = '#a1beb8';
  for (const x of [140, 900]) g.fillRect(x, 310, 150, 70);
  for (const x of [470, 730]) {
    g.fillStyle = '#775b35';
    g.fillRect(x - 115, 474, 230, 12);
    drawBoardBundle(g, x, 472);
  }
}

export function drawDelivery(g, width, height, state, trees, entry = 0) {
  const sky = g.createLinearGradient(0, 0, 0, height);
  sky.addColorStop(0, '#d8dfce');
  sky.addColorStop(0.55, '#ece4cc');
  sky.addColorStop(1, '#d0bd96');
  g.fillStyle = sky;
  g.fillRect(0, 0, width, height);
  g.save();
  const camera = getYardCamera(width, height);
  const zoom = 1 + clamp(entry) * 1.5;
  const { left, right, bottom } = getSceneBounds(width, height, camera, zoom);
  g.translate(camera.x, camera.y);
  g.scale(camera.scale, camera.scale);
  if (entry > 0) {
    g.translate(600, 400);
    g.scale(zoom, zoom);
    g.translate(-600, -400);
  }
  g.fillStyle = '#aab99b';
  g.beginPath();
  g.moveTo(left - 20, 540);
  for (let x = Math.floor(left / 20) * 20; x <= right + 20; x += 20) {
    g.lineTo(x, 370 + Math.sin((x + state.cameraX * 0.16) / 190) * 25);
  }
  g.lineTo(right + 20, 540);
  g.closePath();
  g.fill();
  g.globalAlpha = 0.55;
  const firstTree = Math.floor((left + (state.cameraX * 0.35) % 165) / 165) - 1;
  const lastTree = Math.ceil((right + (state.cameraX * 0.35) % 165) / 165) + 1;
  for (let i = firstTree; i <= lastTree; i++) {
    const x = i * 165 - (state.cameraX * 0.35) % 165;
    g.drawImage(trees[((i + 1) % trees.length + trees.length) % trees.length], x - 35, 320, 100, 160);
  }
  g.globalAlpha = 1;
  g.fillStyle = '#c7b99b';
  g.fillRect(left, 480, right - left, Math.max(0, bottom - 480));
  g.save();
  g.translate(-state.cameraX, 0);
  drawFactoryBuilding(g);
  g.fillStyle = '#f4e3b4';
  g.fillRect(450, 282, 300, 30);
  g.fillStyle = '#3e503a';
  g.font = '600 16px system-ui';
  g.textAlign = 'center';
  g.fillText('FINISHED BOARD DISPATCH', 600, 303);
  drawWorker(g, 220, 522, 95, 'inspect');
  g.translate(1700, 0);
  godown(g);
  drawWorker(g, 220, 522, 100, 'inspect');
  drawWorker(g, 1030, 522, 95, 'signal', Math.sin(state.cameraX / 70), -1);
  g.restore();
  g.fillStyle = '#6e766d';
  g.fillRect(left, 535, right - left, 105);
  g.fillStyle = '#e7dab3';
  g.fillRect(left, 535, right - left, 4);
  for (let x = Math.floor((left + state.cameraX) / 120) * 120 - state.cameraX; x < right; x += 120) g.fillRect(x, 585.5, 65, 4);
  g.save();
  g.translate(-state.cameraX, 0);
  forklift(g, state.loadingForkliftX, state.loadingForkY);
  forklift(g, state.receivingForkliftX, state.receivingForkY);
  drawTruck(g, state, 'boards');
  if (!state.loaded) {
    g.fillStyle = '#775b35';
    if (state.phase === 'stored') g.fillRect(state.cargoX - 125, 478, 250, 12);
    drawBoardBundle(g, state.cargoX, state.cargoY);
  }
  g.restore();
  g.restore();
}
