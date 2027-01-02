"""Check the artifacts produced by python -m build without installing them."""

import json
import tarfile
import tomllib
import unittest
import zipfile
from email.parser import BytesParser
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
PROJECT = tomllib.loads((ROOT / "pyproject.toml").read_text(encoding="utf-8"))["project"]
NAME = PROJECT["name"]
VERSION = PROJECT["version"]
PREFIX = f"{NAME.replace('-', '_')}-{VERSION}"


class DistributionTest(unittest.TestCase):
    def test_wheel(self):
        path = ROOT / "dist" / f"{PREFIX}-py3-none-any.whl"
        data = f"{PREFIX}.data/data/share/jupyter/labextensions/{NAME}/"
        info = f"{PREFIX}.dist-info/"
        with zipfile.ZipFile(path) as wheel:
            self.assertIsNone(wheel.testzip())
            for entry in wheel.namelist():
                self.assertTrue(entry.startswith((data, info)), entry)
            metadata = BytesParser().parsebytes(wheel.read(info + "METADATA"))
            self.assertEqual(metadata["Name"], NAME)
            self.assertEqual(metadata["Version"], VERSION)
            self.assertEqual(metadata["License-Expression"], PROJECT["license"])
            self.assertEqual(metadata["License-File"], "LICENSE")
            self.assertEqual(wheel.read(info + "licenses/LICENSE"), (ROOT / "LICENSE").read_bytes())
            install = json.loads(wheel.read(data + "install.json"))
            self.assertEqual(install["packageName"], NAME)
            pkg = json.loads(wheel.read(data + "package.json"))
            self.assertEqual((pkg["name"], pkg["version"]), (NAME, VERSION))
            self.assertEqual(pkg["license"], PROJECT["license"])
            self.assertEqual(pkg["jupyterlab"]["schemaDir"], "schema")
            self.assertEqual(wheel.read(data + f"schemas/{NAME}/plugin.json"),
                             (ROOT / "schema/plugin.json").read_bytes())
            assets = pkg["jupyterlab"]["_build"]
            self.assertEqual(assets["extension"], "./extension")
            self.assertTrue(wheel.read(data + assets["load"]))
            scripts = b"".join(
                wheel.read(f) for f in wheel.namelist()
                if f.startswith(data + "static/") and f.endswith(".js")
            )
            self.assertIn(f"{NAME}:plugin".encode(), scripts)
            self.assertNotIn(b"tab-status:phase0", scripts)

    def test_sdist(self):
        with tarfile.open(ROOT / "dist" / f"{PREFIX}.tar.gz") as archive:
            files = {f.name.split("/", 1)[1] for f in archive if f.isfile()}
            for filename in ("poc/extension.js", "poc/settings.js", "schema/plugin.json",
                             "poc/index.js", "poc/tabs.js", "poc/watch.js",
                             "poc/test/fixtures.mjs", "poc/test/extension.test.mjs",
                             "package-lock.json", "package.json", "install.json", "LICENSE"):
                self.assertIn(filename, files)
                self.assertEqual(archive.extractfile(f"{PREFIX}/{filename}").read(),
                                 (ROOT / filename).read_bytes())
            for filename in files:
                self.assertFalse(filename.startswith(("private/", "AGENTS.md", "poc/phase0/",
                                                      "node_modules/", "build/")), filename)
