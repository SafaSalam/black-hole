import test from 'node:test';
import assert from 'node:assert/strict';
import { CAPTURE, traceRay } from '../src/light.js';
import { VIEW, screenToPhoto } from '../src/renderer.js';

// A ray from far away that would miss the centre by `miss` if it went straight.
const passing = (miss, options) => traceRay([-2000, miss], [1, 0], { limit: 2000, ...options });

test('without gravity, light goes straight', () => {
  const ray = passing(3, { gravity: 0 });
  assert.equal(ray.fellIn, false);
  assert.ok(Math.abs(ray.turned) < 1e-9);
  assert.ok(Math.abs(ray.path.at(-1)[1] - 3) < 1e-6);
});

test('far from the hole, light bends by the amount Einstein predicted', () => {
  for (const miss of [50, 100, 200]) {
    const expected = 2 / miss + (15 * Math.PI) / (16 * miss * miss);
    const { turned } = passing(miss);
    assert.ok(turned < 0, 'it should bend towards the hole');
    assert.ok(Math.abs(-turned / expected - 1) < 0.01, `${miss}: ${-turned} vs ${expected}`);
  }
});

test('rays fall in exactly when they aim closer than the capture distance', () => {
  assert.equal(passing(CAPTURE * 0.995).fellIn, true);
  assert.equal(passing(CAPTURE * 1.005).fellIn, false);
});

test('a ray that only just escapes turns by more than half a circle', () => {
  assert.ok(Math.abs(passing(CAPTURE * 1.005).turned) > Math.PI);
});

test('the middle of the screen is the middle of the photo plane, and up is up', () => {
  assert.deepEqual(screenToPhoto(200, 400, 400, 800).map((v) => Math.round(v * 1e9) + 0), [0, 0]);
  const flat = { ...VIEW, tilt: 0 };
  assert.ok(screenToPhoto(200, 0, 400, 800, flat)[1] > 0);
  assert.ok(screenToPhoto(400, 400, 400, 800, flat)[0] > 0);
});
