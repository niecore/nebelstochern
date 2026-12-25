import test from 'node:test';
import assert from 'node:assert/strict';
import { umbruch } from '../src/umbruch.js';

test('Passt alles in eine Zeile, wird nicht umgebrochen', () => {
  assert.deepEqual(umbruch([100, 100, 100], 50, 400), []);
  assert.deepEqual(umbruch([], 50, 400), []);
});
test('Zeilen werden gleichmäßig gefüllt statt mit einem Resttakt', () => {
  assert.deepEqual(umbruch([100, 100, 100, 100], 50, 360), [1]);
});
test('Ein zu breiter Takt bekommt eine eigene Zeile', () => {
  assert.deepEqual(umbruch([100, 900, 100], 50, 360), [0, 1]);
});
