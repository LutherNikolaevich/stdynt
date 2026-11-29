import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const css = ['../src/index.css', '../src/deferred.css']
  .map((path) => readFileSync(new URL(path, import.meta.url), 'utf8'))
  .join('\n');

test('bottom nav is not its own view-transition group', () => {
  assert.doesNotMatch(css, /view-transition-name:\s*bottom-nav/);
});
