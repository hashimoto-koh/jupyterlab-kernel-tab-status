import { css, shouldItalicize, tabClassName } from './tabs.js';

function decorate(title, italic) {
  const current = title.className;
  const next = tabClassName(current, italic);
  if (next !== current) title.className = next;
}

// Initialization promises can outlive the panel. Release callbacks on close.
function onResolved(promise, callback) {
  promise.then(value => callback?.(value), () => {});
  return () => {
    callback = null;
  };
}

// In JupyterLab 4.7.0, ready stays pending when startup requires a choice.
// Observe the existing result only. Calling initialize() can start a kernel.
function onSelectionRequired(sc, labVersion, callback) {
  if (labVersion !== '4.7.0') return;
  try {
    const result = sc._initPromise?.promise;
    if (result instanceof Promise) {
      return onResolved(result, needsSelection => {
        if (needsSelection === true) callback();
      });
    }
  } catch {
    // A different session context may not expose this private promise.
  }
}

export function watchNotebooks(tracker, labVersion) {
  const sheet = new CSSStyleSheet();
  sheet.replaceSync(css);
  document.adoptedStyleSheets.push(sheet);
  const panels = new Map();
  let stopped = false;

  function add(panel) {
    if (stopped || panel.isDisposed || panels.has(panel)) return;
    const sc = panel.sessionContext;
    if (sc.isDisposed) return;
    let initialized = false;
    const cleanup = [];

    function update() {
      if (stopped || panels.get(panel) !== remove || panel.isDisposed ||
          sc.isDisposed || panel.sessionContext !== sc) return;
      decorate(panel.title, shouldItalicize(
        sc.kernelDisplayStatus, sc.session?.kernel?.status, sc.hasNoKernel, initialized
      ));
    }

    function remove() {
      if (panels.get(panel) !== remove) return;
      panels.delete(panel);
      for (const release of cleanup) release();
      decorate(panel.title, false);
    }

    function connect(signal, slot) {
      if (signal.connect(slot)) cleanup.push(() => signal.disconnect(slot));
    }

    panels.set(panel, remove);
    connect(panel.disposed, remove);
    connect(sc.disposed, remove);
    connect(sc.sessionChanged, update);
    connect(sc.kernelChanged, update);
    connect(sc.statusChanged, update);
    connect(sc.connectionStatusChanged, update);
    // Preferences may change synchronously during document setup.
    connect(sc.kernelPreferenceChanged, () => queueMicrotask(update));
    function startupFinished() {
      initialized = true;
      update();
    }
    cleanup.push(onResolved(sc.ready, startupFinished));
    const releaseSelection = onSelectionRequired(sc, labVersion, startupFinished);
    if (releaseSelection) cleanup.push(releaseSelection);
    update();
  }

  function added(sender, panel) {
    add(panel);
  }

  function stop() {
    if (stopped) return;
    stopped = true;
    tracker.widgetAdded.disconnect(added);
    for (const remove of panels.values()) remove();
    const sheets = document.adoptedStyleSheets;
    const index = sheets.indexOf(sheet);
    if (index !== -1) sheets.splice(index, 1);
  }

  try {
    tracker.widgetAdded.connect(added);
    tracker.forEach(add);
    return stop;
  } catch (error) {
    stop();
    throw error;
  }
}
