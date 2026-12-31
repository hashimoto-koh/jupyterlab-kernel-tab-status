const noKernel = 'jl-kernel-tab-status-no-kernel';
const busy = 'jl-kernel-tab-status-busy';
const starting = 'jl-kernel-tab-status-starting';
const restarting = 'jl-kernel-tab-status-restarting';
const input = 'jl-kernel-tab-status-input';
const disconnected = 'jl-kernel-tab-status-disconnected';

const prefixes = new Map([
  [starting, '🚀'],
  [restarting, '🔄'],
  [input, '⌨️'],
  [disconnected, '🔌']
]);

function label(marker) {
  return `#jp-main-dock-panel .lm-TabBar-tab.${marker} .lm-TabBar-tabLabel`;
}

export const css = `
${label(noKernel)} {
  font-style: italic;
}
${label(busy)}, ${label(input)} {
  font-weight: bold;
}
` + Array.from(prefixes, ([marker, emoji]) => `
${label(marker)}::before {
  content: "${emoji}";
  margin-inline-end: 0.25em;
}
`).join('');

export function tabMarker(display, status, hasNoKernel, initialized, pendingInput) {
  if (display === 'terminating') return '';
  if (display === 'restarting' || display === 'autorestarting') return restarting;
  if (display === 'starting') return starting;
  // The display can say disconnected even while the kernel reports dead.
  if (status === 'dead') return noKernel;
  // A named kernel request in JupyterLab 4.7 can still display "initializing".
  // During a selection dialog, hasNoKernel remains true instead.
  if (display === 'initializing' && !hasNoKernel && status === undefined) return starting;
  if (hasNoKernel && (display !== 'initializing' || initialized)) return noKernel;
  if (display === 'disconnected') return disconnected;
  if (display === 'busy') return pendingInput ? input : busy;
  return '';
}

function isMarker(token) {
  return token === noKernel || token === busy || prefixes.has(token);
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
