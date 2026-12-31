// Phase 0 only. Use a disposable JupyterLab server and notebooks.
import { INotebookTracker } from '@jupyterlab/notebook';
import { observe } from './probe.js';
import { css } from './style.js';

let stop;
export default {
  id: 'jupyterlab-kernel-tab-status:phase0',
  autoStart: true,
  requires: [INotebookTracker],
  activate(app, tracker) {
    stop?.();
    const sheet = new CSSStyleSheet();
    sheet.replaceSync(css);
    document.adoptedStyleSheets.push(sheet);
    const release = () => {
      const sheets = document.adoptedStyleSheets;
      const index = sheets.indexOf(sheet);
      if (index !== -1) sheets.splice(index, 1);
    };
    try {
      const disconnect = observe(tracker);
      stop = () => {
        try {
          disconnect();
        } finally {
          release();
        }
      };
    } catch (error) {
      release();
      throw error;
    }
  },
  deactivate() {
    stop?.();
    stop = undefined;
  }
};
