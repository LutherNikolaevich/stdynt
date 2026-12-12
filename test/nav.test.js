import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { orderMoneyViews } from '../src/logic.js';

const css = ['../src/index.css', '../src/deferred.css']
  .map((path) => readFileSync(new URL(path, import.meta.url), 'utf8'))
  .join('\n');

const rule = (selector) => {
  const at = css.indexOf(selector);
  return at < 0 ? '' : css.slice(at, css.indexOf('}', at));
};

test('bottom nav is its own view-transition group', () => {
  assert.match(css, /\.bottom-nav\s*\{[^}]*view-transition-name:\s*nav\b/);
});

test('bottom nav does not cross-fade between snapshots', () => {
  assert.match(rule('::view-transition-old(nav)'), /animation:\s*none/);
  assert.match(rule('::view-transition-old(nav)'), /display:\s*none/);
  assert.match(rule('::view-transition-new(nav)'), /animation:\s*none/);
});

test('the active pill stays inside the nav snapshot', () => {
  assert.doesNotMatch(css, /\.nav-ink\s*\{[^}]*view-transition-name/);
});

test('orderMoneyViews puts today first on desktop', () => {
  const views = ['categories', 'subs', 'today', 'loans', 'accounts'].map((id) => ({ id }));
  assert.deepEqual(
    orderMoneyViews(views, true).map((v) => v.id),
    ['today', 'categories', 'subs', 'loans', 'accounts']
  );
});

test('orderMoneyViews puts today in the middle on mobile', () => {
  const views = ['categories', 'subs', 'today', 'loans', 'accounts'].map((id) => ({ id }));
  assert.deepEqual(
    orderMoneyViews(views, false).map((v) => v.id),
    ['categories', 'subs', 'today', 'loans', 'accounts']
  );
});
