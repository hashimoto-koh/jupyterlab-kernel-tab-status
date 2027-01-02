import assert from 'node:assert/strict';
import test from 'node:test';
import { watchNotebooks } from '../watch.js';
import { checkSlots, notebook, otherSheet, Signal, tracker, view } from './fixtures.mjs';

const marker = 'jl-kernel-tab-status-no-kernel';
const marked = 'jp-mod-dirty ' + marker;
const starting = 'jp-mod-dirty jl-kernel-tab-status-starting';
const disconnected = 'jp-mod-dirty jl-kernel-tab-status-disconnected';

test('T01b: a kernel choice can be required while ready remains pending', async () => {
  const doc = notebook();
  const panel = view(doc);
  const { sessionContext: sc, title } = panel;
  sc._initPromise = Promise.withResolvers();
  const stop = watchNotebooks(tracker(panel), '4.7.0');
  assert.equal(title.writes, 0);
  sc._initPromise.resolve(true);
  await Promise.resolve();
  assert.equal(title.className, marked);

  // A second view opened after dismissal sees the same settled result.
  stop();
  const other = view(doc);
  const unload = watchNotebooks(tracker(panel, other), '4.7.0');
  await Promise.resolve();
  assert.equal(title.className, marked);
  assert.equal(other.title.className, marked);
  sc.hasNoKernel = false;
  sc.kernelChanged.emit();
  assert.equal(title.className, starting);
  assert.equal(other.title.className, starting);
  sc.session = { kernel: { status: 'unknown' } };
  sc.kernelDisplayStatus = 'connecting';
  sc.sessionChanged.emit();
  sc.resolve();
  await Promise.resolve();
  assert.equal(title.className, 'jp-mod-dirty');
  assert.equal(title.writes, 5);
  unload();
  checkSlots(panel, 0);
});

test('T01b: other versions never read the private initialization result', async () => {
  for (const version of [undefined, 'unknown', '4.7.0rc1', '4.7.1', '4.8.0']) {
    const panel = view(notebook());
    const { sessionContext: sc, title } = panel;
    let reads = 0;
    Object.defineProperty(sc, '_initPromise', {
      get() { reads++; return { promise: Promise.resolve(true) }; }
    });
    const stop = watchNotebooks(tracker(panel), version);
    await Promise.resolve();
    assert.equal(reads, 0);
    assert.equal(title.writes, 0);
    sc.resolve();
    await Promise.resolve();
    assert.equal(title.className, marked);
    stop();
  }
});

test('T01b: missing or invalid private results leave the public ready path intact', async () => {
  for (const result of [
    undefined, {}, { get promise() { throw new Error('unavailable'); } },
    { promise: { then(resolve) { resolve(true); } } },
    { promise: Promise.resolve(false) }, { promise: Promise.resolve('true') },
    { promise: Promise.reject(new Error('failed')) }
  ]) {
    const panel = view(notebook());
    const { sessionContext: sc, title } = panel;
    sc._initPromise = result;
    const stop = watchNotebooks(tracker(panel), '4.7.0');
    await Promise.resolve();
    assert.equal(title.writes, 0);
    sc.resolve();
    await Promise.resolve();
    assert.equal(title.className, marked);
    stop();
    checkSlots(panel, 0);
  }
});

test('T01b: queued results respect current kernel state, disposal and stop', async () => {
  for (const action of ['start', 'close', 'dispose', 'stop']) {
    const panel = view(notebook());
    const { sessionContext: sc, title } = panel;
    sc._initPromise = { promise: Promise.resolve(true) };
    const stop = watchNotebooks(tracker(panel), '4.7.0');
    if (action === 'start') sc.hasNoKernel = false;
    if (action === 'close') panel.close();
    if (action === 'dispose') sc.disposed.emit();
    if (action === 'stop') stop();
    await Promise.resolve();
    assert.equal(title.className, action === 'start' ? starting : 'jp-mod-dirty');
    stop();
    checkSlots(panel, 0);
  }
});

test('S03: matching preferences never imply session readiness', async () => {
  for (const locked of [true, false]) {
    for (const preset of [true, false]) {
      const panel = view(notebook());
      const { context, sessionContext: sc, title } = panel;
      const model = context.model = {
        defaultKernelName: 'python3', defaultKernelLanguage: 'python',
        getMetadata: key => key === 'kernel_lock' && locked
      };
      const setPreferences = () => {
        context.isReady = true;
        sc.kernelPreference = { name: 'python3', language: 'python', locked };
      };
      const matches = () => context.isReady &&
        sc.kernelPreference.name === model.defaultKernelName &&
        sc.kernelPreference.language === model.defaultKernelLanguage &&
        sc.kernelPreference.locked === model.getMetadata('kernel_lock');
      if (preset) setPreferences();
      const stop = watchNotebooks(tracker(panel));
      assert.equal(matches(), preset);
      if (!preset) {
        assert.equal(sc.kernelPreference.locked, undefined);
        setPreferences();
        sc.kernelPreferenceChanged.emit();
      }
      context.resolve();
      await Promise.resolve();
      assert.equal(matches(), true);
      assert.equal(title.writes, 0);
      sc.ready.then(() => { sc.isReady = true; });
      sc.resolve();
      await Promise.resolve();
      assert.equal(title.className, marked);
      sc.isReady = false;
      sc.statusChanged.emit();
      assert.equal(title.writes, 1);
      stop();
      checkSlots(panel, 0);
    }
  }
});

test('S03: document readiness alone does not trigger a kernel status check', async () => {
  const panel = view(notebook());
  const { context, sessionContext: sc, title } = panel;
  let reads = 0;
  Object.defineProperty(sc, 'kernelDisplayStatus', {
    get() {
      reads++;
      return 'initializing';
    }
  });
  const stop = watchNotebooks(tracker(panel));
  try {
    const initialReads = reads;
    assert.ok(initialReads > 0);
    context.isReady = true;
    context.resolve();
    await Promise.resolve();
    assert.equal(reads, initialReads);
    assert.equal(title.writes, 0);

    sc.resolve();
    await Promise.resolve();
    assert.equal(title.className, marked);
  } finally {
    stop();
  }
});

test('S03: queued preferences use the latest state, rejected ready is not completion', async () => {
  const panel = view(notebook());
  const { sessionContext: sc, title } = panel;
  const stop = watchNotebooks(tracker(panel));
  sc.reject(new Error('initialization failed'));
  await Promise.resolve();
  assert.equal(title.writes, 0);
  sc.kernelPreferenceChanged.emit();
  sc.kernelDisplayStatus = 'unknown';
  assert.equal(title.writes, 0);
  await Promise.resolve();
  assert.equal(title.className, marked);
  stop();
});

test('S02/S03: shared session, duplicate registration, closing one view and late signals', () => {
  const doc = notebook();
  const a = view(doc), b = view(doc);
  const sc = doc.sessionContext;
  sc.kernelDisplayStatus = 'unknown';
  const notebooks = tracker(a);
  const stop = watchNotebooks(notebooks);
  assert.equal(a.title.className, marked);
  notebooks.widgetAdded.emit(a);
  checkSlots(a, 1);
  notebooks.widgetAdded.emit(b);
  checkSlots(b, 2);
  assert.equal(b.title.className, marked);
  assert.equal(document.adoptedStyleSheets.length, 2);

  sc.hasNoKernel = false;
  sc.session = { kernel: { status: 'unknown' } };
  sc.kernelDisplayStatus = 'disconnected';
  sc.connectionStatusChanged.emit();
  assert.equal(a.title.className, disconnected);
  assert.equal(b.title.className, disconnected);
  sc.session.kernel.status = 'dead';
  sc.statusChanged.emit();
  assert.equal(a.title.className, marked);
  assert.equal(b.title.className, marked);
  const old = sc.session.kernel;
  sc.session = null;
  sc.hasNoKernel = true;
  sc.kernelDisplayStatus = 'unknown';
  sc.sessionChanged.emit();
  assert.equal(a.title.writes, 3);
  assert.equal(b.title.writes, 3);

  a.close();
  notebooks.widgetAdded.emit(a);
  checkSlots(a, 1);
  assert.equal(a.title.className, 'jp-mod-dirty');
  b.title.className += ' other';
  sc.session = { kernel: { status: 'idle' } };
  sc.kernelDisplayStatus = 'idle';
  sc.hasNoKernel = false;
  sc.kernelChanged.emit({ oldValue: old });
  sc.statusChanged.emit('dead');
  assert.equal(b.title.className, 'jp-mod-dirty other');
  assert.equal(a.title.writes, 4);
  sc.disposed.emit();
  checkSlots(b, 0);
  stop();
  stop();
  assert.equal(notebooks.widgetAdded.size, 0);
});

test('Busy tracks shared views, disconnection, kernel loss and unloading', () => {
  const doc = notebook();
  const a = view(doc), b = view(doc);
  const sc = doc.sessionContext;
  const plain = 'jp-mod-dirty';
  const bold = plain + ' jl-kernel-tab-status-busy';
  sc.hasNoKernel = false;
  sc.session = { kernel: { status: 'busy' } };
  sc.kernelDisplayStatus = 'busy';
  const notebooks = tracker(a);
  const stop = watchNotebooks(notebooks);
  notebooks.widgetAdded.emit(b);
  assert.equal(a.title.className, bold);
  assert.equal(b.title.className, bold);
  sc.statusChanged.emit('idle'); // A stale notification must not clear Busy.
  assert.equal(a.title.writes, 1);

  sc.kernelDisplayStatus = 'disconnected';
  sc.connectionStatusChanged.emit();
  assert.equal(a.title.className, disconnected);
  sc.kernelDisplayStatus = 'busy';
  sc.connectionStatusChanged.emit();
  assert.equal(a.title.className, bold);
  a.close();
  assert.equal(a.title.className, plain);
  assert.equal(b.title.className, bold);

  sc.kernelDisplayStatus = sc.session.kernel.status = 'dead';
  sc.statusChanged.emit();
  assert.equal(b.title.className, marked);
  sc.session = { kernel: { status: 'busy' } };
  sc.kernelDisplayStatus = 'busy';
  sc.kernelChanged.emit();
  assert.equal(b.title.className, bold);
  sc.hasNoKernel = true;
  sc.session = null;
  sc.kernelDisplayStatus = 'unknown';
  sc.sessionChanged.emit();
  assert.equal(b.title.className, marked);
  sc.hasNoKernel = false;
  sc.session = { kernel: { status: 'busy' } };
  sc.kernelDisplayStatus = 'busy';
  sc.sessionChanged.emit();
  assert.equal(b.title.className, bold);
  sc.kernelDisplayStatus = sc.session.kernel.status = 'idle';
  sc.statusChanged.emit();
  assert.equal(b.title.className, plain);
  sc.kernelDisplayStatus = sc.session.kernel.status = 'busy';
  sc.statusChanged.emit();
  assert.equal(b.title.className, bold);
  stop();
  assert.equal(b.title.className, plain);
  checkSlots(b, 0);
});

test('Input signals follow the current kernel, including shared views and reload', () => {
  const doc = notebook();
  const a = view(doc), b = view(doc);
  const sc = doc.sessionContext;
  const bold = 'jp-mod-dirty jl-kernel-tab-status-busy';
  const waiting = 'jp-mod-dirty jl-kernel-tab-status-input';
  const old = { status: 'busy', pendingInput: new Signal(), hasPendingInput: false };
  sc.hasNoKernel = false;
  sc.kernelDisplayStatus = 'busy';
  sc.session = { kernel: old };
  const stop = watchNotebooks(tracker(a, b));
  assert.equal(old.pendingInput.size, 2);
  assert.equal(a.title.className, bold);
  old.hasPendingInput = true;
  old.pendingInput.emit(true);
  assert.equal(a.title.className, waiting);
  assert.equal(b.title.className, waiting);
  a.close();
  assert.equal(old.pendingInput.size, 1);

  const next = { status: 'busy', pendingInput: new Signal(), hasPendingInput: false };
  sc.session.kernel = next;
  sc.kernelChanged.emit();
  assert.equal(old.pendingInput.size, 0);
  assert.equal(b.title.className, bold);
  next.hasPendingInput = true;
  next.pendingInput.emit(true);
  assert.equal(b.title.className, waiting);
  stop();
  assert.equal(next.pendingInput.size, 0);
  assert.equal(b.title.className, 'jp-mod-dirty');
  const unload = watchNotebooks(tracker(b));
  assert.equal(b.title.className, waiting);
  next.hasPendingInput = false;
  next.pendingInput.emit(false);
  assert.equal(b.title.className, bold);
  sc.session = null;
  sc.hasNoKernel = true;
  sc.kernelDisplayStatus = 'unknown';
  sc.sessionChanged.emit();
  assert.equal(next.pendingInput.size, 0);
  assert.equal(b.title.className, marked);
  unload();
});

test('S03: disposal and stop invalidate pending callbacks across reloads', async () => {
  for (const close of [true, false]) {
    const panel = view(notebook());
    const { sessionContext: sc, context, title } = panel;
    const notebooks = tracker(panel);
    const stop = watchNotebooks(notebooks);
    const [oldSlot] = sc.statusChanged;
    sc.kernelPreferenceChanged.emit();
    if (close) panel.close();
    stop();
    checkSlots(panel, 0);
    assert.equal(notebooks.widgetAdded.size, 0);
    const next = notebook();
    const replacement = close ? view(next) : Object.assign(panel, next);
    const unload = watchNotebooks(tracker(replacement));
    sc.kernelDisplayStatus = 'unknown';
    oldSlot();
    context.resolve();
    sc.resolve();
    await Promise.resolve();
    assert.equal(title.writes, 0);
    next.sessionContext.resolve();
    await Promise.resolve();
    assert.equal(replacement.title.className, marked);
    unload();
    assert.equal(replacement.title.className, 'jp-mod-dirty');
    checkSlots(replacement, 0);
  }
});

test('S03: startup failure rolls back subscriptions, classes and sheet', () => {
  const panel = view(notebook());
  panel.sessionContext.kernelDisplayStatus = 'unknown';
  const notebooks = tracker(panel);
  notebooks.forEach = add => {
    add(panel);
    throw new Error('interrupted');
  };
  assert.throws(() => watchNotebooks(notebooks), /interrupted/);
  assert.equal(notebooks.widgetAdded.size, 0);
  checkSlots(panel, 0);
  assert.equal(panel.title.className, 'jp-mod-dirty');
});

test('settings update open views in place and stop monitoring while disabled', () => {
  const doc = notebook();
  const sc = doc.sessionContext;
  sc.hasNoKernel = false;
  sc.kernelDisplayStatus = 'idle';
  const pendingInput = new Signal();
  sc.session = { kernel: { status: 'idle', pendingInput } };
  const a = view(doc);
  const b = view(doc);
  const notebooks = tracker(a, b);
  const settings = { changed: new Signal(), composite: { appearance: { enabled: false } } };
  const appearance = settings.composite.appearance;
  const stop = watchNotebooks(notebooks, '4.7.0', settings);
  assert.equal(notebooks.widgetAdded.size, 0);
  assert.equal(document.adoptedStyleSheets.length, 1);
  appearance.enabled = true;
  appearance.idle = { enabled: true, icon: true };
  settings.changed.emit();
  const sheet = document.adoptedStyleSheets[1];
  assert.ok(sheet.text.includes('💤'));
  assert.equal(a.title.className, 'jp-mod-dirty jl-kernel-tab-status-idle');
  assert.equal(a.title.className, b.title.className);
  appearance.idle = { enabled: true, underline: true };
  settings.changed.emit();
  assert.ok(sheet.text.includes('text-decoration-line: underline;'));
  assert.ok(!sheet.text.includes('💤'));
  assert.equal(a.title.writes, 1);
  assert.equal(pendingInput.size, 2);
  appearance.idle.enabled = false;
  settings.changed.emit();
  assert.equal(a.title.className, 'jp-mod-dirty');
  assert.equal(b.title.className, 'jp-mod-dirty');
  appearance.enabled = false;
  settings.changed.emit();
  checkSlots(a, 0);
  assert.equal(pendingInput.size, 0);
  assert.equal(notebooks.widgetAdded.size, 0);
  assert.deepEqual(document.adoptedStyleSheets, [otherSheet]);
  a.close();
  sc.kernelDisplayStatus = 'busy';
  appearance.enabled = true;
  settings.changed.emit();
  assert.equal(a.title.className, 'jp-mod-dirty');
  assert.equal(b.title.className, 'jp-mod-dirty jl-kernel-tab-status-busy');
  assert.equal(pendingInput.size, 1);
  stop();
  settings.changed.emit();
  checkSlots(b, 0);
  assert.equal(settings.changed.size, 0);
  assert.equal(pendingInput.size, 0);
});

test('a lost session overrides a stale named startup until the next request', () => {
  for (const throughDead of [false, true]) {
    const doc = notebook();
    const sc = doc.sessionContext;
    const a = view(doc), b = view(doc);
    const notebooks = tracker(a, b);
    const original = { status: 'idle' };
    const session = { kernel: original };
    sc.session = session;
    sc.hasNoKernel = false;
    sc.kernelDisplayStatus = 'idle';
    const stop = watchNotebooks(notebooks, '4.7.0');
    try {
      const replacement = session.kernel = { status: 'idle' };
      sc.kernelChanged.emit({ oldValue: original, newValue: replacement });
      if (throughDead) {
        replacement.status = 'dead';
        sc.kernelDisplayStatus = 'disconnected';
        sc.statusChanged.emit('dead');
        assert.equal(a.title.className, marked);
      }
      // JupyterLab retains the requested name after changing an existing session.
      sc.session = null;
      sc.kernelDisplayStatus = 'initializing';
      sc.sessionChanged.emit({ oldValue: session, newValue: null });
      sc.kernelChanged.emit({ oldValue: replacement, newValue: null });
      const c = view(doc);
      notebooks.widgetAdded.emit(c);
      for (const panel of [a, b, c]) assert.equal(panel.title.className, marked);
      sc.kernelChanged.emit({ oldValue: null, newValue: null });
      for (const panel of [a, b, c]) assert.equal(panel.title.className, starting);
      sc.session = { kernel: { status: 'idle' } };
      sc.kernelDisplayStatus = 'idle';
      sc.sessionChanged.emit({ oldValue: null, newValue: sc.session });
      for (const panel of [a, b, c]) assert.equal(panel.title.className, 'jp-mod-dirty');
    } finally {
      stop();
    }
  }
});

test('Idle invalidates stale input until a fresh request, also in a new view', () => {
  const doc = notebook();
  const sc = doc.sessionContext;
  const a = view(doc), b = view(doc);
  const notebooks = tracker(a);
  const kernel = { status: 'busy', hasPendingInput: true, pendingInput: new Signal() };
  sc.session = { kernel };
  sc.hasNoKernel = false;
  sc.kernelDisplayStatus = 'busy';
  const stop = watchNotebooks(notebooks);
  const waiting = 'jp-mod-dirty jl-kernel-tab-status-input';
  try {
    assert.equal(a.title.className, waiting);
    sc.statusChanged.emit('idle'); // Ignore obsolete notifications.
    assert.equal(a.title.className, waiting);
    sc.kernelDisplayStatus = kernel.status = 'idle';
    sc.statusChanged.emit('idle');
    assert.equal(a.title.className, 'jp-mod-dirty');
    sc.kernelDisplayStatus = kernel.status = 'busy';
    sc.statusChanged.emit('busy');
    notebooks.widgetAdded.emit(b);
    for (const panel of [a, b]) {
      assert.equal(panel.title.className, 'jp-mod-dirty jl-kernel-tab-status-busy');
    }
    assert.equal(kernel.hasPendingInput, true);
    kernel.pendingInput.emit(true); // Repeated true is still a new request.
    assert.equal(a.title.className, waiting);
    assert.equal(b.title.className, waiting);
  } finally {
    stop();
  }
});

test('input received before Busy survives refreshes and a second view', () => {
  const doc = notebook();
  const sc = doc.sessionContext;
  const a = view(doc), b = view(doc);
  const notebooks = tracker(a);
  const kernel = { status: 'idle', hasPendingInput: false, pendingInput: new Signal() };
  sc.session = { kernel };
  sc.hasNoKernel = false;
  sc.kernelDisplayStatus = 'idle';
  const stop = watchNotebooks(notebooks);
  try {
    kernel.hasPendingInput = true;
    kernel.pendingInput.emit(true);
    sc.connectionStatusChanged.emit();
    notebooks.widgetAdded.emit(b);
    assert.equal(a.title.className, 'jp-mod-dirty');
    sc.kernelDisplayStatus = kernel.status = 'busy';
    sc.statusChanged.emit('busy');
    for (const panel of [a, b]) {
      assert.equal(panel.title.className, 'jp-mod-dirty jl-kernel-tab-status-input');
    }
  } finally {
    stop();
  }
});

test('an input flag already present at initial Idle is stale', () => {
  const panel = view(notebook());
  const sc = panel.sessionContext;
  const kernel = { status: 'idle', hasPendingInput: true, pendingInput: new Signal() };
  sc.session = { kernel };
  sc.hasNoKernel = false;
  sc.kernelDisplayStatus = 'idle';
  const stop = watchNotebooks(tracker(panel));
  try {
    sc.kernelDisplayStatus = kernel.status = 'busy';
    sc.statusChanged.emit('busy');
    assert.equal(panel.title.className, 'jp-mod-dirty jl-kernel-tab-status-busy');
  } finally {
    stop();
  }
});

test('disabling clears session and input history before unobserved requests', () => {
  const offline = view(notebook()), running = view(notebook());
  const sc = offline.sessionContext;
  const other = running.sessionContext;
  const session = { kernel: { status: 'idle' } };
  const kernel = { status: 'busy', hasPendingInput: true, pendingInput: new Signal() };
  Object.assign(sc, { session, kernelDisplayStatus: 'idle', hasNoKernel: false });
  Object.assign(other, { session: { kernel }, kernelDisplayStatus: 'busy', hasNoKernel: false });
  const appearance = { enabled: true };
  const settings = { changed: new Signal(), composite: { appearance } };
  const stop = watchNotebooks(tracker(offline, running), '4.7.0', settings);
  try {
    sc.session = null;
    sc.kernelDisplayStatus = 'initializing';
    sc.sessionChanged.emit({ oldValue: session, newValue: null });
    assert.equal(offline.title.className, marked);
    other.kernelDisplayStatus = kernel.status = 'idle';
    other.statusChanged.emit('idle');

    appearance.enabled = false;
    settings.changed.emit();
    checkSlots(offline, 0);
    checkSlots(running, 0);
    assert.equal(kernel.pendingInput.size, 0);
    sc.kernelChanged.emit({ oldValue: null, newValue: null });
    other.kernelDisplayStatus = kernel.status = 'busy';
    other.statusChanged.emit('busy');
    kernel.pendingInput.emit(true);

    appearance.enabled = true;
    settings.changed.emit();
    assert.equal(offline.title.className, starting);
    assert.equal(running.title.className, 'jp-mod-dirty jl-kernel-tab-status-input');
  } finally {
    stop();
  }
});

const optional = { connecting: { enabled: true }, terminating: { enabled: true }, unknown: { enabled: true } };
function watchAll(...panels) {
  return watchNotebooks(tracker(...panels), '4.7.0', {
    changed: new Signal(), composite: { appearance: optional }
  });
}
function connection(sc, status, display) {
  sc.session.kernel.connectionStatus = status;
  sc.kernelDisplayStatus = display;
  sc.connectionStatusChanged.emit(status);
}
function connected(status, display = status) {
  const doc = notebook();
  const sc = doc.sessionContext;
  const kernel = {
    status, hasPendingInput: false, pendingInput: new Signal(),
    connectionStatus: display === 'connecting' ? 'connecting' : 'connected'
  };
  Object.assign(sc, { session: { kernel }, kernelDisplayStatus: display, hasNoKernel: false });
  return { sc, kernel, views: [view(doc), view(doc)] };
}
function expectMarker(views, name) {
  for (const { title } of views) {
    assert.equal(title.className, 'jp-mod-dirty' + (name ? ' jl-kernel-tab-status-' + name : ''));
  }
}

test('U07/U10: a completed connection alone replaces Connecting in every view', () => {
  const { sc, kernel, views } = connected('unknown', 'connecting');
  const stop = watchAll(...views);
  try {
    expectMarker(views, 'connecting');
    // The kernel status stays unknown, so JupyterLab emits no statusChanged.
    connection(sc, 'connected', 'unknown');
    expectMarker(views, 'unknown');
    for (const [status, name] of [['busy', 'busy'], ['idle', '']]) {
      sc.kernelDisplayStatus = kernel.status = status;
      sc.statusChanged.emit(status);
      expectMarker(views, name);
    }
  } finally {
    stop();
  }
  expectMarker(views, '');
});

test('U08: a session lost after a kernel change is not Starting, Connecting or Unknown', () => {
  const { sc, kernel, views } = connected('idle');
  const { session } = sc;
  const stop = watchAll(...views);
  try {
    kernel.status = 'dead';
    sc.kernelDisplayStatus = 'disconnected';
    sc.statusChanged.emit('dead');
    expectMarker(views, 'no-kernel');
    sc.session = null;
    sc.kernelDisplayStatus = 'initializing';
    sc.sessionChanged.emit({ oldValue: session, newValue: null });
    sc.kernelChanged.emit({ oldValue: kernel, newValue: null });
    expectMarker(views, 'no-kernel');
    sc.kernelChanged.emit({ oldValue: null, newValue: null });
    expectMarker(views, 'starting');
  } finally {
    stop();
  }
});

test('U09: pending input returns after the same kernel reconnects', () => {
  const { sc, kernel, views } = connected('busy');
  const stop = watchAll(...views);
  try {
    kernel.hasPendingInput = true;
    kernel.pendingInput.emit(true);
    expectMarker(views, 'input');
    kernel.status = 'unknown';
    connection(sc, 'connecting', 'connecting');
    expectMarker(views, 'disconnected');
    connection(sc, 'connected', 'unknown');
    expectMarker(views, 'unknown');
    sc.kernelDisplayStatus = kernel.status = 'busy';
    sc.statusChanged.emit('busy');
    expectMarker(views, 'input');
  } finally {
    stop();
  }
});

test('U11: only a reconnection shows Disconnected, with the default settings too', () => {
  for (const settings of [undefined, { changed: new Signal(), composite: { appearance: optional } }]) {
    const { sc, kernel, views } = connected('unknown', 'connecting');
    const stop = watchNotebooks(tracker(...views), '4.7.0', settings);
    try {
      expectMarker(views, settings ? 'connecting' : '');
      connection(sc, 'connected', 'unknown');
      // From Unknown, JupyterLab emits only connectionStatusChanged.
      connection(sc, 'connecting', 'connecting');
      expectMarker(views, 'disconnected');
      connection(sc, 'connected', 'unknown');
      expectMarker(views, settings ? 'unknown' : '');
      kernel.status = sc.kernelDisplayStatus = 'idle';
      sc.statusChanged.emit('idle');
      expectMarker(views, '');
      // From Idle, it emits statusChanged first, then connectionStatusChanged.
      kernel.status = 'unknown';
      kernel.connectionStatus = sc.kernelDisplayStatus = 'connecting';
      sc.statusChanged.emit('unknown');
      expectMarker(views, 'disconnected');
      sc.connectionStatusChanged.emit('connecting');
      expectMarker(views, 'disconnected');
      connection(sc, 'connected', 'unknown');
      expectMarker(views, settings ? 'unknown' : '');
    } finally {
      stop();
    }
    expectMarker(views, '');
  }
});

test('U12: connection history follows the kernel, reaches new views and clears when disabled', () => {
  const { sc, views } = connected('idle');
  const late = view({ sessionContext: sc, context: views[0].context });
  const notebooks = tracker(views[0]);
  const settings = { changed: new Signal(), composite: { appearance: optional } };
  const stop = watchNotebooks(notebooks, '4.7.0', settings);
  const all = [views[0], late];
  try {
    connection(sc, 'connecting', 'connecting');
    notebooks.widgetAdded.emit(late);
    expectMarker(all, 'disconnected');
    const oldKernel = sc.session.kernel;
    const newKernel = { ...oldKernel, pendingInput: new Signal() };
    sc.session.kernel = newKernel;
    sc.kernelChanged.emit({ oldValue: oldKernel, newValue: newKernel });
    expectMarker(all, 'connecting');
    connection(sc, 'connected', 'idle');
    connection(sc, 'connecting', 'connecting');
    expectMarker(all, 'disconnected');
    settings.composite = { appearance: { enabled: false } };
    settings.changed.emit();
    expectMarker(all, '');
    settings.composite = { appearance: optional };
    settings.changed.emit();
    // The earlier connection was not observed after enabling again.
    expectMarker([views[0]], 'connecting');
  } finally {
    stop();
  }
});

test('U13: Dead and Restarting win, and a disabled Disconnected row stays plain', () => {
  const { sc, kernel, views } = connected('idle');
  const settings = { changed: new Signal(), composite: { appearance: optional } };
  const stop = watchNotebooks(tracker(...views), '4.7.0', settings);
  try {
    connection(sc, 'connecting', 'restarting');
    expectMarker(views, 'restarting');
    connection(sc, 'connecting', 'connecting');
    expectMarker(views, 'disconnected');
    settings.composite = { appearance: { ...optional, disconnected: { enabled: false } } };
    settings.changed.emit();
    expectMarker(views, '');
    kernel.status = 'dead';
    sc.statusChanged.emit('dead');
    expectMarker(views, 'no-kernel');
  } finally {
    stop();
  }
});
