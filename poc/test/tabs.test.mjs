import assert from 'node:assert/strict';
import test from 'node:test';
import { css, shouldItalicize, tabClassName } from '../tabs.js';

test('S01: initialization, selection, startup, failure and ID reuse', () => {
  // [display, kernel status, hasNoKernel, ready resolved, expected italic]
  for (const [display, status, none, ready, expected] of [
    ['initializing', undefined, true, false, false],
    ['initializing', undefined, true, true, true],
    ['unknown', undefined, true, false, true],
    ['initializing', undefined, false, true, false],
    ['connecting', 'unknown', false, true, false],
    ['unknown', undefined, true, true, true],
    ['unknown', 'unknown', false, true, false],
    ['idle', 'idle', false, true, false],
    ['busy', 'busy', false, true, false],
    ['unknown', undefined, false, false, false]
  ]) {
    assert.equal(shouldItalicize(display, status, none, ready), expected,
      JSON.stringify({ display, status, none, ready }));
  }
});

test('S01: disconnect, restart failure, death and session removal', () => {
  for (const display of ['starting', 'restarting', 'terminating']) {
    assert.equal(shouldItalicize(display, 'dead', false, true), false);
    assert.equal(shouldItalicize(display, undefined, true, true), false);
  }
  assert.equal(shouldItalicize('autorestarting', 'restarting', false, true), false);
  assert.equal(shouldItalicize('disconnected', 'unknown', false, true), false);
  assert.equal(shouldItalicize('dead', 'dead', false, true), true);
  assert.equal(shouldItalicize('disconnected', 'dead', false, true), true);
  assert.equal(shouldItalicize('initializing', undefined, true, true), true);
  assert.equal(shouldItalicize('unknown', undefined, true, true), true);
});

test('S02: own token only, idempotent even with other extensions', () => {
  const marker = 'jl-kernel-tab-status-no-kernel';
  const original = 'jp-mod-current  jp-mod-dirty ' + marker + '-other';
  assert.equal(tabClassName(original, false), original);
  const marked = tabClassName(original, true);
  assert.equal(marked, original + ' ' + marker);
  assert.equal(tabClassName(marked, true), marked);
  const external = marked + ' extra';
  assert.equal(tabClassName(external, true), external);
  assert.equal(tabClassName(external, false),
    'jp-mod-current jp-mod-dirty ' + marker + '-other extra');
  assert.equal(tabClassName(marker + ' extra ' + marker, true), marker + ' extra');
  assert.equal(tabClassName(marker + ' extra ' + marker, false), 'extra');
  assert.equal(tabClassName('', true), marker);
  assert.equal(tabClassName(marker, false), '');
  assert.equal(css.trim().replace(/\s+/g, ' '),
    '#jp-main-dock-panel .lm-TabBar-tab.' + marker + ' .lm-TabBar-tabLabel { font-style: italic; }');
});
