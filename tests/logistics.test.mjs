import assert from 'node:assert/strict';
import test from 'node:test';
import { getLogisticsState as state, getYardCamera, getSceneBounds, getRoadsideTrees, getCollectionState, drawLogistics, drawTruck } from '../public/logistics.js';
import { drawDelivery, getDeliveryState } from '../public/dispatch.js';

test('collection moves one log at a time into three stacks and reverses without jumps', () => {
  for (let i = 0; i < 9; i++) {
    const start = getCollectionState(i / 9);
    const middle = getCollectionState((i + 0.5) / 9);
    const end = getCollectionState((i + 1) / 9);
    assert.equal(start.logs.filter(log => log.location === 'stacked').length, i);
    assert.equal(middle.logs.filter(log => log.location === 'moving').length, 1);
    assert.equal(end.logs.filter(log => log.location === 'stacked').length, i + 1);
    assert.deepEqual({ x: start.logs[i].x, y: start.logs[i].y }, {
      x: getCollectionState(Math.max(0, i / 9 - 0.00000001)).logs[i].x,
      y: getCollectionState(Math.max(0, i / 9 - 0.00000001)).logs[i].y,
    });
    const nearEnd = getCollectionState((i + 1) / 9 - 0.00000001).logs[i];
    assert(Math.abs(nearEnd.x - end.logs[i].x) < 0.001);
    assert(Math.abs(nearEnd.y - end.logs[i].y) < 0.001);
    assert.deepEqual(getCollectionState((i + 0.5) / 9), middle);
  }
  const end = getCollectionState(1);
  assert.equal(end.cameraX, -650);
  assert.deepEqual(end.logs.map(({ x, y }) => [x, y]), [-350, -40, 270].flatMap(centre =>
    [[0, 0], [0, 1], [1, 0]].map(([row, col]) =>
      [centre - 125 + col * 14 + row * 7, 520 - row * 24 - col * 4])));
});

test('carrier lifts, transfers and lowers timber before the secured truck departs', () => {
  assert(state(0.2).cargoY < state(0).cargoY);
  assert(state(0.4).cargoX > state(0.2).cargoX);
  assert(state(0.54).cargoY > state(0.43).cargoY);
  assert.equal(state(0.54).loaded, false);
  assert.equal(state(0.56).loaded, true);
  assert(state(0.67).gripX < state(0.56).gripX);
  assert(state(0.67).clawOpen > state(0.54).clawOpen);
  for (let t = 0; t <= 0.68; t += 0.002) {
    assert.equal(state(t).truckX, state(0).truckX);
  }
  assert.equal(state(0.68).straps, 1);
  assert(state(0.75).truckX > state(0.68).truckX);
});

test('crane wheels roll with movement and reverse when scrolling back', () => {
  function craneWheels(progress, collectionProgress) {
    const wheels = [];
    let position;
    const context = new Proxy({
      globalAlpha: 1,
      createLinearGradient: () => ({ addColorStop() {} }),
      translate(x, y) { position = { x, y }; },
      rotate(angle) {
        if (position.y === 544) wheels.push({ x: position.x, angle });
      },
    }, { get: (target, key) => key in target ? target[key] : () => {} });
    const environment = collectionProgress === undefined ? undefined : { collectionProgress };
    drawLogistics(context, 1200, 760, state(progress), environment);
    return wheels.slice(-2);
  }
  for (const [first, second] of [
    [craneWheels(0.01), craneWheels(0.06)],
    [craneWheels(0, 0.3 / 9), craneWheels(0, 0.6 / 9)],
  ]) {
    assert.equal(first.length, 2);
    assert.equal(second.length, 2);
    for (let i = 0; i < 2; i++) {
      assert(second[i].x > first[i].x);
      assert(Math.abs((second[i].angle - first[i].angle) - (second[i].x - first[i].x) / 28) < 1e-10);
    }
  }
  const before = craneWheels(0, 0.3 / 9);
  craneWheels(0, 0.6 / 9);
  assert.deepEqual(craneWheels(0, 0.3 / 9), before);
  assert.deepEqual(craneWheels(0.1), craneWheels(0.3));
});

test('truck straps fit the height of both log and board loads', () => {
  for (const cargo of ['logs', 'boards']) {
    const loads = [];
    const straps = [];
    let path = [];
    const context = new Proxy({
      createLinearGradient: () => ({ addColorStop() {} }),
      fillRect(x, y, width, height) {
        if ((cargo === 'logs' && width === 225 && height === 24)
          || (cargo === 'boards' && width === 250 && height === 8)) loads.push(y);
      },
      beginPath() { path = []; },
      moveTo(x, y) { path.push([x, y]); },
      lineTo(x, y) { path.push([x, y]); },
      stroke() {
        if (this.strokeStyle === '#dbaa4a') straps.push(path);
      },
    }, { get: (target, key) => key in target ? target[key] : () => {} });
    drawTruck(context, { truckX: 0, loaded: true, straps: 1, wheelRotation: 0 }, cargo);
    assert.equal(straps.length, 2);
    for (const strap of straps) {
      assert.equal(strap[0][1], 510);
      assert.equal(strap[1][1], Math.min(...loads));
    }
  }
});

test('cargo handoff and camera motion stay continuous and keep the loaded truck in view', () => {
  for (const boundary of [0.08, 0.25, 0.43, 0.55, 0.61, 0.68, 1]) {
    const a = state(boundary - 0.000001);
    const b = state(boundary + 0.000001);
    for (const key of ['cargoX', 'cargoY', 'gripX', 'gripY', 'truckX', 'cameraX']) {
      assert(Math.abs(a[key] - b[key]) < 0.02, `${key} jumps at ${boundary}`);
    }
  }
  for (const t of [0.56, 0.68, 0.75, 0.9, 1]) {
    const s = state(t);
    assert.equal(s.cargoX - s.truckX, 150);
    assert.equal(s.cargoY, 494);
    const screenX = s.truckX - s.cameraX;
    assert(screenX > 0 && screenX + 450 < 1200);
  }
  assert.equal(state(1).phase, 'arrived');
  assert(state(1).cameraX > state(0.75).cameraX);
});

test('the last yard stack is the lifted cargo, leaving its plot empty until backscroll', () => {
  for (const progress of [0, 0.25, 0.4, 0.55, 0.68, 0.85, 0]) {
    const logs = [];
    const context = new Proxy({
      globalAlpha: 1,
      createLinearGradient: () => ({ addColorStop() {} }),
      ellipse(x, y, rx, ry) {
        if (Math.abs(rx - 7.2) < 1e-8 && ry === 12) logs.push({ x, y });
      },
    }, {
      get: (target, key) => key in target ? target[key] : () => {},
    });
    drawLogistics(context, 1200, 760, state(progress));
    assert.equal(logs.length, 9, `Cargo was duplicated at ${progress}`);
    const pickupPlot = logs.filter(log => log.x >= 370 && log.x <= 398 && log.y >= 464 && log.y <= 520);
    assert.equal(pickupPlot.length, progress === 0 ? 3 : 0, `Unexpected stock in the pickup plot at ${progress}`);
  }
});

test('collection draws exactly nine logs before and after the handoff', () => {
  for (const progress of [0, 0.2, 0.5, 0.8, 0.999999, 1]) {
    let logs = 0;
    const context = new Proxy({
      globalAlpha: 1,
      createLinearGradient: () => ({ addColorStop() {} }),
      ellipse(x, y, rx, ry) {
        if (Math.abs(rx - 7.2) < 1e-8 && ry === 12) logs++;
      },
    }, {
      get: (target, key) => key in target ? target[key] : () => {},
    });
    drawLogistics(context, 1200, 760, state(0), { collectionProgress: progress });
    assert.equal(logs, 9, `Lost or duplicated logs at ${progress}`);
  }
});

test('collection and loading share a continuous camera approach before truck travel', () => {
  for (const [width, height] of [[320, 568], [1280, 900]]) {
    let previous = getYardCamera(width, height, 0);
    assert.equal(previous.cameraX, -650);
    for (let entry = 0.01; entry <= 1; entry += 0.01) {
      const current = getYardCamera(width, height, entry);
      assert(current.cameraX >= previous.cameraX);
      assert(current.scale <= previous.scale);
      assert(current.cameraX - previous.cameraX < 10);
      assert(Math.abs(current.y - previous.y) < height * 0.002);
      previous = current;
    }
    const departure = getYardCamera(width, height, 1);
    assert.equal(departure.cameraX, 0);
    const moving = getYardCamera(width, height, 1, state(0.8).cameraX);
    assert.equal(moving.cameraX, state(0.8).cameraX);
    assert.equal(moving.scale, departure.scale);
  }
});

test('roadside trees keep their identity and move continuously across camera wrap points', () => {
  for (const cameraX of [-650, -525, 0, 525, 725, 1050, 1700]) {
    const before = getRoadsideTrees(cameraX - 0.001);
    const after = getRoadsideTrees(cameraX + 0.001);
    for (const tree of before.filter(tree => tree.x > 0 && tree.x < 1200)) {
      const next = after.find(next => next.layer === tree.layer && next.index === tree.index);
      assert(next, `Visible ${tree.layer} tree ${tree.index} disappeared`);
      assert(Math.abs(tree.x - next.x - tree.parallax * 0.002) < 1e-8);
      assert.equal(next.y, tree.y);
      assert.equal(next.height, tree.height);
    }
    getRoadsideTrees(1700 - cameraX);
    assert.deepEqual(getRoadsideTrees(cameraX - 0.001), before);
  }
});

test('yard and delivery scenery cover wide and narrow viewports with a centered, visible road', () => {
  for (const [width, height] of [[3200, 900], [1920, 1080], [390, 844], [844, 390]]) {
    for (const [draw, roadColor, stripeColor, entry, zoom] of [
      [drawLogistics, '#626b65', '#e2d5ae', 0, 1],
      [drawLogistics, '#626b65', '#e2d5ae', 1, 1],
      [drawDelivery, '#6e766d', '#e7dab3', 1, 2.5],
      [drawDelivery, '#6e766d', '#e7dab3', 0, 1],
    ]) {
      const rects = [];
      const g = new Proxy({
        globalAlpha: 1,
        createLinearGradient: () => ({ addColorStop() {} }),
        fillRect(x, y, w, h) { rects.push({ color: this.fillStyle, x, y, w, h }); },
      }, { get: (target, key) => key in target ? target[key] : () => {} });
      if (draw === drawLogistics) draw(g, width, height, state(0), { entry, collectionProgress: 0.3 });
      else draw(g, width, height, getDeliveryState(0.5), [{}], entry);
      const camera = getYardCamera(width, height, draw === drawLogistics ? entry : 1);
      const bounds = getSceneBounds(width, height, camera, zoom);
      const road = rects.find(rect => rect.color === roadColor);
      assert(road && road.x <= bounds.left + 1e-8 && road.x + road.w >= bounds.right - 1e-8, `Road does not span ${width}x${height}`);
      const stripe = rects.find(rect => rect.color === stripeColor && rect.y === 585.5);
      assert(stripe && stripe.y + stripe.h / 2 === road.y + road.h / 2, 'Road marking is not centered');
      if (zoom === 1) assert(camera.y + (road.y + road.h) * camera.scale <= height + 1e-8, 'Road is cut off vertically');
      const trees = getRoadsideTrees(-840, bounds.left, bounds.right);
      for (const layer of ['near', 'far']) {
        const layerTrees = trees.filter(tree => tree.layer === layer);
        assert(layerTrees.some(tree => tree.x <= bounds.left) && layerTrees.some(tree => tree.x >= bounds.right));
      }
    }
  }
});
