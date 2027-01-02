import { ISettingRegistry } from '@jupyterlab/settingregistry';
import { IFormRendererRegistry } from '@jupyterlab/ui-components';
import plugin from './index.js';
import { AppearanceField } from './settings.js';

let activeSettings;

function deactivate() {
  plugin.deactivate();
  activeSettings?.dispose();
  activeSettings = undefined;
}

export default {
  ...plugin,
  requires: [...plugin.requires, ISettingRegistry, IFormRendererRegistry],
  async activate(app, tracker, registry, forms) {
    // The form registry keeps renderers across plugin deactivation.
    const id = plugin.id + '.appearance';
    if (!forms.getRenderer(id)) {
      forms.addRenderer(id, { fieldRenderer: AppearanceField });
    }
    let settings;
    try {
      settings = await registry.load(plugin.id);
    } catch (error) {
      console.warn(
        'Kernel Tab Status could not load settings. Using defaults, even if disabled. ' +
        'Reload JupyterLab after fixing the settings or connection.', error
      );
    }
    deactivate();
    try {
      plugin.activate(app, tracker, settings);
      activeSettings = settings;
    } catch (error) {
      settings?.dispose();
      throw error;
    }
  },
  deactivate
};
