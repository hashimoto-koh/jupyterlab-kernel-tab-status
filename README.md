# jupyterlab-kernel-tab-status

Check kernel status at a glance on JupyterLab notebook tabs, including inactive tabs and multiple views of the same notebook.

| Kernel state | Tab label |
| --- | --- |
| Starting | 🚀 example.ipynb |
| Restarting or auto-restarting | 🔄 example.ipynb |
| Busy | **example.ipynb** (bold) |
| Busy and waiting for input | ⌨️ **example.ipynb** (bold) |
| Disconnected | 🔌 example.ipynb |
| No Kernel or Dead | *example.ipynb* (italic) |
| Idle, connecting, shutting down, or unknown | example.ipynb (unchanged) |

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

## Verify the installation

Save your work, restart the JupyterLab server, and reload the browser. The extension activates automatically. To check its status, run the following command and look for `jupyterlab-kernel-tab-status` marked `enabled OK`.

```bash
jupyter labextension list
```

1. Right-click a test notebook in the file browser and choose **Open With → Notebook (no kernel)**. The filename appears in italics.
2. Start a kernel. Look for 🚀 during startup and the usual filename once the kernel is idle.
3. Run a cell that takes a few seconds and switch to another tab. The filename stays bold while the kernel is busy and returns to its usual style when idle.
4. With a Python kernel, run `input("Name: ")`. Look for ⌨️ on the bold tab. Enter a response and check that the indicator disappears.
5. Shut down the test kernel from the **Running** panel. The original tab becomes italic without needing to select it again.

When a kernel stops outside JupyterLab, the tab updates once JupyterLab detects the change.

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

The packaged extension and the [Playground prototype](poc/README.md) share the same JavaScript files in `poc/`. See the [prototype verification notes](poc/VERIFICATION.md) for the kernel transitions tested in JupyterLab.

## License

[BSD 3-Clause License](LICENSE)
