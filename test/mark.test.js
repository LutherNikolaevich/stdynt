import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const app = readFileSync(new URL('../src/App.jsx', import.meta.url), 'utf8');

test('Mark component is defined where it is rendered', () => {
  assert.match(app, /<Mark\b/);
  assert.match(app, /const Mark\s*=/);
});
