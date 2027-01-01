import { INotebookTracker } from '@jupyterlab/notebook';
import { watchNotebooks } from './watch.js';

let stop;
export default {
  id: 'jupyterlab-kernel-tab-status:plugin',
  autoStart: true,
  requires: [INotebookTracker],
  activate(app, tracker, settings) {
    stop?.();
    stop = watchNotebooks(tracker, app.version, settings);
  },
  deactivate() {
    stop?.();
    stop = undefined;
  }
};
