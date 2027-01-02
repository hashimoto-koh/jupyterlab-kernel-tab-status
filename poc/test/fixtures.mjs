import assert from 'node:assert/strict';
import test from 'node:test';

export class Signal extends Set {
  connect(slot) {
    if (this.has(slot)) return false;
    this.add(slot);
    return true;
  }
  disconnect(slot) {
    return this.delete(slot);
  }
  emit(value) {
    for (const slot of this) slot(null, value);
  }
}

export function notebook() {
  const sc = {
    ...Promise.withResolvers(), kernelDisplayStatus: 'initializing', hasNoKernel: true,
    sessionChanged: new Signal(), kernelChanged: new Signal(), disposed: new Signal(),
    statusChanged: new Signal(), connectionStatusChanged: new Signal(),
    kernelPreferenceChanged: new Signal(), kernelPreference: {},
    initialize() { assert.fail('The plugin must not start initialization'); }
  };
  sc.ready = sc.promise;
  const context = { ...Promise.withResolvers(), isReady: false };
  context.ready = context.promise;
  return { sessionContext: sc, context };
}

export function view(notebook) {
  let classes = 'jp-mod-dirty';
  const title = {
    writes: 0,
    get className() { return classes; },
    set className(value) { this.writes++; classes = value; }
  };
  return {
    ...notebook, title, disposed: new Signal(),
    close() { this.isDisposed = true; this.disposed.emit(); }
  };
}

export function tracker(...panels) {
  return {
    widgetAdded: new Signal(),
    forEach(add) {
      assert.equal(this.widgetAdded.size, 1);
      panels.forEach(add);
    }
  };
}

export function checkSlots(panel, count) {
  for (const [name, signal] of Object.entries(panel.sessionContext)) {
    if (signal instanceof Signal) assert.equal(signal.size, count, name);
  }
  assert.equal(panel.disposed.size, count && !panel.isDisposed ? 1 : 0);
}

export const otherSheet = {};
test.beforeEach(() => {
  globalThis.document = { adoptedStyleSheets: [otherSheet] };
  globalThis.CSSStyleSheet = class {
    replaceSync(text) { this.text = text; }
  };
});
test.afterEach(() => {
  assert.deepEqual(document.adoptedStyleSheets, [otherSheet]);
  delete globalThis.CSSStyleSheet;
  delete globalThis.document;
});
