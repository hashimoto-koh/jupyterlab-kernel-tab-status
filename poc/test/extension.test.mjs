import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';
import test from 'node:test';
import { defaults } from '../tabs.js';
import { checkSlots, notebook, Signal, tracker, view } from './fixtures.mjs';

// Keep the Node tests independent of a browser, React and JupyterLab installation.
// Render just enough of the field to exercise its real checkbox callbacks.
const stubs = new Map([
  ['@jupyterlab/notebook', 'export const INotebookTracker = Symbol()'],
  ['@jupyterlab/settingregistry', 'export const ISettingRegistry = Symbol()'],
  ['@jupyterlab/ui-components', 'export const IFormRendererRegistry = Symbol()'],
  ['react', `
    export const useState = value => [value];
    export const createElement = (type, props, ...children) => ({ type, props, children });
  `]
]);
const hooks = registerHooks({
  resolve(specifier, context, next) {
    if (!stubs.has(specifier)) return next(specifier, context);
    return { shortCircuit: true, url: 'data:text/javascript,' + encodeURIComponent(stubs.get(specifier)) };
  }
});
const { default: extension } = await import('../extension.js');
hooks.deregister();

const app = { version: '4.7.0' };
function formRegistry() {
  const fields = new Map();
  return {
    getRenderer: id => fields.get(id),
    addRenderer(id, renderer) {
      assert.equal(fields.has(id), false);
      fields.set(id, renderer);
    }
  };
}

function settings(enabled) {
  const changed = new Signal();
  return {
    composite: { appearance: { enabled } },
    changed,
    disposed: 0,
    dispose() {
      assert.equal(changed.size, 0);
      this.disposed++;
    }
  };
}

test('settings load failure uses defaults, then reactivation loads saved settings', async t => {
  const panel = view(notebook());
  panel.sessionContext.kernelDisplayStatus = 'unknown';
  const notebooks = tracker(panel);
  const forms = formRegistry();
  const warning = t.mock.method(console, 'warn', () => {});
  const failure = new Error('unavailable');
  const saved = settings(false);
  const registry = { load: async () => { throw failure; } };
  try {
    await extension.activate(app, notebooks, registry, forms);
    assert.equal(warning.mock.callCount(), 1);
    assert.equal(warning.mock.calls[0].arguments[1], failure);
    assert.equal(panel.title.className, 'jp-mod-dirty jl-kernel-tab-status-no-kernel');
    extension.deactivate();
    checkSlots(panel, 0);
    assert.equal(panel.title.className, 'jp-mod-dirty');
    registry.load = async () => saved;
    await extension.activate(app, notebooks, registry, forms);
    checkSlots(panel, 0);
    assert.equal(saved.changed.size, 1);
    saved.composite.appearance.enabled = true;
    saved.changed.emit();
    checkSlots(panel, 1);
  } finally {
    extension.deactivate();
  }
  extension.deactivate();
  assert.equal(saved.disposed, 1);
  checkSlots(panel, 0);
});

test('release each settings handle on replacement, startup failure and stop', async () => {
  const forms = formRegistry();
  const handles = [settings(true), settings(true), settings(true)];
  let count = 0;
  const registry = { load: async () => handles[count++] };
  await extension.activate(app, tracker(), registry, forms);
  await extension.activate(app, tracker(), registry, forms);
  assert.equal(handles[0].disposed, 1);
  extension.deactivate();
  assert.equal(handles[1].disposed, 1);
  const broken = tracker();
  broken.forEach = () => { throw new Error('failed to watch'); };
  await assert.rejects(extension.activate(app, broken, registry, forms), /failed to watch/);
  assert.equal(handles[2].disposed, 1);
  assert.equal(broken.widgetAdded.size, 0);
});

test('settings field saves explicit overrides and removes unchecked optional styles', async () => {
  const forms = formRegistry();
  await extension.activate(app, tracker(), { load: async () => settings(true) }, forms);
  const { fieldRenderer } = forms.getRenderer(extension.id + '.appearance');
  extension.deactivate();
  let formData = defaults;
  function toggle(name, checked) {
    const field = fieldRenderer({ formData, onChange: data => { formData = data; } });
    function find(node) {
      if (node?.props?.['aria-label'] === name) return node.props;
      for (const child of node?.children ?? []) {
        const match = find(child);
        if (match) return match;
      }
    }
    const props = find(field);
    assert.ok(props && !props.disabled);
    props.onChange({ target: { checked } });
  }
  toggle('Busy Bold', false);
  toggle('Busy Underline', true);
  toggle('Busy enabled', false);
  assert.deepEqual(formData.busy, { enabled: false, bold: false, underline: true });
  toggle('Busy enabled', true);
  toggle('Busy Underline', false);
  toggle('Busy Bold', true);
  assert.deepEqual(formData, defaults);
  for (const state of ['Connecting', 'Terminating', 'Unknown']) {
    toggle(state + ' enabled', true);
    assert.deepEqual(formData[state.toLowerCase()], { enabled: true, icon: true });
    toggle(state + ' enabled', false);
  }
  assert.deepEqual(formData, defaults);
});
