export const states = [
  { key: 'noKernel', label: 'No Kernel / Dead', icon: '🚫' },
  { key: 'starting', label: 'Starting', icon: '🚀' },
  { key: 'connecting', label: 'Connecting', icon: '📡' },
  { key: 'restarting', label: 'Restarting', icon: '🔄' },
  { key: 'busy', label: 'Busy', icon: '⏳' },
  { key: 'input', label: 'Waiting for input', icon: '⌨️' },
  { key: 'disconnected', label: 'Disconnected', icon: '🔌' },
  { key: 'terminating', label: 'Terminating', icon: '⏹️' },
  { key: 'unknown', label: 'Unknown', icon: '❓' },
  { key: 'idle', label: 'Idle', icon: '💤' }
];

// The Playground prototype runs without a settings registry or schema.
export const defaults = {
  enabled: true,
  noKernel: { enabled: true, italic: true },
  starting: { enabled: true, icon: true },
  connecting: { enabled: false, icon: true },
  restarting: { enabled: true, icon: true },
  busy: { enabled: true, bold: true },
  input: { enabled: true, icon: true, bold: true },
  disconnected: { enabled: true, icon: true },
  terminating: { enabled: false, icon: true },
  unknown: { enabled: false, icon: true },
  idle: { enabled: false }
};

export function appearanceWithDefaults(appearance = {}) {
  const result = { enabled: appearance.enabled ?? defaults.enabled };
  for (const { key } of states) {
    result[key] = { ...defaults[key], ...appearance[key] };
  }
  return result;
}

export function decoration(appearance, { key, icon }) {
  const row = appearance[key];
  const style = {};
  if (!appearance.enabled || !row.enabled) return { prefix: '', style };
  if (row.italic) style.fontStyle = 'italic';
  if (row.bold) style.fontWeight = 'bold';
  const lines = [];
  if (row.underline) lines.push('underline');
  if (row.strikethrough) lines.push('line-through');
  if (lines.length) style.textDecorationLine = lines.join(' ');
  return { prefix: row.icon ? icon : '', style };
}

const markers = new Map(states.map(({ key }) => [
  key, 'jl-kernel-tab-status-' + (key === 'noKernel' ? 'no-kernel' : key)
]));
const owned = new Set(markers.values());
const isMarker = token => owned.has(token);

// Build only fixed CSS declarations. The preview filename never enters CSS.
export function tabStyles(appearance) {
  const active = new Map();
  const rules = [];
  for (const state of states) {
    const { prefix, style } = decoration(appearance, state);
    const declarations = [];
    if (style.fontStyle) declarations.push('font-style: italic;');
    if (style.fontWeight) declarations.push('font-weight: bold;');
    if (style.textDecorationLine) declarations.push('text-decoration-line: ' + style.textDecorationLine + ';');
    if (!prefix && !declarations.length) continue;
    const marker = markers.get(state.key);
    active.set(state.key, marker);
    const label = '#jp-main-dock-panel .lm-TabBar-tab.' + marker + ' .lm-TabBar-tabLabel';
    if (declarations.length) rules.push(label + ' { ' + declarations.join(' ') + ' }');
    if (prefix) rules.push(label + '::before { content: "' + prefix + '"; margin-inline-end: 0.25em; }');
  }
  return { active, css: rules.join('\n') };
}

const defaultStyles = tabStyles(defaults);

function stateKey(display, status, hasNoKernel, initialized, pendingInput) {
  if (display === 'terminating') return 'terminating';
  if (display === 'restarting' || display === 'autorestarting') return 'restarting';
  if (display === 'starting') return 'starting';
  // The display can say disconnected even while the kernel reports dead.
  if (status === 'dead') return 'noKernel';
  // A named kernel request in JupyterLab 4.7 can still display "initializing".
  // During a selection dialog, hasNoKernel remains true instead.
  if (display === 'initializing' && !hasNoKernel && status === undefined) return 'starting';
  if (hasNoKernel && (display !== 'initializing' || initialized)) return 'noKernel';
  if (display === 'busy') return pendingInput ? 'input' : 'busy';
  // An undecided startup still reports "initializing" and stays plain.
  return ['disconnected', 'connecting', 'idle', 'unknown'].includes(display) ? display : '';
}

export function tabMarker(display, status, hasNoKernel, initialized, pendingInput, styles = defaultStyles) {
  const key = stateKey(display, status, hasNoKernel, initialized, pendingInput);
  return styles.active.get(key) ?? '';
}

export function tabClassName(current, marker) {
  const tokens = current.split(/\s+/);
  const first = tokens.findIndex(isMarker);
  if (first < 0) return marker ? (current ? current + ' ' : '') + marker : current;
  if (tokens[first] === marker && first === tokens.findLastIndex(isMarker)) return current;
  tokens[first] = marker;
  return tokens
    .filter((token, i) => token && (i === first || !isMarker(token)))
    .join(' ');
}
