import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const css = readFileSync(new URL('../src/index.css', import.meta.url), 'utf8');

const rule = (selector) => {
  const at = css.indexOf(selector);
  return at < 0 ? '' : css.slice(at, css.indexOf('}', at));
};

test('row gesture does not clip focus rings at rest', () => {
  assert.doesNotMatch(rule('.row-gesture'), /overflow:\s*hidden/);
});

test('row gesture clips only while dragging', () => {
  assert.match(rule('.row-gesture.is-dragging'), /overflow:\s*hidden/);
});

test('row strike paints above row buttons', () => {
  assert.match(rule('.row-strike::after'), /\bz-index:\s*\d+/);
});
