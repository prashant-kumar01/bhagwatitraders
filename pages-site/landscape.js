const noise = (seed) => {
  const value = Math.sin(seed * 12.9898) * 43758.5453;
  return value - Math.floor(value);
};

function surface(width, height) {
  const canvas = document.createElement('canvas');
  canvas.width = Math.ceil(width);
  canvas.height = Math.ceil(height);
  return canvas;
}

function treeSprite(seed) {
  const canvas = surface(360, 560);
  const g = canvas.getContext('2d');
  const bark = g.createLinearGradient(158, 0, 204, 0);
  bark.addColorStop(0, '#302e21');
  bark.addColorStop(0.45, '#88704a');
  bark.addColorStop(1, '#463e2b');
  g.fillStyle = bark;
  g.beginPath();
  g.moveTo(151, 548);
  g.bezierCurveTo(174, 510, 164, 330, 174, 220);
  g.lineTo(188, 220);
  g.bezierCurveTo(184, 366, 189, 510, 213, 548);
  g.quadraticCurveTo(180, 536, 151, 548);
  g.fill();
  g.lineCap = 'round';
  for (let i = 0; i < 10; i++) {
    const side = i % 2 ? 1 : -1;
    const y = 310 - i * 13;
    g.strokeStyle = i % 3 ? '#5d5339' : '#96815b';
    g.lineWidth = 12 - i * 0.7;
    g.beginPath();
    g.moveTo(180, y + 80);
    g.quadraticCurveTo(180 + side * 35, y + 22, 180 + side * (64 + noise(seed + i) * 38), y - 25);
    g.stroke();
  }
  for (let i = 0; i < 22; i++) {
    const x = 170 + noise(seed * 4 + i) * 20;
    g.strokeStyle = i % 2 ? 'rgba(27,30,20,.4)' : 'rgba(202,177,119,.3)';
    g.lineWidth = 0.7 + noise(i + seed) * 1.5;
    g.beginPath();
    g.moveTo(x, 355 + noise(i + 8) * 100);
    g.quadraticCurveTo(x - 5, 490, x + 3, 538);
    g.stroke();
  }
  const greens = ['#214632', '#2d5235', '#3e633b', '#4d7041', '#69884b', '#8d9f59'];
  for (let i = 0; i < 76; i++) {
    const angle = noise(seed * 81 + i) * Math.PI * 2;
    const spread = Math.sqrt(noise(seed * 47 + i + 90));
    const x = 180 + Math.cos(angle) * spread * 118;
    const y = 198 + Math.sin(angle) * spread * 140;
    const radius = 30 + noise(i + seed * 9) * 22;
    const light = Math.max(0, Math.min(5, Math.floor((340 - y - x * 0.25) / 65)));
    g.fillStyle = greens[light];
    g.beginPath();
    for (let point = 0; point <= 18; point++) {
      const a = point / 18 * Math.PI * 2;
      const r = radius * (0.78 + noise(seed + i * 19 + point % 18) * 0.22);
      const px = x + Math.cos(a) * r;
      const py = y + Math.sin(a) * r * 0.85;
      if (point === 0) g.moveTo(px, py);
      else g.lineTo(px, py);
    }
    g.closePath();
    g.fill();
    for (let leaf = 0; leaf < 12; leaf++) {
      const a = noise(i * 12 + leaf + seed) * Math.PI * 2;
      const r = Math.sqrt(noise(i + leaf * 9 + seed)) * radius * 0.8;
      g.fillStyle = leaf % 3 ? 'rgba(174,188,109,.22)' : 'rgba(17,48,30,.3)';
      g.beginPath();
      g.ellipse(x + Math.cos(a) * r, y + Math.sin(a) * r * 0.8, 2, 4, a, 0, Math.PI * 2);
      g.fill();
    }
  }
  return canvas;
}

function hills(g, width, height, base, color, seed) {
  g.fillStyle = color;
  g.beginPath();
  g.moveTo(0, height);
  for (let x = 0; x <= width + 24; x += 24) {
    g.lineTo(x, height * base + Math.sin(x / width * 8 + seed) * height * 0.025
      + Math.sin(x / width * 17 + seed) * height * 0.012);
  }
  g.lineTo(width, height);
  g.fill();
}

function groundTexture(g, width, height, forest) {
  g.lineCap = 'round';
  for (let i = 0; i < 850; i++) {
    const x = noise(i * 3 + 1) * width;
    const y = height * (0.6 + noise(i * 3 + 2) * 0.4);
    const depth = (y / height - 0.5) * 2;
    g.strokeStyle = forest
      ? (i % 3 ? 'rgba(158,170,95,.32)' : 'rgba(22,50,29,.45)')
      : (i % 3 ? 'rgba(84,75,52,.16)' : 'rgba(250,229,182,.42)');
    g.lineWidth = 0.7 + depth;
    g.beginPath();
    g.moveTo(x, y);
    g.lineTo(x + (noise(i + 4) - 0.5) * 12 * depth, y - (forest ? 12 : 2) * depth);
    g.stroke();
  }
}

function forestBackdrop(width, height, sprites) {
  const canvas = surface(width, height);
  const g = canvas.getContext('2d');
  const sky = g.createLinearGradient(0, 0, 0, height);
  sky.addColorStop(0, '#c6d6c6');
  sky.addColorStop(0.55, '#f0e9ce');
  sky.addColorStop(1, '#66764a');
  g.fillStyle = sky;
  g.fillRect(0, 0, width, height);
  hills(g, width, height, 0.43, '#adbda2', 2);
  hills(g, width, height, 0.51, '#819777', 4);
  for (let i = 0; i < 38; i++) {
    const h = height * (0.16 + noise(i + 65) * 0.22);
    const w = h * 360 / 548;
    g.globalAlpha = 0.3 + noise(i + 12) * 0.3;
    g.drawImage(sprites[i % sprites.length], i / 37 * width - w / 2, height * 0.73 - h, w, h * 560 / 548);
  }
  g.globalAlpha = 1;
  const ground = g.createLinearGradient(0, height * 0.66, 0, height);
  ground.addColorStop(0, '#8a9865');
  ground.addColorStop(0.4, '#607846');
  ground.addColorStop(1, '#2e4933');
  g.fillStyle = ground;
  g.beginPath();
  g.moveTo(0, height * 0.72);
  g.quadraticCurveTo(width * 0.5, height * 0.65, width, height * 0.74);
  g.lineTo(width, height);
  g.lineTo(0, height);
  g.fill();
  g.fillStyle = 'rgba(183,167,119,.38)';
  g.beginPath();
  g.moveTo(width * 0.62, height * 0.72);
  g.bezierCurveTo(width * 0.8, height * 0.8, width * 0.46, height * 0.91, width * 0.59, height);
  g.lineTo(width * 0.36, height);
  g.bezierCurveTo(width * 0.38, height * 0.88, width * 0.73, height * 0.78, width * 0.6, height * 0.72);
  g.fill();
  groundTexture(g, width, height, true);
  return canvas;
}

function yardScenery(width, height) {
  const canvas = surface(width, height);
  const g = canvas.getContext('2d');
  // Only local yard details belong on this stamp; the route owns the landscape.
  g.save();
  g.beginPath();
  g.rect(0, 480, width, height - 480);
  g.clip();
  groundTexture(g, width, height, false);
  g.strokeStyle = 'rgba(105,92,65,.19)';
  g.lineWidth = Math.max(2, width * 0.005);
  g.setLineDash([6, 9]);
  for (const offset of [0, width * 0.055]) {
    g.beginPath();
    g.moveTo(width * 0.49 + offset, height);
    g.bezierCurveTo(width * 0.68 + offset, height * 0.83, width * 0.59 + offset, height * 0.7, width * 0.66 + offset, height * 0.54);
    g.stroke();
  }
  g.setLineDash([]);
  g.restore();
  const compact = width <= 820;
  const x = width * 0.055, y = height * (compact ? 0.49 : 0.42);
  const w = width * (compact ? 0.88 : 0.46), h = height * 0.17;
  g.fillStyle = 'rgba(48,46,31,.18)';
  g.beginPath();
  g.ellipse(x + w * 0.56, y + h, w * 0.6, h * 0.18, 0, 0, Math.PI * 2);
  g.fill();
  g.fillStyle = '#514e37';
  g.fillRect(x, y, w, h);
  for (let i = 0; i < 30; i++) {
    g.fillStyle = i % 3 ? '#827855' : '#736a4b';
    g.fillRect(x + i / 30 * w, y + h * 0.08, w / 34, h * 0.83);
  }
  for (let i = 0; i < 3; i++) {
    g.fillStyle = '#343d2c';
    g.fillRect(x + w * (0.08 + i * 0.31), y + h * 0.12, w * 0.23, h * 0.8);
  }
  g.fillStyle = '#515d4f';
  g.beginPath();
  g.moveTo(x - w * 0.05, y + h * 0.06);
  g.lineTo(x + w * 0.5, y - h * 0.45);
  g.lineTo(x + w * 1.05, y + h * 0.06);
  g.closePath();
  g.fill();
  g.strokeStyle = '#78806b';
  g.lineWidth = 1;
  for (let i = 0; i <= 24; i++) {
    const roofX = x + (-0.05 + i / 24 * 1.1) * w;
    g.beginPath();
    g.moveTo(x + w * 0.5, y - h * 0.45);
    g.lineTo(roofX, y + h * 0.06);
    g.stroke();
  }
  if (!compact) {
    g.fillStyle = '#b79b63';
    g.fillRect(x + w * 0.16, y + h * 0.12, w * 0.68, h * 0.25);
    g.fillStyle = '#293d30';
    g.font = `700 ${Math.min(18, width * 0.014)}px system-ui`;
    g.textAlign = 'center';
    g.fillText('BHAGWATI INDUSTRIES TIMBER YARD', x + w * 0.5, y + h * 0.29);
  }
  const fade = g.createLinearGradient(width * 0.85, 0, width, 0);
  fade.addColorStop(0, 'rgba(0,0,0,0)');
  fade.addColorStop(1, 'rgba(0,0,0,1)');
  g.globalCompositeOperation = 'destination-out';
  g.fillStyle = fade;
  g.fillRect(width * 0.85, 0, width * 0.15, height);
  return canvas;
}

let treeSprites;

export function createLandscape(width, height) {
  if (!treeSprites) treeSprites = Array.from({ length: 6 }, (_, i) => treeSprite(i + 1));
  return {
    trees: treeSprites,
    forest: forestBackdrop(width, height, treeSprites),
    yard: yardScenery(1850, 760),
  };
}
