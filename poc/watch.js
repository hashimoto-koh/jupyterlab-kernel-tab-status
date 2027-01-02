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
  // All views of the same notebook must agree, including newly opened views.
  let endedSessions = new WeakSet();
  let pendingInputs = new WeakMap();
  let connectedKernels = new WeakSet();
  let stopped = false;

  function add(panel) {
    if (stopped || panel.isDisposed || panels.has(panel)) return;
    const sc = panel.sessionContext;
    if (sc.isDisposed) return;
    let initialized = false;
    let inputKernel;
    const cleanup = [];

    function update() {
      if (stopped || panels.get(panel)?.remove !== remove || panel.isDisposed ||
          sc.isDisposed || panel.sessionContext !== sc) return;
      const kernel = sc.session?.kernel;
      if (inputKernel !== kernel) {
        inputKernel?.pendingInput?.disconnect(inputChanged);
        inputKernel = kernel;
        inputKernel?.pendingInput?.connect(inputChanged);
        // Seed once per kernel. A second view can open between stdin and Busy.
        if (kernel && !pendingInputs.has(kernel)) {
          pendingInputs.set(kernel, kernel.status !== 'idle' && kernel.hasPendingInput);
        }
      }

      // After a named kernel change, 4.7 can still report "initializing" and
      // hasNoKernel=false when the server has removed the session.
      let display = sc.kernelDisplayStatus;
      const ended = display === 'initializing' && !sc.session && endedSessions.has(sc);
      // A stopped server leaves JupyterLab "connecting" while it retries. Once
      // a kernel has been connected, show that as a lost connection.
      if (kernel?.connectionStatus === 'connected') connectedKernels.add(kernel);
      if (display === 'connecting' && connectedKernels.has(kernel)) display = 'disconnected';
      decorate(panel.title, tabMarker(
        display, kernel?.status, sc.hasNoKernel || ended, initialized || ended,
        pendingInputs.get(kernel), styles
      ));
    }

    function inputChanged(sender, pending) {
      // An input request may arrive before the Busy notification.
      pendingInputs.set(inputKernel, pending);
      update();
    }

    function statusChanged(sender, status) {
      // An external interrupt can leave hasPendingInput true. Clear our copy
      // only on a current Idle notification, never on an unrelated refresh.
      const kernel = sc.session?.kernel;
      if (status === 'idle' && kernel?.status === 'idle') {
        pendingInputs.set(kernel, false);
      }
      update();
    }

    function sessionChanged(sender, change) {
      if (change?.oldValue && change.newValue === null && !sc.session) {
        endedSessions.add(sc);
      } else if (sc.session) {
        endedSessions.delete(sc);
      }
      update();
    }

    function kernelChanged(sender, change) {
      // A new request without a session emits null → null. A lost kernel
      // emits kernel → null and must not undo the session removal.
      if (change?.oldValue === null && change.newValue === null) {
        endedSessions.delete(sc);
      }
      update();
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
    cleanup.push(() => inputKernel?.pendingInput?.disconnect(inputChanged));
    connect(panel.disposed, remove);
    connect(sc.disposed, remove);
    connect(sc.sessionChanged, sessionChanged);
    connect(sc.kernelChanged, kernelChanged);
    connect(sc.statusChanged, statusChanged);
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
    endedSessions = new WeakSet();
    pendingInputs = new WeakMap();
    connectedKernels = new WeakSet();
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
