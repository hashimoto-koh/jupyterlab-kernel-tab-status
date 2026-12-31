import { css, shouldItalicize, tabClassName } from './tabs.js';

function decorate(title, italic) {
  const current = title.className;
  const next = tabClassName(current, italic);
  if (next !== current) title.className = next;
}

// A pending ready promise can outlive the panel. Release its callback on close.
function onReady(promise, callback) {
  promise.then(() => callback?.(), () => {});
  return () => {
    callback = null;
  };
}

export function watchNotebooks(tracker) {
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
    // Preferences may change synchronously during document setup. Only
    // sessionContext.ready confirms completion. Never initiate a session here.
    connect(sc.kernelPreferenceChanged, () => queueMicrotask(update));
    cleanup.push(onReady(sc.ready, () => {
      initialized = true;
      update();
    }));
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
