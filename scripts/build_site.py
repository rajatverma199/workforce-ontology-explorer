"""Build a static demo that runs the offline Python model in a Web Worker."""

import hashlib
import json
import os
from pathlib import Path
import shutil
import subprocess
import sys
import tarfile
import tempfile
from zipfile import ZipFile, ZIP_DEFLATED

ROOT = Path(__file__).resolve().parents[1]
PROTO = ROOT / "prototype"
sys.path.insert(0, str(PROTO))
os.environ["ATLAS_DATA_MODE"] = "offline"
from app import app

VERSION = "0.29.3"
OUTPUT = ROOT / ".site-build/ontology-explorer/dist"


def runtime(directory):
    directory.mkdir(exist_ok=True)
    # Keep the runtime and wheels on the same origin as the demo.
    with tempfile.TemporaryDirectory() as temp:
        subprocess.run(["npm", "pack", f"pyodide@{VERSION}", "--silent"], cwd=temp, check=True)
        with tarfile.open(Path(temp) / f"pyodide-{VERSION}.tgz") as tar:
            for name in ("pyodide.js", "pyodide.asm.js", "pyodide.asm.wasm",
                         "python_stdlib.zip", "pyodide-lock.json"):
                (directory / name).write_bytes(tar.extractfile("package/" + name).read())
    packages = json.loads((directory / "pyodide-lock.json").read_text())["packages"]
    for key in ("sqlite3", "pydecimal"):
        package = packages[key]
        dest = directory / package["file_name"]
        url = f"https://cdn.jsdelivr.net/pyodide/v{VERSION}/full/{dest.name}"
        subprocess.run(["curl", "-fsSL", "--retry", "3", url, "-o", str(dest)], check=True)
        if hashlib.sha256(dest.read_bytes()).hexdigest() != package["sha256"]:
            raise RuntimeError(f"Unexpected wheel for {key}")
    (directory / "NOTICE.txt").write_text(
        f"Pyodide {VERSION} (MPL-2.0)\nhttps://github.com/pyodide/pyodide/tree/{VERSION}\n"
        "https://www.mozilla.org/MPL/2.0/\nPython https://docs.python.org/3/license.html\n"
    )


def build(out=OUTPUT):
    out.mkdir(parents=True, exist_ok=True)
    static = PROTO / "static"
    shutil.copytree(static, out / "static", dirs_exist_ok=True, ignore=shutil.ignore_patterns("*.html"))
    html = (static / "index.html").read_text().replace('"/static/', '"./static/')
    html = html.replace('<script defer src="./static/ui.js">',
                        '<script defer src="./client.js"></script>\n    <script defer src="./static/ui.js">')
    (out / "workforce.html").write_text(html)
    shutil.copy(static / "home.html", out / "index.html")
    shutil.copy(static / "orders.html", out / "orders.html")
    for name in ("client.js", "worker.js"):
        shutil.copy(ROOT / "browser" / name, out / name)
    catalog = app.test_client().get("/api/catalog")
    if catalog.status_code != 200 or catalog.json["mode"] != "offline":
        raise RuntimeError("Expected an offline catalog")
    (out / "catalog.json").write_bytes(catalog.data)
    with ZipFile(out / "model.zip", "w", ZIP_DEFLATED) as archive:
        archive.writestr("catalog.json", catalog.data)
        archive.write(ROOT / "browser/api.py", "api.py")
        for name in ("catalog.py", "questions.py", "policy.py", "evaluations.py",
                     "semantics.py", "store.py", "offline.py", "contributions.py",
                     "onboarding.py", "registration.json", "register_expense.sql",
                     "eval_cases.jsonl", "workforce.sqlite3"):
            archive.write(PROTO / name, name)
    runtime(out / "runtime")


if __name__ == "__main__":
    build()
