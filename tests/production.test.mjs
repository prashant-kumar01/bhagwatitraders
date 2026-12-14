import assert from 'node:assert/strict';
import test from 'node:test';
import { getLogConversionState, getFactoryStage, getFactoryCameraSettings } from '../public/production.js';

test('a round log progressively becomes boards at the fixed saw bank', () => {
  const before = getLogConversionState(0);
  assert.equal(before.boardLength, 0);
  assert.equal(before.logLength, before.length);
  const after = getLogConversionState(7);
  assert.equal(after.logLength, 0);
  assert.equal(after.boardLength, after.length);
  for (let time = 0; time < 9; time += 0.025) {
    const state = getLogConversionState(time);
    assert(Math.abs(state.logLength + state.boardLength - state.length) < 1e-10);
    if (state.logLength > 0 && state.boardLength > 0) {
      assert(Math.abs(state.logX + state.logLength / 2 - state.sawX) < 1e-10);
      assert(Math.abs(state.boardX - state.boardLength / 2 - state.sawX) < 1e-10);
    }
  }
});

test('conversion is deterministic when the machinery time is held or revisited', () => {
  const first = getLogConversionState(3.7, 1);
  getLogConversionState(8, 1);
  assert.deepEqual(getLogConversionState(3.7, 1), first);
  assert.notDeepEqual(getLogConversionState(3.8, 1), first);
});

test('guided close-ups run through all five stages before the full-floor view, in either direction', () => {
  const stops = [0, 0.18, 0.36, 0.54, 0.72, 0.88, 1];
  const expected = ['conversion', 'feed', 'cutting', 'press', 'products', 'overview', 'overview'];
  assert.deepEqual(stops.map(getFactoryStage), expected);
  assert.deepEqual(stops.toReversed().map(getFactoryStage), expected.toReversed());
  for (let i = 1; i < stops.length - 1; i++) {
    assert.equal(getFactoryStage(stops[i] - 0.000001), expected[i - 1]);
  }
});

test('portrait factory overview fits the floor without pushing it into the fog', () => {
  const view = { distance: 30, halfWidth: 18 };
  for (const aspect of [320 / 568, 390 / 844, 430 / 932]) {
    const { fov, distance } = getFactoryCameraSettings(view, aspect, true);
    assert(distance * Math.tan(fov * Math.PI / 360) * aspect >= view.halfWidth - 1e-10);
    assert(distance < 100);
    assert(fov > getFactoryCameraSettings(view, aspect, false).fov);
  }
  assert.equal(getFactoryCameraSettings(view, 16 / 9, true).fov, 44);
});
