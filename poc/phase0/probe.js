// This observer records the public API at signal time. No notebook paths or IDs.
const marker = 'jl-kernel-tab-status-no-kernel';

function matchesPreferences(context, session) {
  const model = context.model;
  const pref = session.kernelPreference;
  return Boolean(
    context.isReady &&
    model &&
    pref.name === (model.defaultKernelName || pref.name) &&
    pref.language === model.defaultKernelLanguage &&
    pref.locked === (model.getMetadata('kernel_lock') === true)
  );
}

function mark(title, italic) {
  const previous = title.className;
  const tokens = previous.split(/\s+/);
  if (tokens.includes(marker) === italic) return;
  title.className = italic
    ? (previous ? previous + ' ' : '') + marker
    : tokens.filter((token) => token && token !== marker).join(' ');
}

// A pending session.ready can outlive its panel. Release its callback on removal.
function listen(promise, callback) {
  promise.then(
    () => callback?.(true),
    () => callback?.(false)
  );
  return () => {
    callback = null;
  };
}

export function observe(tracker, record = console.info) {
  const watched = new Map();
  const aliases = new WeakMap();
  let serial = 0;
  let stopped = false;
  let connections = 0;
  function alias(object) {
    if (!object) return null;
    if (!aliases.has(object)) aliases.set(object, ++serial);
    return aliases.get(object);
  }
  function log(event, fields) {
    record('[tab-status:phase0]', {
      time: performance.now(),
      event,
      panels: watched.size,
      connections,
      ...fields
    });
  }

  function add(sender, panel) {
    if (stopped || panel.isDisposed || watched.has(panel)) return;
    const ctx = panel.context;
    const sc = panel.sessionContext;
    const id = alias(panel);
    const slots = [];
    let complete = false;
    const active = () =>
      !stopped &&
      watched.get(panel) === remove &&
      !panel.isDisposed &&
      !sc.isDisposed &&
      panel.sessionContext === sc;

    function sample(event) {
      if (!active()) return;
      const display = sc.kernelDisplayStatus;
      const kernel = sc.session?.kernel;
      const italic =
        !['starting', 'terminating', 'restarting'].includes(display) &&
        (kernel?.status === 'dead' ||
          (sc.hasNoKernel && (display !== 'initializing' || complete)));
      const before = panel.title.className;
      mark(panel.title, italic);
      log(event, {
        panel: id,
        session: alias(sc.session),
        kernel: alias(kernel),
        documentReady: ctx.isReady,
        sessionReady: sc.isReady,
        complete,
        locked: sc.kernelPreference.locked,
        matches: matchesPreferences(ctx, sc),
        hasNoKernel: sc.hasNoKernel,
        display,
        status: kernel?.status,
        connection: kernel?.connectionStatus,
        italic,
        before,
        after: panel.title.className
      });
    }

    function connect(signal, slot) {
      if (signal.connect(slot)) {
        slots.push([signal, slot]);
        connections++;
      }
    }
    function remove() {
      if (watched.get(panel) !== remove) return;
      watched.delete(panel);
      forgetDocument();
      forgetSession();
      for (const [signal, slot] of slots) {
        signal.disconnect(slot);
        connections--;
      }
      slots.length = 0;
      mark(panel.title, false);
      log('removed', { panel: id });
    }

    const forgetSession = listen(sc.ready, (ok) => {
      complete = ok;
      sample(ok ? 'session.ready' : 'session.rejected');
    });
    const forgetDocument = listen(ctx.ready, (ok) =>
      sample(ok ? 'document.ready' : 'document.rejected')
    );
    watched.set(panel, remove);
    connect(panel.disposed, remove);
    connect(sc.disposed, remove);
    for (const name of [
      'sessionChanged',
      'kernelChanged',
      'statusChanged',
      'connectionStatusChanged'
    ]) {
      connect(sc[name], () => sample(name));
    }
    connect(sc.kernelPreferenceChanged, () => {
      sample('kernelPreferenceChanged');
      queueMicrotask(() => sample('preference.microtask'));
    });
    sample('registered');
  }

  tracker.widgetAdded.connect(add);
  tracker.forEach((panel) => add(tracker, panel));
  log('loaded');
  return () => {
    if (stopped) return;
    stopped = true;
    tracker.widgetAdded.disconnect(add);
    for (const remove of watched.values()) remove();
    log('stopped');
  };
}
