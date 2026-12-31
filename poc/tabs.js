const noKernel = 'jl-kernel-tab-status-no-kernel';
const busy = 'jl-kernel-tab-status-busy';

export const css = `
#jp-main-dock-panel .lm-TabBar-tab.${noKernel} .lm-TabBar-tabLabel {
  font-style: italic;
}
#jp-main-dock-panel .lm-TabBar-tab.${busy} .lm-TabBar-tabLabel {
  font-weight: bold;
}
`;

export function tabMarker(display, status, hasNoKernel, initialized) {
  if (['starting', 'terminating', 'restarting'].includes(display)) return '';
  // The display can say disconnected even while the kernel reports dead.
  if (status === 'dead') return noKernel;
  if (hasNoKernel && (display !== 'initializing' || initialized)) return noKernel;
  // A disconnected kernel can still have a stale busy status.
  return display === 'busy' ? busy : '';
}

function isMarker(token) {
  return token === noKernel || token === busy;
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
