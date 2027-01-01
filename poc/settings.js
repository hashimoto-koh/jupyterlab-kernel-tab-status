import { createElement as h, useState } from 'react';
import { appearanceWithDefaults, decoration, defaults, states } from './tabs.js';

const columns = [
  ['icon', 'Emoji'],
  ['italic', 'Italic', 'I'],
  ['bold', 'Bold', 'B'],
  ['underline', 'Underline', 'U'],
  ['strikethrough', 'Strikethrough', 'S']
];
const sample = 'analysis.ipynb';

const css = `
/* Let the form's flex items shrink before scrolling the table. */
.jp-SettingsForm :is(.jp-FormGroup-content, .jp-root, .jp-objectFieldWrapper):has(.jl-kts-settings) {
  min-width: 0; width: 100%;
}
.jl-kts-settings { color: var(--jp-ui-font-color1); container-type: inline-size; }
.jl-kts-settings .jl-kts-controls {
  display: flex; align-items: center; justify-content: space-between;
  gap: 8px; flex-wrap: wrap;
}
.jl-kts-settings label {
  display: inline-flex; align-items: center; gap: 6px; cursor: pointer;
  margin: 0; font-weight: normal;
}
.jl-kts-settings input[type=checkbox] {
  accent-color: var(--jp-brand-color1); margin: 0; cursor: inherit;
}
.jl-kts-settings .jl-kts-scroll { overflow-x: auto; margin: 12px 0; }
.jl-kts-settings table { border-collapse: collapse; width: 100%; white-space: nowrap; }
.jl-kts-settings th, .jl-kts-settings td {
  padding: 8px 6px; border-bottom: 1px solid var(--jp-border-color2);
  text-align: center; vertical-align: middle;
}
.jl-kts-settings thead { background: var(--jp-layout-color2); }
.jl-kts-settings th:first-child, .jl-kts-settings tr > :last-child { text-align: left; }
.jl-kts-settings td:last-child {
  font-size: var(--jp-ui-font-size1); max-width: clamp(9em, 100cqi - 510px, 18em);
  overflow: hidden; text-overflow: ellipsis;
}
.jl-kts-settings .jl-kts-short { display: none; }
@container (max-width: 660px) {
  .jl-kts-settings .jl-kts-long { display: none; }
  .jl-kts-settings .jl-kts-short { display: inline; }
  .jl-kts-settings th, .jl-kts-settings td { padding-inline: 4px; }
  .jl-kts-settings td:last-child { max-width: clamp(9em, 100cqi - 360px, 15em); }
}
.jl-kts-settings .jl-kts-off { color: var(--jp-ui-font-color2); }
.jl-kts-settings label:has(:disabled) { cursor: default; opacity: 0.55; }
.jl-kts-settings input[type=text] {
  font: inherit; color: inherit; background: var(--jp-input-background);
  border: 1px solid var(--jp-input-border-color); padding: 4px; width: 12em;
}
`;

export function AppearanceField({ formData, onChange, disabled, readonly }) {
  const [filename, setFilename] = useState(sample);
  const appearance = appearanceWithDefaults(formData);
  const locked = disabled || readonly;

  function heading([key, name, short]) {
    return h('th', { key, scope: 'col', title: name, 'aria-label': name },
      h('span', { className: 'jl-kts-long' }, name),
      h('span', { className: 'jl-kts-short' }, short || name)
    );
  }

  function row(state) {
    const { key, label, icon } = state;
    const options = appearance[key];
    const enabled = appearance.enabled && options.enabled;
    const { prefix, style } = decoration(appearance, state);

    function checkbox(property, name, text) {
      return h('label', null, h('input', {
        type: 'checkbox',
        'aria-label': label + ' ' + name,
        checked: !!options[property],
        disabled: locked || !appearance.enabled || (property !== 'enabled' && !enabled),
        onChange: event => {
          const updated = { ...options, [property]: event.target.checked };
          // Keep unchecked options sparse so the settings editor can detect defaults.
          if (!updated[property] && !(property in defaults[key])) delete updated[property];
          onChange({ ...appearance, [key]: updated });
        }
      }), text);
    }

    return h('tr', { key, className: enabled ? '' : 'jl-kts-off' },
      h('th', { scope: 'row' }, checkbox('enabled', 'enabled', label)),
      ...columns.map(([property, name]) => h('td', { key: property },
        checkbox(property, name, property === 'icon' ? icon : null))),
      h('td', { style }, prefix && prefix + ' ', filename || sample)
    );
  }

  return h('div', { className: 'jl-kts-settings' },
    h('style', null, css),
    h('div', { className: 'jl-kts-controls' },
      h('label', null, h('input', {
        type: 'checkbox',
        disabled: locked,
        checked: appearance.enabled,
        onChange: event => onChange({ ...appearance, enabled: event.target.checked })
      }), 'Enable jupyterlab-kernel-tab-status')
    ),
    h('div', { className: 'jl-kts-scroll' },
      h('table', { 'aria-label': 'Notebook tab styles by kernel state' },
        h('thead', null, h('tr', null,
          h('th', { scope: 'col' }, 'Enabled / State'),
          ...columns.map(heading),
          h('th', { scope: 'col' }, 'Preview')
        )),
        h('tbody', null, ...states.map(row))
      )
    ),
    h('div', { className: 'jl-kts-controls' },
      h('label', null, 'Preview filename', h('input', {
        type: 'text', value: filename, maxLength: 120, placeholder: sample,
        onChange: event => setFilename(event.target.value),
        onKeyDown: event => { if (event.key === 'Enter') event.preventDefault(); }
      })),
      h('span', null, 'Waiting for input takes priority over Busy.')
    )
  );
}
