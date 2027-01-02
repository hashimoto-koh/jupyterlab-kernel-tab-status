# jupyterlab-kernel-tab-status

Check kernel status at a glance on JupyterLab notebook tabs, including inactive tabs and multiple views of the same notebook.

![JupyterLab tabs with notes.ipynb in italics, training.ipynb in bold, a keyboard before bold survey.ipynb, and a rocket before analysis.ipynb](docs/images/notebook-tabs.png)

The four tabs show **No Kernel**, **Busy**, **Waiting for input**, and **Starting**, from left to right.

| Kernel state | Default tab label |
| --- | --- |
| Starting | 🚀 example.ipynb |
| Restarting or auto-restarting | 🔄 example.ipynb |
| Busy | **example.ipynb** (bold) |
| Busy and waiting for input | ⌨️ **example.ipynb** (bold) |
| Disconnected or reconnecting | 🔌 example.ipynb |
| No Kernel or Dead | *example.ipynb* (italic) |
| Idle, first connection, terminating, or unknown | example.ipynb (unchanged; optional indicators are available) |

The extension adds emoji before the displayed filename using CSS. It preserves the filename, tab title, notebook icon, and other tabs. It never starts or stops a kernel.

The indicators follow JupyterLab's current state. Startup and restart icons can be brief. A kernel can also be busy during startup. Emoji appearance depends on your fonts, and long filenames may show fewer characters with an emoji or bold text.

## Installation

Run one of the commands below in the Python environment that runs your JupyterLab server. Both commands build the extension from source, so you need Node.js and npm on your `PATH`. pip installs the Python build tools automatically.

- Requires Python 3.11 or later and JupyterLab 4.7.x.
- Tested with Python 3.11, JupyterLab 4.7.0, Node.js 24, and npm 11.

If you use a JupyterLab version outside the 4.7.x series, install this extension in a separate environment. Otherwise, pip may upgrade or downgrade your existing JupyterLab installation to 4.7.x to satisfy the dependency.

If you previously loaded the prototype in Plugin Playground, stop it and turn off automatic loading before installing the extension.

### Latest development version from GitHub

With Git installed, run this command to install from the repository's default branch.

```bash
python -m pip install --upgrade "git+https://github.com/hashimoto-koh/jupyterlab-kernel-tab-status.git"
```

If a new commit keeps the same package version, pip may leave the installed copy in place. To pick up those changes, replace `--upgrade` with `--force-reinstall --no-deps`. Use `--no-deps` only if the installed dependencies already meet the new commit’s requirements.

### From a local checkout

From the repository root, where `pyproject.toml` is located, run the following command.

```bash
python -m pip install .
```

## Customize tab labels

Open **Settings → Settings Editor** and search for **Kernel Tab Status**.

![Kernel Tab Status in the JupyterLab Settings Editor with the default checkboxes and a preview for each kernel state](docs/images/settings-editor.png)

- Use **Enable jupyterlab-kernel-tab-status** to turn all indicators on or off. Uncheck a state to hide just that indicator. Both switches preserve your choices.
- Choose any combination of emoji, italic, bold, underline, and strikethrough for each state. Each state has a fixed emoji. To mark idle notebooks, check **Idle** and choose at least one style.
- Check **Connecting** 📡, **Terminating** ⏹️, or **Unknown** ❓ to show those states too. They are off by default. Connecting covers the first connection to a kernel. Connecting, Terminating, and Unknown can each end before the browser draws the icon. Unknown means that a kernel exists but has not reported its status yet. After an automatic restart, it can remain until you run a cell.
- Try a filename in **Preview filename** to see the result immediately. This example is temporary and never renames a notebook.
- **Waiting for input** takes priority over **Busy**. Disable the input row to show a plain label while waiting, or uncheck only its emoji to keep the default bold text.

JupyterLab saves changes automatically and applies them to all open notebook tabs. Use **Restore to Defaults** to return to the table above.

If the Jupyter server stops, JupyterLab 4.7.0 can keep reporting that it is connecting. Once a kernel has been connected, the extension shows this as **Disconnected**. The icon can also flash during an automatic restart. If you reload the page or enable the extension while the server is down, the extension cannot tell that the kernel was connected before. If the server freezes without closing the connection, the tab can keep showing the last known state.

### Going back to version 0.2.1 or earlier

Before upgrading, back up `jupyterlab-kernel-tab-status/plugin.jupyterlab-settings` from your JupyterLab user settings directory. `jupyter lab path` prints its location. Once you change a setting in the newer version, earlier versions ignore the saved file and use their defaults.

To keep your choices, restore the backup after downgrading. Without a backup, remove only `connecting`, `terminating`, and `unknown` from `appearance` in that file, then reload JupyterLab. Turning those states off is not enough.

If the extension cannot load its settings, it logs a warning in the browser console and uses the defaults, even if you previously turned indicators off. Fix the settings or restore the connection, then reload JupyterLab.

## Verify the installation

Save your work, restart the JupyterLab server, and reload the browser. The extension activates automatically. To check its status, run the following command and look for `jupyterlab-kernel-tab-status` marked `enabled OK`.

```bash
jupyter labextension list
```

With the default settings, check the following behavior.

1. Right-click a test notebook in the file browser and choose **Open With → Notebook (no kernel)**. The filename appears in italics.
2. Start a kernel. Look for 🚀 during startup and the usual filename once the kernel is idle.
3. Run a cell that takes a few seconds and switch to another tab. The filename stays bold while the kernel is busy and returns to its usual style when idle.
4. With a Python kernel, run `input("Name: ")`. Look for ⌨️ on the bold tab. Enter a response and check that the indicator disappears.
5. Shut down the test kernel from the **Running** panel. The original tab becomes italic without needing to select it again.

When a kernel stops outside JupyterLab, the tab updates once JupyterLab detects the change.

After a kernel change, JupyterLab 4.7.0 can keep reporting that a kernel is starting after its session has disappeared. The extension recognizes the shutdown if it was monitoring the notebook at the time. If you enable it later, the startup icon may remain until the next kernel starts or you reopen the notebook.

**Kernel selection at startup.** On JupyterLab 4.7.0, the filename becomes italic when automatic startup ends without a kernel and JupyterLab prompts you to choose one. Choosing **No Kernel** or pressing **Esc** keeps the italics. Starting a kernel clears the italics.

This behavior relies on a private initialization result in JupyterLab 4.7.0. On other versions, or if that result is unavailable, the extension uses the public session state alone. The filename may then keep its usual style after **No Kernel** if JupyterLab still reports that the session is initializing.

## Uninstall

Use the same Python environment, then restart the JupyterLab server and reload the browser.

```bash
python -m pip uninstall jupyterlab-kernel-tab-status
```

## Build and test

Run these commands from the repository root in a development environment.

```bash
python -m pip install build
node --test poc/test/*.test.mjs
python -m build
python -m unittest discover -s tests -v
```

The build produces a wheel and a source archive in `dist/`. Installing the wheel requires neither Node.js nor Plugin Playground.

The packaged extension and the [Playground prototype](poc/README.md) share the tab styling and notebook tracking code in `poc/`. Only the packaged extension integrates with the Settings Editor. See the [prototype verification notes](poc/VERIFICATION.md) for the kernel transitions tested in JupyterLab.

## License

[BSD 3-Clause License](LICENSE)
