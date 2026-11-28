import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const css = readFileSync(new URL('../src/index.css', import.meta.url), 'utf8');

const rootBlocks = [...css.matchAll(/:root\s*\{([\s\S]*?)\n\}/g)].map((m) => m[1]);
const screenBlock = rootBlocks[0];
const printBlock = rootBlocks[rootBlocks.length - 1];

const readTokens = (block) =>
  Object.fromEntries([...block.matchAll(/--([\w-]+):\s*([^;]+);/g)].map((m) => [m[1], m[2].trim()]));

const resolve = (tokens, name) => {
  let value = tokens[name];
  for (let i = 0; value?.startsWith('var(--') && i < 10; i += 1) {
    value = tokens[value.slice(6, -1)];
  }
  return value;
};

const channel = (c) => {
  const s = c / 255;
  return s <= 0.04045 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
};

const luminance = (hex) => {
  let h = hex.replace('#', '');
  if (h.length === 3) h = h.split('').map((c) => c + c).join('');
  const [r, g, b] = [0, 2, 4].map((i) => channel(parseInt(h.slice(i, i + 2), 16)));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};

const ratio = (a, b) => {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
};

const TEXT_TOKENS = ['fg', 'fg-muted', 'fg-subtle', 'accent-positive', 'accent-negative', 'accent-warning', 'placeholder'];
const SURFACES = ['ground', 'surface-1', 'surface-2', 'surface-3'];

for (const [theme, block, surfaces] of [
  ['screen', screenBlock, SURFACES],
  ['print', printBlock, ['surface-1', 'surface-3']]
]) {
  const tokens = readTokens(block);
  for (const text of TEXT_TOKENS) {
    test(`${theme}: --${text} reaches 4.5:1 on every surface`, () => {
      const fg = resolve(tokens, text);
      assert.match(fg, /^#([0-9a-f]{3}|[0-9a-f]{6})$/i, `--${text} must resolve to a hex colour, got ${fg}`);
      for (const surface of surfaces) {
        const bg = resolve(tokens, surface);
        assert.ok(ratio(fg, bg) >= 4.5, `--${text} ${fg} on --${surface} ${bg} is ${ratio(fg, bg).toFixed(2)}:1`);
      }
    });
  }
}

test('theme roles are aliases of the named tokens', () => {
  const tokens = readTokens(screenBlock);
  assert.equal(tokens['text-1'], 'var(--fg)');
  assert.equal(tokens['text-2'], 'var(--fg-muted)');
  assert.equal(tokens['text-3'], 'var(--fg-subtle)');
  assert.equal(tokens.sun, 'var(--accent-positive)');
  assert.equal(tokens.red, 'var(--accent-negative)');
});

test('solid colours live only in the two token blocks', () => {
  let rest = css;
  for (const block of rootBlocks) rest = rest.replace(block, '');
  const literals = [...rest.matchAll(/#[0-9a-f]{3,8}\b/gi)].map((m) => m[0]);
  assert.deepEqual(literals, [], `hardcoded colours outside the token blocks: ${literals.join(', ')}`);
});

test('meta text is at least 13px', () => {
  const tokens = readTokens(screenBlock);
  for (const name of ['text-label', 'text-caption', 'text-ui']) {
    assert.ok(parseFloat(tokens[name]) >= 0.8125, `--${name} is ${tokens[name]}`);
  }
});
