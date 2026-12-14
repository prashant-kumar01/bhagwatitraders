import assert from 'node:assert/strict';
import test from 'node:test';
import { getDeliveryState } from '../public/dispatch.js';

test('finished boards are lifted, loaded, secured, driven, unloaded and stored', () => {
  const initial = getDeliveryState(0);
  const raised = getDeliveryState(0.07);
  assert.equal(initial.loaded, false);
  assert.equal(initial.cargoX, raised.cargoX);
  assert(raised.cargoY < initial.cargoY);
  const loaded = getDeliveryState(0.24);
  assert.equal(loaded.loaded, true);
  assert.equal(loaded.cargoX, loaded.truckX + 150);
  assert.equal(loaded.cargoY, 494);
  const secured = getDeliveryState(0.32);
  assert.equal(secured.straps, 1);
  assert.equal(secured.truckX, initial.truckX);
  const moving = getDeliveryState(0.5);
  assert(moving.truckX > secured.truckX);
  assert.equal(moving.cargoX, moving.truckX + 150);
  assert.equal(moving.loaded, true);
  const unloaded = getDeliveryState(0.78);
  assert.equal(unloaded.loaded, false);
  assert.equal(unloaded.cargoX, unloaded.truckX + 150);
  assert.equal(unloaded.cargoY, 494);
  assert.equal(getDeliveryState(0.81).cargoY, 430);
  const stored = getDeliveryState(1);
  assert.equal(stored.phase, 'stored');
  assert.equal(stored.loaded, false);
  assert.equal(stored.cargoX, 2300);
  assert.equal(stored.cargoY, 478);
  assert.equal(stored.straps, 0);
});

test('cargo handoffs, truck motion and both forklift movements remain continuous and reversible', () => {
  for (const boundary of [0.07, 0.2, 0.24, 0.32, 0.72, 0.78, 0.81, 0.88, 0.92, 0.99]) {
    const before = getDeliveryState(boundary - 1e-8);
    const after = getDeliveryState(boundary + 1e-8);
    for (const key of ['truckX', 'cameraX', 'wheelRotation', 'cargoX', 'cargoY',
      'loadingForkliftX', 'loadingForkY', 'receivingForkliftX', 'receivingForkY']) {
      assert(Math.abs(before[key] - after[key]) < 0.001, `${key} jumps at ${boundary}`);
    }
  }
  for (let progress = 0; progress <= 1; progress += 0.01) {
    const state = getDeliveryState(progress);
    assert(state.truckX - state.cameraX >= 530 && state.truckX - state.cameraX <= 630);
    getDeliveryState(1 - progress);
    assert.deepEqual(getDeliveryState(progress), state);
  }
});
