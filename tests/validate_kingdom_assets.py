#!/usr/bin/env python3
"""Validates generated Kingdom Hi-Bit Pixel Art PNGs against manifest.json."""

import json
import sys
from pathlib import Path
from PIL import Image

ROOT = Path(__file__).resolve().parent.parent
KINGDOM_DIR = ROOT / "web" / "assets" / "kingdom"
MAX_TOTAL_BYTES = 6 * 1024 * 1024


def check_corners_transparent(img, label):
    w, h = img.size
    px = img.load()
    for cx, cy in [(0, 0), (w - 1, 0), (0, h - 1), (w - 1, h - 1)]:
        assert px[cx, cy][3] == 0, f"{label}: corner ({cx},{cy}) is not transparent (alpha={px[cx, cy][3]})"


def cell_stats(img, x0, y0, cw, ch):
    px = img.load()
    opaque = 0
    max_y = -1
    for y in range(ch):
        for x in range(cw):
            if px[x0 + x, y0 + y][3] > 20:
                opaque += 1
                if y > max_y:
                    max_y = y
    return opaque / (cw * ch), (ch - 1 - max_y) if max_y >= 0 else ch


def main():
    manifest_path = KINGDOM_DIR / "manifest.json"
    assert manifest_path.exists(), "manifest.json missing"
    manifest = json.loads(manifest_path.read_text(encoding="utf-8"))

    total_bytes = 0
    for name, spec in manifest["sprites"].items():
        path = KINGDOM_DIR / spec["file"]
        assert path.exists(), f"missing sprite {path}"
        total_bytes += path.stat().st_size
        im = Image.open(path).convert("RGBA")
        fw, fh = spec["frameW"], spec["frameH"]
        cols, rows = spec["cols"], spec["rows"]
        assert im.size == (cols * fw, rows * fh), f"{name}: size mismatch {im.size}"
        check_corners_transparent(im, name)
        for r in range(rows):
            for c in range(cols):
                ratio, bottom_gap = cell_stats(im, c * fw, r * fh, fw, fh)
                assert ratio > 0.03, f"{name}[{r},{c}]: nearly empty (ratio={ratio:.4f})"
                assert bottom_gap <= 6, f"{name}[{r},{c}]: not bottom-aligned (gap={bottom_gap}px)"

    for name, spec in manifest["props"].items():
        path = KINGDOM_DIR / spec["file"]
        assert path.exists(), f"missing prop {path}"
        total_bytes += path.stat().st_size
        im = Image.open(path).convert("RGBA")
        assert im.size == (spec["w"], spec["h"]), f"{name}: size mismatch {im.size}"
        if name not in ("ground_tile", "ledge_tile"):
            check_corners_transparent(im, name)
            ratio, bottom_gap = cell_stats(im, 0, 0, spec["w"], spec["h"])
            assert ratio > 0.03, f"{name}: nearly empty ({ratio:.4f})"
            assert bottom_gap <= 6, f"{name}: not bottom-aligned ({bottom_gap}px)"

    assert total_bytes <= MAX_TOTAL_BYTES, f"total PNG size {total_bytes} exceeds 6MB budget"
    print(f"KINGDOM_ASSETS_OK ({len(manifest['sprites'])} sprites, {len(manifest['props'])} props, {total_bytes / (1024 * 1024):.2f} MB)")


if __name__ == "__main__":
    main()
