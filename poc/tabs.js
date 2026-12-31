const marker = 'jl-kernel-tab-status-no-kernel';

export const css = `
#jp-main-dock-panel .lm-TabBar-tab.${marker} .lm-TabBar-tabLabel {
  font-style: italic;
}
`;

export function shouldItalicize(display, status, hasNoKernel, initialized) {
  if (['starting', 'terminating', 'restarting'].includes(display)) return false;
  // The display can say disconnected even while the kernel reports dead.
  if (status === 'dead') return true;
  return hasNoKernel && (display !== 'initializing' || initialized);
}

export function tabClassName(current, italic) {
  const tokens = current.split(/\s+/);
  const first = tokens.indexOf(marker);
  if (first < 0) return italic ? (current ? current + ' ' : '') + marker : current;
  if (italic && first === tokens.lastIndexOf(marker)) return current;
  return tokens
    .filter((token, i) => token && (token !== marker || (italic && i === first)))
    .join(' ');
}
