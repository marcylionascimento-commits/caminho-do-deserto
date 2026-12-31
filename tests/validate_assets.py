#!/usr/bin/env python3
"""Validates every sliced PNG and manifest.json emitted by scripts/slice_assets.py."""

import json
from pathlib import Path
from PIL import Image

ROOT = Path(__file__).resolve().parent.parent
PUB = ROOT / "public" / "assets"
WEB = ROOT / "web" / "assets"


def main() -> None:
    manifest = json.loads((PUB / "manifest.json").read_text(encoding="utf-8"))

    # 1. Validate sprite sheets
    assert len(manifest["sprites"]) == 9, f"Expected 9 sprites, got {len(manifest['sprites'])}"
    for name, meta in manifest["sprites"].items():
        for base in (PUB, WEB):
            p = base / meta["src"].replace("assets/", "", 1)
            assert p.exists(), f"Missing {p}"
        p = PUB / meta["src"].replace("assets/", "", 1)
        im = Image.open(p).convert("RGBA")
        fw, fh = meta["frameWidth"], meta["frameHeight"]
        cols, rows = meta["cols"], meta["rows"]
        assert im.size == (cols * fw, rows * fh), f"{name}: bad size {im.size}"
        px = im.load()
        for r in range(rows):
            for c in range(cols):
                x0, y0 = c * fw, r * fh
                x1, y1 = x0 + fw - 1, y0 + fh - 1
                for cx, cy in ((x0, y0), (x1, y0), (x0, y1), (x1, y1)):
                    assert px[cx, cy][3] == 0, f"{name} r{r} c{c} corner ({cx},{cy}) not transparent: {px[cx, cy]}"
                cell = im.crop((x0, y0, x0 + fw, y0 + fh))
                bb = cell.getchannel("A").point(lambda a: 255 if a > 24 else 0).getbbox()
                assert bb is not None, f"{name} r{r} c{c} is empty"
                # Bottom-center foot baseline check (pad_bottom = 4)
                assert abs((fh - 4) - bb[3]) <= 4, f"{name} r{r} c{c} foot misaligned: bb={bb} fh={fh}"
        print(f"OK sprite: {name} {im.size} ({fw}x{fh} x {cols}x{rows})")

    # 2. Validate 17 tiles
    assert len(manifest["tiles"]) == 17, f"Expected 17 tiles, got {len(manifest['tiles'])}"
    for name, meta in manifest["tiles"].items():
        p = PUB / meta["src"].replace("assets/", "", 1)
        pw = WEB / meta["src"].replace("assets/", "", 1)
        assert p.exists() and pw.exists(), f"Missing tile {name}"
        im = Image.open(p).convert("RGBA")
        # Ground tiles fill edge-to-edge on bottom; floating/props must have transparent top corners
        if name not in ("ground_fill", "ground_mid"):
            assert im.getpixel((0, 0))[3] == 0 or im.getpixel((im.width - 1, 0))[3] == 0, f"Tile {name} top corners opaque"
        print(f"OK tile: {name} {im.size}")

    # 3. Validate 3 parallax layers
    assert len(manifest["bg"]) == 3
    for key in ("sky", "city", "hills"):
        meta = manifest["bg"][key]
        p = PUB / meta["src"].replace("assets/", "", 1)
        pw = WEB / meta["src"].replace("assets/", "", 1)
        assert p.exists() and pw.exists(), f"Missing bg {key}"
        im = Image.open(p).convert("RGBA")
        if key in ("city", "hills"):
            top_trans = sum(1 for x in range(im.width) if im.getpixel((x, 0))[3] == 0) / im.width
            bot_opaque = sum(1 for x in range(im.width) if im.getpixel((x, im.height - 1))[3] >= 240) / im.width
            assert top_trans > 0.70, f"bg_{key} top transparency too low: {top_trans:.2f}"
            assert bot_opaque > 0.85, f"bg_{key} bottom opacity too low: {bot_opaque:.2f}"
            print(f"OK bg: {key} {im.size} top_trans={top_trans:.2f} bot_opaque={bot_opaque:.2f}")
        else:
            print(f"OK bg: {key} {im.size}")

    print("ASSETS_VALIDATION_OK")


if __name__ == "__main__":
    main()
