"""Provision the local tools for a studio reel. Run with Python 3.10 or newer."""
import argparse
import hashlib
import json
import os
from pathlib import Path
import shutil
import subprocess
import sys
import tempfile
import urllib.request

SKILL = Path(__file__).resolve().parents[1]
CACHE = Path(os.environ.get("STUDIO_REEL_CACHE", "~/.cache/studio-talking-head-reel")).expanduser()
MODELS = Path(os.environ.get("STUDIO_REEL_MODEL_DIR", str(CACHE / "models"))).expanduser()
PYTHON = CACHE / "venv" / ("Scripts/python.exe" if os.name == "nt" else "bin/python")


def digest(path):
    sha = hashlib.sha256()
    with path.open("rb") as src:
        for block in iter(lambda: src.read(2 ** 20), b""):
            sha.update(block)
    return sha.hexdigest()


def fetch_models(include_chair):
    manifest = json.loads((SKILL / "assets/models.json").read_text())
    for relative, entry in manifest.items():
        if relative.startswith("sam2.") and not include_chair:
            continue
        dest = MODELS / relative
        if dest.is_file() and digest(dest) == entry["sha256"]:
            continue
        dest.parent.mkdir(parents=True, exist_ok=True)
        fd, tempname = tempfile.mkstemp(dir=dest.parent, prefix=".download-")
        os.close(fd)
        tmp = Path(tempname)
        try:
            with urllib.request.urlopen(entry["url"], timeout=120) as src, tmp.open("wb") as out:
                shutil.copyfileobj(src, out, 2**20)
            if digest(tmp) != entry["sha256"]:
                raise ValueError(f"Downloaded model differs from the expected SHA-256: {relative}")
            tmp.replace(dest)
        finally:
            tmp.unlink(missing_ok=True)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--profile", choices=["edit", "person", "chair"], default="edit")
    parser.add_argument("--asr", choices=["mlx", "faster-whisper"],
                        help="Also install a speech-to-text backend into the skill runtime")
    parser.add_argument("--models-only", action="store_true")
    args = parser.parse_args()
    if not args.models_only:
        for name in ("ffmpeg","ffprobe"):
            if not shutil.which(name):
                parser.exit(1, f"{name} missing. Install FFmpeg; on macOS: brew install ffmpeg\n")
        if args.profile == "chair" and (sys.platform != "darwin" or not shutil.which("swiftc")):
            parser.exit(1, "SAM Core ML needs macOS and swiftc. An existing full-cut matte also works with profile edit.\n")
        CACHE.mkdir(parents=True, exist_ok=True)
        uv = shutil.which("uv")
        if not PYTHON.is_file():
            if uv:
                subprocess.run([uv,"venv","--python","3.11",str(CACHE / "venv")],check=True)
            else:
                subprocess.run([sys.executable,"-m","venv",str(CACHE / "venv")],check=True)
        deps = ["pillow>=10","numpy","opencv-python-headless"]
        if args.profile != "edit":
            deps.extend(["torch","scipy","pymatting"])
        if args.asr:
            deps.append("mlx-whisper" if args.asr == "mlx" else "faster-whisper")
        pip = [uv,"pip","install","--python",str(PYTHON)] if uv else [str(PYTHON),"-m","pip","install"]
        subprocess.run(pip + deps,check=True)
        hf = CACHE / "node/node_modules/.bin/hyperframes"
        if not (shutil.which("hyperframes") or hf.exists()):
            if not shutil.which("npm"):
                parser.exit(1, "Install Node.js 22+ and npm to render with HyperFrames.\n")
            subprocess.run(["npm","install","--no-audit","--no-fund","--prefix",str(CACHE/"node"),"hyperframes@0.9.18"],check=True)
    if args.profile != "edit":
        fetch_models(args.profile == "chair")
    print(f"Python {PYTHON}\nModels {MODELS}")


if __name__ == "__main__":
    main()
