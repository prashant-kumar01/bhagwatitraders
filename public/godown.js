import * as THREE from 'three';

const clamp = (x) => Math.max(0, Math.min(1, x));
const ease = (x) => { const t = clamp(x); return t * t * (3 - 2 * t); };
const mix = (a, b, t) => a + (b - a) * t;
const views = {
  all: { position: [0, 12, 30], target: [0, 3, -13], halfWidth: 18 },
  boards: { position: [-1, 7, 15], target: [-11, 3, 0], halfWidth: 6 },
  doors: { position: [0, 7, 15], target: [11, 3, 0], halfWidth: 6 },
  windows: { position: [0, 7, 1], target: [11, 3, -14], halfWidth: 6 },
};
const stops = [
  { at: 0, view: { position: [0, 7, 46], target: [0, 3, -13], halfWidth: 18 } },
  { at: 0.22, view: views.all },
  { at: 0.42, view: views.boards },
  { at: 0.62, view: views.doors },
  { at: 0.82, view: views.windows },
  { at: 1, view: views.all },
];

export function getGodownState(progress) {
  const t = clamp(progress);
  const end = stops.findIndex((stop, index) => index > 0 && t <= stop.at);
  const from = stops[end - 1];
  const to = stops[end];
  const amount = ease((t - from.at) / (to.at - from.at));
  return {
    opacity: ease(t / 0.16),
    zone: t < 0.3 ? 'all' : t < 0.5 ? 'boards' : t < 0.7 ? 'doors' : t < 0.9 ? 'windows' : 'all',
    position: from.view.position.map((value, i) => mix(value, to.view.position[i], amount)),
    target: from.view.target.map((value, i) => mix(value, to.view.target[i], amount)),
    halfWidth: mix(from.view.halfWidth, to.view.halfWidth, amount),
  };
}

export function createGodown({ boardModels, doorModel, windowModel }) {
  const stockModels = boardModels.map(model => {
    const stack = model.clone();
    stack.children.forEach(sheet => { sheet.scale.y = 0.88; });
    return stack;
  });
  const scene = new THREE.Scene();
  scene.name = 'bhagwati-godown';
  scene.background = new THREE.Color(0xe4ddca);
  scene.fog = new THREE.Fog(0xe4ddca, 75, 160);
  const camera = new THREE.PerspectiveCamera(52, 1, 0.1, 220);
  scene.add(new THREE.HemisphereLight(0xfff5dc, 0x7d8171, 2.2));
  const sun = new THREE.DirectionalLight(0xffedcc, 2.5);
  sun.position.set(-15, 25, 30);
  scene.add(sun);
  const steel = new THREE.MeshStandardMaterial({ color: 0x36554b, metalness: 0.4, roughness: 0.6 });
  const shelf = new THREE.MeshStandardMaterial({ color: 0xc28b46, roughness: 0.8 });
  const concrete = new THREE.MeshStandardMaterial({ color: 0xb5b6a4, roughness: 1 });
  const wall = new THREE.MeshStandardMaterial({ color: 0xdbd6c3, roughness: 1 });
  const safety = new THREE.MeshStandardMaterial({ color: 0xe9b84e, roughness: 0.8 });
  const lamp = new THREE.MeshBasicMaterial({ color: 0xfff5d6 });
  const glass = new THREE.MeshStandardMaterial({ color: 0xb9d7d0, emissive: 0x718f85, emissiveIntensity: 0.35 });
  const zoneGroups = {};

  function box(w, h, d, material, x, y, z, parent = scene) {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), material);
    mesh.position.set(x, y, z);
    parent.add(mesh);
    return mesh;
  }

  function sign(text, width, x, y, z, parent = scene, alwaysVisible = false) {
    const canvas = document.createElement('canvas');
    canvas.width = 1024;
    canvas.height = 128;
    const g = canvas.getContext('2d');
    g.fillStyle = '#24463a';
    g.fillRect(0, 0, 1024, 128);
    g.strokeStyle = '#dfbc77';
    g.lineWidth = 6;
    g.strokeRect(3, 3, 1018, 122);
    g.fillStyle = '#fff2d6';
    g.font = '700 52px system-ui';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText(text, 512, 64, 970);
    const texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = THREE.SRGBColorSpace;
    const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: texture, depthTest: !alwaysVisible }));
    if (alwaysVisible) sprite.renderOrder = 1;
    sprite.scale.set(width, width / 8, 1);
    sprite.position.set(x, y, z);
    parent.add(sprite);
  }

  box(44, 0.2, 72, concrete, 0, -0.1, 1);
  box(44, 16, 0.4, wall, 0, 8, -34);
  for (const x of [-22, 22]) {
    box(0.3, 16, 70, wall, x, 8, 0);
    for (const z of [-28, -14, 0, 14, 28]) {
      box(0.45, 14, 0.45, steel, x * 0.96, 7, z);
      box(0.2, 3, 8, glass, x * 0.98, 10.5, z);
    }
  }
  for (const z of [-28, -14, 0, 14, 28]) {
    for (const x of [-10, 0, 10]) box(5, 0.12, 0.6, lamp, x, 13.4, z);
  }
  for (const x of [-5.7, 5.7]) box(0.1, 0.025, 64, safety, x, 0.025, 0);
  for (let z = -25; z < 30; z += 8) {
    box(0.15, 0.025, 2, safety, 0, 0.03, z);
    const arrow = new THREE.Mesh(new THREE.ConeGeometry(0.38, 0.7, 3), safety);
    arrow.rotation.x = -Math.PI / 2;
    arrow.position.set(0, 0.05, z - 1.1);
    scene.add(arrow);
  }
  sign('BHAGWATI INDUSTRIES GODOWN', 21, 0, 11.7, -32, scene, true);

  function rack(name, zone, x, z) {
    const group = new THREE.Group();
    group.name = `godown-${name}`;
    group.position.set(x, 0, z);
    scene.add(group);
    for (const px of [-3.8, 3.8]) for (const pz of [-2.7, 2.7]) {
      box(0.16, 8.5, 0.16, steel, px, 4.25, pz, group);
    }
    for (const y of [0.4, 4.4, 8.4]) {
      box(7.8, 0.18, 5.6, shelf, 0, y, 0, group);
    }
    sign({ boards: 'BOARDS', doors: 'DOORS', windows: 'WINDOWS' }[zone], 7.5, 0, 9.2, 0, group);
    const outline = new THREE.Mesh(new THREE.BoxGeometry(8.2, 0.035, 6), safety);
    outline.position.y = 0.025;
    outline.visible = false;
    group.add(outline);
    (zoneGroups[zone] ??= []).push(outline);
    return group;
  }

  for (let i = 0; i < stockModels.length; i++) {
    const group = rack(['A1-Plywood', 'A2-MDF', 'A3-Blockboard'][i], 'boards', -11, 14 - i * 14);
    for (const y of [0.5, 4.5]) {
      const stack = stockModels[i].clone();
      stack.name = 'godown-board-stack';
      stack.scale.set(2.5, 1.5, 3);
      stack.position.y = y;
      group.add(stack);
    }
  }
  for (const z of [14, 0]) {
    const group = rack(z === 14 ? 'B1-Doors' : 'B2-Doors', 'doors', 11, z);
    for (const y of [0.5, 4.5]) for (const x of [-1.9, 1.9]) for (let depth = 0; depth < 4; depth++) {
      const door = doorModel.clone();
      door.name = 'godown-stored-door';
      door.scale.setScalar(1.6);
      door.position.set(x, y, 1.8 - depth * 0.85);
      group.add(door);
    }
  }
  const windowRack = rack('C1-Windows', 'windows', 11, -14);
  for (const y of [0.5, 4.5]) for (const x of [-2.4, 0, 2.4]) for (let depth = 0; depth < 3; depth++) {
    const frame = windowModel.clone();
    frame.name = 'godown-stored-window';
    frame.scale.setScalar(1.6);
    frame.position.set(x, y, 1.6 - depth * 1.3);
    windowRack.add(frame);
  }
  for (let i = 0; i < stockModels.length; i++) {
    const stack = stockModels[i].clone();
    stack.scale.set(2.3, 1.2, 2.3);
    stack.position.set(-12 + i * 12, 0.3, -28);
    scene.add(stack);
    box(6, 0.3, 3, shelf, -12 + i * 12, 0.15, -28);
  }
  const received = stockModels[0].clone();
  received.name = 'godown-received-boards';
  received.scale.set(2.5, 1.2, 3);
  received.position.set(-10, 0.3, 23);
  scene.add(received);
  box(6.5, 0.3, 4, shelf, -10, 0.15, 23);

  return {
    scene, camera,
    resize(width, height) {
      camera.aspect = width / height;
      camera.updateProjectionMatrix();
    },
    update(progress, selectedZone = null, reducedMotion = false) {
      const state = getGodownState(progress);
      const view = selectedZone ? views[selectedZone] : reducedMotion ? views[state.zone] : state;
      const target = new THREE.Vector3(...view.target);
      const offset = new THREE.Vector3(...view.position).sub(target);
      const fitDistance = view.halfWidth / (Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)) * camera.aspect);
      offset.setLength(Math.max(offset.length(), fitDistance));
      camera.position.copy(target).add(offset);
      camera.lookAt(target);
      for (const [zone, markers] of Object.entries(zoneGroups)) {
        markers.forEach((marker) => { marker.visible = (selectedZone ?? state.zone) === zone; });
      }
    },
  };
}
