#!/usr/bin/env python3
"""Pack the skill into dist/study-in-action.zip, ready to upload to Claude."""
import zipfile
from pathlib import Path
root = Path(__file__).resolve().parent; src = root / "skills" / "study-in-action"; out = root / "dist" / "study-in-action.zip"
out.parent.mkdir(exist_ok=True)
with zipfile.ZipFile(out, "w", zipfile.ZIP_DEFLATED) as z:
    for p in sorted(src.rglob("*")):
        if p.is_file() and "__pycache__" not in p.parts: z.write(p, p.relative_to(src.parent).as_posix())
print(f"{out} ({out.stat().st_size / 1e6:.2f} MB)")
