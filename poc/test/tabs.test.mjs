import assert from 'node:assert/strict';
import test from 'node:test';
import { css, tabClassName, tabMarker } from '../tabs.js';

const noKernel = 'jl-kernel-tab-status-no-kernel';
const busy = 'jl-kernel-tab-status-busy';

test('S01: initialization, selection, startup, failure and ID reuse', () => {
  // [display, kernel status, hasNoKernel, startup finished, expected marker]
  for (const [display, status, none, ready, expected] of [
    ['initializing', undefined, true, false, ''],
    ['initializing', undefined, true, true, noKernel],
    ['unknown', undefined, true, false, noKernel],
    ['initializing', undefined, false, true, ''],
    ['connecting', 'unknown', false, true, ''],
    ['unknown', undefined, true, true, noKernel],
    ['unknown', 'unknown', false, true, ''],
    ['idle', 'idle', false, true, ''],
    ['busy', 'busy', false, true, busy],
    ['unknown', undefined, false, false, '']
  ]) {
    assert.equal(tabMarker(display, status, none, ready), expected,
      JSON.stringify({ display, status, none, ready }));
  }
});

test('S01: disconnect, restart failure, death and session removal', () => {
  for (const display of ['starting', 'restarting', 'terminating']) {
    assert.equal(tabMarker(display, 'dead', false, true), '');
    assert.equal(tabMarker(display, undefined, true, true), '');
  }
  assert.equal(tabMarker('autorestarting', 'restarting', false, true), '');
  assert.equal(tabMarker('disconnected', 'unknown', false, true), '');
  assert.equal(tabMarker('dead', 'dead', false, true), noKernel);
  assert.equal(tabMarker('disconnected', 'dead', false, true), noKernel);
  assert.equal(tabMarker('initializing', undefined, true, true), noKernel);
  assert.equal(tabMarker('unknown', undefined, true, true), noKernel);
});

test('S01: busy follows the displayed status even before ready', () => {
  assert.equal(tabMarker('busy', 'busy', false, false), busy);
  for (const display of ['connecting', 'disconnected', 'starting', 'restarting',
                         'autorestarting', 'terminating', 'unknown', 'idle']) {
    assert.equal(tabMarker(display, 'busy', false, true), '', display);
  }
  assert.equal(tabMarker('busy', 'dead', false, true), noKernel);
});

test('S02: preserve unrelated classes and keep at most one marker', () => {
  for (const marker of [noKernel, busy]) {
    const original = 'jp-mod-current  jp-mod-dirty ' + marker + '-other';
    assert.equal(tabClassName(original, ''), original);
    const marked = tabClassName(original, marker);
    assert.equal(marked, original + ' ' + marker);
    assert.equal(tabClassName(marked, marker), marked);
    const external = marked + ' extra';
    assert.equal(tabClassName(external, marker), external);
    assert.equal(tabClassName(external, ''),
      'jp-mod-current jp-mod-dirty ' + marker + '-other extra');
    assert.equal(tabClassName(marker + ' extra ' + marker, marker), marker + ' extra');
    assert.equal(tabClassName(marker + ' extra ' + marker, ''), 'extra');
    assert.equal(tabClassName('', marker), marker);
    assert.equal(tabClassName(marker, ''), '');
    assert.equal(tabClassName(busy + ' extra ' + noKernel, marker), marker + ' extra');
  }
  assert.equal(tabClassName(noKernel, busy), busy);
  assert.equal(tabClassName(busy, noKernel), noKernel);
  assert.equal(tabClassName(busy + ' extra ' + noKernel, ''), 'extra');
});

test('S02: only the notebook label font style and weight change', () => {
  assert.equal(css.trim().replace(/\s+/g, ' '),
    '#jp-main-dock-panel .lm-TabBar-tab.' + noKernel + ' .lm-TabBar-tabLabel { font-style: italic; } ' +
    '#jp-main-dock-panel .lm-TabBar-tab.' + busy + ' .lm-TabBar-tabLabel { font-weight: bold; }');
});
