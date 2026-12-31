import { INotebookTracker } from '@jupyterlab/notebook';
import { watchNotebooks } from './watch.js';

let stop;
export default {
  id: 'jupyterlab-kernel-tab-status:plugin',
  autoStart: true,
  requires: [INotebookTracker],
  activate(app, tracker) {
    stop?.();
    stop = watchNotebooks(tracker, app.version);
  },
  deactivate() {
    stop?.();
    stop = undefined;
  }
};
