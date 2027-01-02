import assert from 'node:assert/strict';
import test from 'node:test';
import { readFileSync } from 'node:fs';
import {
  appearanceWithDefaults, decoration, defaults, states, tabClassName, tabMarker, tabStyles
} from '../tabs.js';

const idle = 'jl-kernel-tab-status-idle';
const noKernel = 'jl-kernel-tab-status-no-kernel';
const busy = 'jl-kernel-tab-status-busy';
const starting = 'jl-kernel-tab-status-starting';
const restarting = 'jl-kernel-tab-status-restarting';
const input = 'jl-kernel-tab-status-input';
const disconnected = 'jl-kernel-tab-status-disconnected';

test('S01: initialization, selection, startup, failure and ID reuse', () => {
  // [display, kernel status, hasNoKernel, startup finished, expected marker]
  for (const [display, status, none, ready, expected] of [
    ['initializing', undefined, true, false, ''],
    ['initializing', undefined, true, true, noKernel],
    ['unknown', undefined, true, false, noKernel],
    ['initializing', undefined, false, false, starting],
    ['initializing', undefined, false, true, starting],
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
  for (const [display, expected] of [
    ['starting', starting], ['restarting', restarting], ['terminating', '']
  ]) {
    assert.equal(tabMarker(display, 'dead', false, true), expected);
    assert.equal(tabMarker(display, undefined, true, true), expected);
  }
  assert.equal(tabMarker('autorestarting', 'restarting', false, true), restarting);
  assert.equal(tabMarker('disconnected', 'unknown', false, true), disconnected);
  assert.equal(tabMarker('dead', 'dead', false, true), noKernel);
  assert.equal(tabMarker('disconnected', 'dead', false, true), noKernel);
  assert.equal(tabMarker('initializing', undefined, true, true), noKernel);
  assert.equal(tabMarker('unknown', undefined, true, true), noKernel);
});

test('S01: input is shown only while the live kernel is busy', () => {
  assert.equal(tabMarker('busy', 'busy', false, false), busy);
  assert.equal(tabMarker('busy', 'busy', false, true, true), input);
  assert.equal(tabMarker('busy', 'busy', false, true, false), busy);
  for (const display of ['connecting', 'terminating', 'unknown', 'idle']) {
    assert.equal(tabMarker(display, 'busy', false, true, true), '', display);
  }
  assert.equal(tabMarker('disconnected', 'busy', false, true, true), disconnected);
  assert.equal(tabMarker('restarting', 'busy', false, true, true), restarting);
  assert.equal(tabMarker('starting', 'busy', false, true, true), starting);
  assert.equal(tabMarker('busy', 'dead', false, true), noKernel);
});

test('S02: preserve unrelated classes and keep at most one marker', () => {
  for (const marker of [noKernel, busy, starting, restarting, input, disconnected, idle]) {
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

test('S02: only marked labels receive styles and emoji prefixes', () => {
  const label = marker => '#jp-main-dock-panel .lm-TabBar-tab.' + marker + ' .lm-TabBar-tabLabel';
  const rules = tabStyles(defaults).css.trim().replace(/\s+/g, ' ');
  assert.ok(rules.includes(label(noKernel) + ' { font-style: italic; }'));
  for (const marker of [busy, input]) {
    assert.ok(rules.includes(label(marker) + ' { font-weight: bold; }'));
  }
  for (const [marker, emoji] of [
    [starting, '🚀'], [restarting, '🔄'], [input, '⌨️'], [disconnected, '🔌']
  ]) {
    assert.ok(rules.includes(label(marker) + '::before { content: "' + emoji + '";'));
  }
  assert.equal(rules.match(/{/g).length, 7);
});

test('settings schema and Playground share the same initial appearance', () => {
  const schema = JSON.parse(readFileSync(new URL('../../schema/plugin.json', import.meta.url)));
  const properties = schema.properties.appearance.properties;
  assert.deepEqual(Object.fromEntries(Object.entries(properties)
    .map(([key, value]) => [key, value.default])), defaults);
  assert.deepEqual(appearanceWithDefaults(), defaults);
});

test('settings combine decorations for preview and tab without changing other rows', () => {
  const appearance = appearanceWithDefaults({
    noKernel: { icon: true, bold: true, underline: true, strikethrough: true },
    busy: { icon: true },
    idle: { enabled: true, icon: true }
  });
  const styles = tabStyles(appearance);
  const preview = decoration(appearance, states.find(state => state.key === 'noKernel'));
  assert.deepEqual(preview, {
    prefix: '🚫',
    style: { fontStyle: 'italic', fontWeight: 'bold', textDecorationLine: 'underline line-through' }
  });
  assert.match(styles.css, /font-style: italic; font-weight: bold; text-decoration-line: underline line-through;/);
  for (const icon of ['🚫', '⏳', '💤']) assert.ok(styles.css.includes('content: "' + icon + '"'));
  assert.equal(tabMarker('idle', 'idle', false, true, false, styles), idle);
  assert.equal(tabMarker('unknown', 'idle', false, true, false, styles), '');
  assert.deepEqual(appearance.starting, defaults.starting);
  assert.equal(defaults.noKernel.icon, undefined);
});

test('disabled and undecorated states leave no marker or fallback styling', () => {
  const appearance = appearanceWithDefaults({
    input: { enabled: false }, starting: { icon: false }, idle: { enabled: true }
  });
  const styles = tabStyles(appearance);
  assert.equal(tabMarker('busy', 'busy', false, true, true, styles), '');
  assert.equal(tabMarker('busy', 'busy', false, true, false, styles), busy);
  assert.equal(tabMarker('starting', undefined, true, false, false, styles), '');
  assert.equal(tabMarker('idle', 'idle', false, true, false, styles), '');
  assert.ok(!styles.css.includes(input));
  appearance.enabled = false;
  assert.equal(tabStyles(appearance).css, '');
  for (const state of states) {
    assert.deepEqual(decoration(appearance, state), { prefix: '', style: {} });
  }
});

const on = { enabled: true };
const extended = tabStyles(appearanceWithDefaults({ connecting: on, terminating: on, unknown: on }));
const optional = key => 'jl-kernel-tab-status-' + key;

test('U01/U02: connection, shutdown and unknown states are available but off by default', () => {
  for (const [key, emoji] of [['connecting', '📡'], ['terminating', '⏹️'], ['unknown', '❓']]) {
    const args = [key, 'unknown', false, true, false];
    assert.equal(tabMarker(...args), '', key);
    assert.equal(tabMarker(...args, extended), optional(key));
    assert.ok(extended.css.includes('.' + optional(key) + ' .lm-TabBar-tabLabel::before { content: "' + emoji + '"'));
    assert.ok(!tabStyles(defaults).css.includes(key));
  }
  assert.equal(tabMarker('terminating', undefined, true, true, false, extended), optional('terminating'));
});

test('U03/U04/U05: Dead, No Kernel and undecided startup take priority over the optional states', () => {
  for (const display of ['connecting', 'disconnected', 'unknown', 'dead']) {
    assert.equal(tabMarker(display, 'dead', false, true, false, extended), noKernel, display);
  }
  assert.equal(tabMarker('unknown', undefined, true, true, false, extended), noKernel);
  assert.equal(tabMarker('unknown', 'unknown', false, true, false, extended), optional('unknown'));
  assert.equal(tabMarker('initializing', undefined, true, false, false, extended), '');
  assert.equal(tabMarker('disconnected', 'unknown', false, true, false, extended), disconnected);
  // A disabled row stays plain instead of borrowing another row's style.
  const styles = tabStyles(appearanceWithDefaults({ noKernel: { enabled: false }, unknown: on }));
  assert.equal(tabMarker('unknown', undefined, true, true, false, styles), '');
});

test('U06: settings saved before the optional states keep their effective values', () => {
  const added = ['connecting', 'terminating', 'unknown'];
  const previous = Object.fromEntries(Object.entries(defaults).filter(([key]) => !added.includes(key)));
  assert.deepEqual(appearanceWithDefaults({}), defaults);
  assert.deepEqual(appearanceWithDefaults(previous), defaults);
  const busyRow = { enabled: true, bold: false, underline: true };
  const custom = appearanceWithDefaults({ ...previous, enabled: false, busy: busyRow });
  assert.deepEqual(custom, { ...defaults, enabled: false, busy: busyRow });
});
