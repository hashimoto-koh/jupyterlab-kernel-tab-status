import { appearanceWithDefaults, tabClassName, tabMarker, tabStyles } from './tabs.js';

function decorate(title, marker) {
  const current = title.className;
  const next = tabClassName(current, marker);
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

export function watchNotebooks(tracker, labVersion, settings) {
  const sheet = new CSSStyleSheet();
  let styles;
  const panels = new Map();
  let stopped = false;

  function add(panel) {
    if (stopped || panel.isDisposed || panels.has(panel)) return;
    const sc = panel.sessionContext;
    if (sc.isDisposed) return;
    let initialized = false;
    let inputSignal;
    const cleanup = [];

    function update() {
      if (stopped || panels.get(panel)?.remove !== remove || panel.isDisposed ||
          sc.isDisposed || panel.sessionContext !== sc) return;
      // Input requests and replies can both occur without leaving Busy.
      const kernel = sc.session?.kernel;
      if (inputSignal !== kernel?.pendingInput) {
        inputSignal?.disconnect(update);
        inputSignal = kernel?.pendingInput;
        inputSignal?.connect(update);
      }
      decorate(panel.title, tabMarker(
        sc.kernelDisplayStatus, kernel?.status, sc.hasNoKernel, initialized,
        kernel?.hasPendingInput, styles
      ));
    }

    function remove() {
      if (panels.get(panel)?.remove !== remove) return;
      panels.delete(panel);
      for (const release of cleanup) release();
      decorate(panel.title, '');
    }

    function connect(signal, slot) {
      if (signal.connect(slot)) cleanup.push(() => signal.disconnect(slot));
    }

    panels.set(panel, { remove, update });
    cleanup.push(() => inputSignal?.disconnect(update));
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

  function disable() {
    tracker.widgetAdded.disconnect(added);
    for (const { remove } of panels.values()) remove();
    const sheets = document.adoptedStyleSheets;
    const index = sheets.indexOf(sheet);
    if (index !== -1) sheets.splice(index, 1);
    styles = undefined;
  }

  function applySettings() {
    if (stopped) return;
    const appearance = appearanceWithDefaults(settings?.composite.appearance);
    if (!appearance.enabled) {
      disable();
      return;
    }
    const watching = !!styles;
    styles = tabStyles(appearance);
    sheet.replaceSync(styles.css);
    if (watching) {
      for (const { update } of panels.values()) update();
    } else {
      document.adoptedStyleSheets.push(sheet);
      tracker.widgetAdded.connect(added);
      tracker.forEach(add);
    }
  }

  function stop() {
    if (stopped) return;
    stopped = true;
    settings?.changed.disconnect(applySettings);
    disable();
  }

  try {
    settings?.changed.connect(applySettings);
    applySettings();
    return stop;
  } catch (error) {
    stop();
    throw error;
  }
}
