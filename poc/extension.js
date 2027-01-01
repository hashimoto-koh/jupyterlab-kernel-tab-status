import { ISettingRegistry } from '@jupyterlab/settingregistry';
import { IFormRendererRegistry } from '@jupyterlab/ui-components';
import plugin from './index.js';
import { AppearanceField } from './settings.js';

export default {
  ...plugin,
  requires: [...plugin.requires, ISettingRegistry, IFormRendererRegistry],
  async activate(app, tracker, registry, forms) {
    // The form registry keeps renderers across plugin deactivation.
    const id = plugin.id + '.appearance';
    if (!forms.getRenderer(id)) {
      forms.addRenderer(id, { fieldRenderer: AppearanceField });
    }
    const settings = await registry.load(plugin.id);
    plugin.activate(app, tracker, settings);
  }
};
