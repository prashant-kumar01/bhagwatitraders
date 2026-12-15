import assert from 'node:assert/strict';
import test from 'node:test';
import { Group } from 'three';
import { createGodown, getGodownState } from '../public/godown.js';

test('the godown enters, visits boards, doors and windows, then returns to the wide stock hall', () => {
  assert.equal(getGodownState(0).opacity, 0);
  assert.equal(getGodownState(0.22).opacity, 1);
  assert.deepEqual([0.22, 0.42, 0.62, 0.82, 1].map(t => getGodownState(t).zone),
    ['all', 'boards', 'doors', 'windows', 'all']);
  assert(getGodownState(0.22).position[2] < getGodownState(0).position[2]);
  assert.deepEqual(getGodownState(1).position, getGodownState(0.22).position);
  assert.deepEqual(getGodownState(1).target, getGodownState(0.22).target);
});

test('the camera follows continuous, reversible poses at every godown tour stop', () => {
  for (const boundary of [0.16, 0.22, 0.42, 0.62, 0.82, 1]) {
    const before = getGodownState(boundary - 1e-8);
    const after = getGodownState(boundary + 1e-8);
    for (const key of ['position', 'target']) {
      before[key].forEach((value, i) => assert(Math.abs(value - after[key][i]) < 0.0001));
    }
  }
  for (let t = 0; t <= 1; t += 0.025) {
    const pose = getGodownState(t);
    getGodownState(1 - t);
    assert.deepEqual(getGodownState(t), pose);
  }
});

test('godown rack signs display only their product category', () => {
  const labels = [];
  const previousDocument = globalThis.document;
  globalThis.document = {
    createElement() {
      return {
        getContext: () => new Proxy({
          fillText(text) { labels.push(text); },
        }, { get: (target, key) => key in target ? target[key] : () => {} }),
      };
    },
  };
  try {
    const godown = createGodown({
      boardModels: [new Group(), new Group(), new Group()],
      doorModel: new Group(),
      windowModel: new Group(),
    });
    assert.deepEqual(labels, ['BHAGWATI INDUSTRIES GODOWN', 'BOARDS', 'BOARDS', 'BOARDS', 'DOORS', 'DOORS', 'WINDOWS']);
    const mainSign = godown.scene.children.find(child => child.isSprite);
    assert.equal(mainSign.material.depthTest, false);
    assert.equal(mainSign.renderOrder, 1);
  } finally {
    if (previousDocument === undefined) delete globalThis.document;
    else globalThis.document = previousDocument;
  }
});
