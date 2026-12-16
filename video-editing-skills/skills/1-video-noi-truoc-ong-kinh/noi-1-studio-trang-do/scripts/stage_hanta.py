"""Open the original Hanta production as an editable new job for this skill."""
import argparse
import json
import os
from pathlib import Path
import shutil
import tempfile

SKILL = Path(__file__).resolve().parents[1]


def main():
    p = argparse.ArgumentParser(description=__doc__)
    p.add_argument("original", type=Path, help="Original job-hanta-reel folder")
    p.add_argument("new_job", type=Path, help="Unused directory for the editable job")
    args = p.parse_args()
    src = args.original.resolve(strict=True)
    dest = args.new_job.resolve()
    if dest.exists():
        p.exit(1, f"Choose an unused job directory: {dest}\n")
    plan = json.loads((SKILL / "examples/hanta-edit.json").read_text())

    def asset(name):
        file = (src / name).resolve(strict=True)
        return os.path.relpath(file, dest)

    plan["source"] = asset("source/DJI_20261027193648_0458_D.MP4")
    plan["reference"] = asset("ref/ref.mp4")
    plan["plate"] = asset("assets/studio-reel-v2.png")
    plan["studio"] = json.loads((SKILL / "examples/hanta-studio.json").read_text())
    plan["matte"] = {"chair": "chair.json", "hair_box": [96, 624, 768, 368]}
    for item in [*plan["cards"], plan["logo"]]:
        item["img"] = asset(Path("hf/assets") / Path(item["img"]).name)
    master = Path("out/hanta-reel-v4-1080p.mp4")
    music = Path("dl-music/alec-koff-background-music.m4a")
    if (src / master).is_file():
        plan["audio"] = {"master": asset(master)}
    elif (src / music).is_file():
        plan["audio"]["music"] = asset(music)
    dest.parent.mkdir(parents=True, exist_ok=True)
    with tempfile.TemporaryDirectory(dir=dest.parent) as temp:
        job = Path(temp) / "job"
        job.mkdir()
        for name in ("work/cut.mp4", "hf/assets/base.mp4"):
            new = job / name
            new.parent.mkdir(parents=True, exist_ok=True)
            try:
                os.link(src / name, new)
            except OSError:
                shutil.copy2(src / name, new)
        shutil.copyfile(SKILL / "examples/hanta-chair.json", job / "chair.json")
        (job / "edit.json").write_text(json.dumps(plan, ensure_ascii=False, indent=2) + "\n")
        job.rename(dest)
    print(f"{dest}/edit.json\nUse reel.py build with --from-stage compose to reuse the approved picture and audio.")


if __name__ == "__main__":
    main()
