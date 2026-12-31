#!/usr/bin/env python3
"""
Idempotent 2K asset slicing & cleaning pipeline for Caminho do Deserto.
Reads assets/raw/ and emits clean transparent PNGs + manifest.json into public/assets/
and mirrors them into web/assets/ (Vercel outputDirectory).

Rules:
- Border BFS flood-fill ONLY (never global white removal) so eyes, teeth, and white tunics stay intact.
- 1px anti-aliasing fringe decontamination along the foreground/background boundary.
- Uniform-scale bottom-center alignment per character sheet.
"""

from collections import deque
import json
import os
import shutil
import sys
from pathlib import Path
from PIL import Image, ImageDraw, ImageFilter

ROOT = Path(__file__).resolve().parent.parent
RAW_DIR = ROOT / "assets" / "raw"
OUT_PUBLIC = ROOT / "public" / "assets"
OUT_WEB = ROOT / "web" / "assets"


def ensure_dirs(base: Path) -> None:
    (base / "sprites").mkdir(parents=True, exist_ok=True)
    (base / "tiles").mkdir(parents=True, exist_ok=True)
    (base / "bg").mkdir(parents=True, exist_ok=True)


def is_near_white(r: int, g: int, b: int, tol: int = 32, max_chroma: int = 28) -> bool:
    mn = min(r, g, b)
    mx = max(r, g, b)
    return (255 - mn) <= tol and (mx - mn) <= max_chroma


def flood_fill_white_border(
    im_rgb: Image.Image,
    tol: int = 32,
    max_chroma: int = 28,
    seed_bottom: bool = True,
    aa_pass: bool = True,
) -> Image.Image:
    """BFS flood-fill from image edges removing near-white background with 1px AA decontamination."""
    rgba = im_rgb.convert("RGBA")
    w, h = rgba.size
    data = bytearray(rgba.tobytes())
    visited = bytearray(w * h)
    q = deque()

    def try_seed(x: int, y: int) -> None:
        idx = y * w + x
        if visited[idx]:
            return
        o = idx * 4
        if is_near_white(data[o], data[o + 1], data[o + 2], tol, max_chroma):
            visited[idx] = 1
            q.append(idx)

    for x in range(w):
        try_seed(x, 0)
        if seed_bottom:
            try_seed(x, h - 1)
    for y in range(h):
        try_seed(0, y)
        try_seed(w - 1, y)

    while q:
        idx = q.popleft()
        o = idx * 4
        data[o + 3] = 0
        x = idx % w
        y = idx // w
        if x > 0:
            n = idx - 1
            if not visited[n]:
                no = n * 4
                if is_near_white(data[no], data[no + 1], data[no + 2], tol, max_chroma):
                    visited[n] = 1
                    q.append(n)
        if x + 1 < w:
            n = idx + 1
            if not visited[n]:
                no = n * 4
                if is_near_white(data[no], data[no + 1], data[no + 2], tol, max_chroma):
                    visited[n] = 1
                    q.append(n)
        if y > 0:
            n = idx - w
            if not visited[n]:
                no = n * 4
                if is_near_white(data[no], data[no + 1], data[no + 2], tol, max_chroma):
                    visited[n] = 1
                    q.append(n)
        if y + 1 < h:
            n = idx + w
            if not visited[n]:
                no = n * 4
                if is_near_white(data[no], data[no + 1], data[no + 2], tol, max_chroma):
                    visited[n] = 1
                    q.append(n)

    if aa_pass:
        # Soften & decontaminate 1px near-white fringe touching transparent background
        fringe = []
        for y in range(h):
            row_off = y * w
            for x in range(w):
                idx = row_off + x
                if visited[idx]:
                    continue
                o = idx * 4
                r, g, b = data[o], data[o + 1], data[o + 2]
                mn = min(r, g, b)
                mx = max(r, g, b)
                if mn >= 188 and (mx - mn) <= 42:
                    if (
                        (x > 0 and visited[idx - 1])
                        or (x + 1 < w and visited[idx + 1])
                        or (y > 0 and visited[idx - w])
                        or (y + 1 < h and visited[idx + w])
                    ):
                        fringe.append(idx)
        for idx in fringe:
            o = idx * 4
            r, g, b = data[o], data[o + 1], data[o + 2]
            avg = (r + g + b) / 3.0
            # Higher brightness near edge -> lower alpha
            a = int(max(0, min(255, (248.0 - avg) / 56.0 * 255.0)))
            data[o + 3] = a
            if a > 12:
                # Subtle un-multiply against white to kill white halo
                af = a / 255.0
                for c in range(3):
                    val = (data[o + c] - 255.0 * (1.0 - af)) / af
                    data[o + c] = int(max(0, min(255, val)))

    return Image.frombytes("RGBA", (w, h), bytes(data))


def cluster_indices(indices: list[int], max_gap: int = 5) -> list[int]:
    if not indices:
        return []
    clusters = [[indices[0], indices[0]]]
    for v in indices[1:]:
        if v <= clusters[-1][1] + max_gap:
            clusters[-1][1] = v
        else:
            clusters.append([v, v])
    return [(a + b) // 2 for a, b in clusters]


def detect_line_centers(im: Image.Image, axis: str, min_y: int, max_y: int, min_x: int, max_x: int, ratio: float = 0.72, gray_thresh: int = 240) -> list[int]:
    """Detects continuous thin gray grid lines across [min_x..max_x] or [min_y..max_y]."""
    px = im.load()
    found = []
    if axis == "h":
        span = max(1, (max_x - min_x) // 4)
        for y in range(min_y, max_y):
            hits = 0
            for x in range(min_x, max_x, 4):
                r, g, b = px[x, y]
                if max(r, g, b) < gray_thresh:
                    hits += 1
            if hits > span * ratio:
                found.append(y)
    else:
        span = max(1, (max_y - min_y) // 4)
        for x in range(min_x, max_x):
            hits = 0
            for y in range(min_y, max_y, 4):
                r, g, b = px[x, y]
                if max(r, g, b) < gray_thresh:
                    hits += 1
            if hits > span * ratio:
                found.append(x)
    return cluster_indices(found, max_gap=6)


def alpha_bbox(im: Image.Image, thresh: int = 24):
    w, h = im.size
    alpha = im.getchannel("A")
    mask = alpha.point(lambda a: 255 if a > thresh else 0)
    return mask.getbbox()


def align_bottom_center_sheet(
    rows_cells: list[list[Image.Image]],
    target_w: int,
    target_h: int,
    pad_x: int = 6,
    pad_top: int = 6,
    pad_bottom: int = 4,
) -> Image.Image:
    """Packs rows x 6 RGBA cells into a clean spritesheet with uniform scale & bottom-center feet."""
    n_rows = len(rows_cells)
    n_cols = len(rows_cells[0])

    # Compute tight bbox per cell and max content dimensions across the whole character
    bboxes = []
    max_cw = 1
    max_ch = 1
    for r in range(n_rows):
        row_b = []
        for c in range(n_cols):
            bb = alpha_bbox(rows_cells[r][c], thresh=24)
            row_b.append(bb)
            if bb:
                max_cw = max(max_cw, bb[2] - bb[0])
                max_ch = max(max_ch, bb[3] - bb[1])
        bboxes.append(row_b)

    avail_w = target_w - pad_x * 2
    avail_h = target_h - pad_top - pad_bottom
    scale = min(avail_w / max_cw, avail_h / max_ch)

    sheet = Image.new("RGBA", (n_cols * target_w, n_rows * target_h), (0, 0, 0, 0))
    for r in range(n_rows):
        for c in range(n_cols):
            bb = bboxes[r][c]
            if not bb:
                continue
            cropped = rows_cells[r][c].crop(bb)
            sw = max(1, int(round(cropped.width * scale)))
            sh = max(1, int(round(cropped.height * scale)))
            resized = cropped.resize((sw, sh), Image.Resampling.LANCZOS)
            dx = c * target_w + (target_w - sw) // 2
            dy = r * target_h + (target_h - pad_bottom - sh)
            sheet.paste(resized, (dx, dy), resized)
    return sheet


def slice_format_b(name: str, raw_path: Path, target_size: int, anim_names: list[str], fps_list: list[int], out_dir: Path) -> dict:
    """Slices a 6x6 sprite sheet with a left label column into clean bottom-center frames."""
    im = Image.open(raw_path).convert("RGB")
    w, h = im.size

    h_lines = detect_line_centers(im, "h", 10, h - 10, 10, w - 10, ratio=0.72, gray_thresh=240)
    # Expect 7 horizontal grid lines (outer top + 5 interior + outer bottom)
    if len(h_lines) >= 7:
        # Pick the 7 best spaced from first to last
        y0, y1 = h_lines[0], h_lines[-1]
        if len(h_lines) == 7:
            ys = h_lines
        else:
            step = (y1 - y0) / 6.0
            ys = [int(round(y0 + i * step)) for i in range(7)]
    else:
        ys = [int(round(29 + i * ((h - 58) / 6.0))) for i in range(7)]

    # Vertical lines: ignore left label column (~10-16% of width)
    v_lines = detect_line_centers(im, "v", ys[0] + 8, ys[-1] - 8, 10, w - 10, ratio=0.75, gray_thresh=240)
    # Find the label divider line around 8%..18% of width
    div_candidates = [x for x in v_lines if int(w * 0.08) <= x <= int(w * 0.18)]
    x_start = div_candidates[0] if div_candidates else 203
    right_candidates = [x for x in v_lines if x >= int(w * 0.94)]
    x_end = right_candidates[-1] if right_candidates else (w - 39)
    # Cleanly pick 7 vertical bounds spanning [x_start..x_end]
    interior = [x for x in v_lines if x_start <= x <= x_end]
    if len(interior) == 7:
        xs = interior
    else:
        # Snap evenly across 6 equal columns from x_start..x_end
        step_x = (x_end - x_start) / 6.0
        xs = [int(round(x_start + i * step_x)) for i in range(7)]

    inset = 5
    rows_cells = []
    for r in range(6):
        row = []
        for c in range(6):
            cx0 = xs[c] + inset
            cy0 = ys[r] + inset
            cx1 = xs[c + 1] - inset
            cy1 = ys[r + 1] - inset
            cell = im.crop((cx0, cy0, cx1, cy1))
            clean = flood_fill_white_border(cell, tol=32, max_chroma=28, seed_bottom=True, aa_pass=True)
            row.append(clean)
        rows_cells.append(row)

    sheet = align_bottom_center_sheet(rows_cells, target_size, target_size)
    out_file = out_dir / "sprites" / f"{name}.png"
    sheet.save(out_file, "PNG", optimize=True)

    anims = {}
    for idx, aname in enumerate(anim_names):
        anims[aname] = {
            "row": idx,
            "frames": 6,
            "fps": fps_list[idx],
            "loop": aname not in ("defeat", "hurt_defeat", "kneel_defeat"),
        }

    return {
        "src": f"assets/sprites/{name}.png",
        "width": sheet.width,
        "height": sheet.height,
        "frameWidth": target_size,
        "frameHeight": target_size,
        "cols": 6,
        "rows": 6,
        "pivot": {"x": 0.5, "y": 1.0},
        "animations": anims,
        "gridDetected": {"xs": xs, "ys": ys},
    }


def slice_format_a_row(raw_path: Path) -> list[Image.Image]:
    """Slices a 1x6 high-res strip (banner on top, FRAME 1..6 below) with 6px inset."""
    im = Image.open(raw_path).convert("RGB")
    w, h = im.size

    h_lines = detect_line_centers(im, "h", int(h * 0.22), int(h * 0.92), 20, w - 20, ratio=0.80, gray_thresh=240)
    # Outer top and outer bottom of the 1x6 grid box
    top_cand = [y for y in h_lines if int(h * 0.24) <= y <= int(h * 0.48)]
    bot_cand = [y for y in h_lines if int(h * 0.72) <= y <= int(h * 0.92)]
    y0 = top_cand[0] if top_cand else int(h * 0.31)
    y1 = bot_cand[-1] if bot_cand else int(h * 0.82)

    v_lines = detect_line_centers(im, "v", y0 + 12, y1 - 12, 10, w - 10, ratio=0.75, gray_thresh=240)
    if len(v_lines) == 7:
        xs = v_lines
    else:
        x_left = v_lines[0] if v_lines else 40
        x_right = v_lines[-1] if v_lines else (w - 40)
        step = (x_right - x_left) / 6.0
        xs = [int(round(x_left + i * step)) for i in range(7)]

    inset = 6
    cells = []
    for c in range(6):
        cell = im.crop((xs[c] + inset, y0 + inset, xs[c + 1] - inset, y1 - inset))
        clean = flood_fill_white_border(cell, tol=32, max_chroma=28, seed_bottom=True, aa_pass=True)
        cells.append(clean)
    return cells


def synthesize_attack_row(base_cells: list[Image.Image]) -> list[Image.Image]:
    """Synthesizes a crisp golden sling-whirl overlay when david_donkey_attack.png is absent."""
    out = []
    for i, cell in enumerate(base_cells):
        frame = cell.copy()
        draw = ImageDraw.Draw(frame, "RGBA")
        w, h = frame.size
        cx = int(w * 0.56)
        cy = int(h * 0.33)
        rx = int(w * 0.24)
        ry = int(h * 0.14)
        start_ang = (i * 60) % 360
        draw.arc([cx - rx, cy - ry, cx + rx, cy + ry], start=start_ang, end=start_ang + 200, fill=(255, 228, 128, 225), width=6)
        draw.arc([cx - rx + 6, cy - ry + 6, cx + rx - 6, cy + ry - 6], start=start_ang + 25, end=start_ang + 180, fill=(255, 250, 220, 200), width=3)
        out.append(frame)
    return out


def synthesize_hurt_row(base_cells: list[Image.Image]) -> list[Image.Image]:
    """Synthesizes a gentle recoil/flash fallback row when david_donkey_hurt.png is absent."""
    out = []
    for i, cell in enumerate(base_cells):
        angle = 7 if i % 2 == 0 else -4
        rotated = cell.rotate(angle, resample=Image.Resampling.BICUBIC, expand=False)
        if i in (0, 2, 4):
            r, g, b, a = rotated.split()
            r = r.point(lambda v: min(255, int(v * 1.15 + 24)))
            g = g.point(lambda v: int(v * 0.85))
            b = b.point(lambda v: int(v * 0.80))
            rotated = Image.merge("RGBA", (r, g, b, a))
        out.append(rotated)
    return out


def build_david_donkey_sheet(out_dir: Path) -> dict:
    row_specs = [
        ("idle", "david_donkey_idle.png", 7, True),
        ("walk", "david_donkey_walk.png", 10, True),
        ("gallop", "david_donkey_gallop.png", 13, True),
        ("jump", "david_donkey_jump.png", 10, False),
        ("attack", "david_donkey_attack.png", 12, False),
        ("hurt", "david_donkey_hurt.png", 10, False),
    ]

    rows_cells = []
    cache = {}
    synthesized = []
    for anim, fname, _, _ in row_specs:
        fpath = RAW_DIR / fname
        if fpath.exists():
            cells = slice_format_a_row(fpath)
            cache[anim] = cells
            rows_cells.append(cells)
        elif anim == "attack":
            synthesized.append("attack")
            src_cells = cache.get("gallop") or cache.get("walk")
            rows_cells.append(synthesize_attack_row(src_cells))
        elif anim == "hurt":
            synthesized.append("hurt")
            src_cells = cache.get("jump") or cache.get("idle")
            rows_cells.append(synthesize_hurt_row(src_cells))
        else:
            raise FileNotFoundError(f"Missing required Format A sheet: {fpath}")

    sheet = align_bottom_center_sheet(rows_cells, 256, 256)
    out_file = out_dir / "sprites" / "david_donkey.png"
    sheet.save(out_file, "PNG", optimize=True)

    anims = {}
    for idx, (anim, _, fps, loop) in enumerate(row_specs):
        info = {"row": idx, "frames": 6, "fps": fps, "loop": loop}
        if anim in synthesized:
            info["synthesized"] = True
        anims[anim] = info

    return {
        "src": "assets/sprites/david_donkey.png",
        "width": sheet.width,
        "height": sheet.height,
        "frameWidth": 256,
        "frameHeight": 256,
        "cols": 6,
        "rows": 6,
        "pivot": {"x": 0.5, "y": 1.0},
        "animations": anims,
        "synthesizedRows": synthesized,
    }


def slice_tileset(out_dir: Path) -> dict:
    """Extracts 17 transparent props/tiles from tileset.png via connected components."""
    im = Image.open(RAW_DIR / "tileset.png").convert("RGB")
    clean = flood_fill_white_border(im, tol=30, max_chroma=30, seed_bottom=True, aa_pass=True)
    w, h = clean.size

    # Build foreground mask and dilate so detached pebbles & pickup sparkles stay attached
    alpha = clean.getchannel("A")
    fg = alpha.point(lambda a: 255 if a > 18 else 0)
    dilated = fg.filter(ImageFilter.MaxFilter(19))
    # Downsample 4x for super-fast connected components
    sw, sh = w // 4, h // 4
    small = dilated.resize((sw, sh), Image.Resampling.NEAREST)
    spx = small.tobytes()

    labels = [-1] * (sw * sh)
    comps = []
    for y in range(sh):
        row = y * sw
        for x in range(sw):
            idx = row + x
            if spx[idx] == 0 or labels[idx] != -1:
                continue
            cid = len(comps)
            labels[idx] = cid
            q = deque([idx])
            x0, y0, x1, y1, count = x, y, x, y, 0
            while q:
                cur = q.popleft()
                cy = cur // sw
                cx = cur % sw
                count += 1
                if cx < x0: x0 = cx
                if cx > x1: x1 = cx
                if cy < y0: y0 = cy
                if cy > y1: y1 = cy
                if cx > 0 and spx[cur - 1] and labels[cur - 1] == -1:
                    labels[cur - 1] = cid; q.append(cur - 1)
                if cx + 1 < sw and spx[cur + 1] and labels[cur + 1] == -1:
                    labels[cur + 1] = cid; q.append(cur + 1)
                if cy > 0 and spx[cur - sw] and labels[cur - sw] == -1:
                    labels[cur - sw] = cid; q.append(cur - sw)
                if cy + 1 < sh and spx[cur + sw] and labels[cur + sw] == -1:
                    labels[cur + sw] = cid; q.append(cur + sw)
            if count >= 40:
                comps.append((x0 * 4, y0 * 4, (x1 + 1) * 4, (y1 + 1) * 4))

    # Cluster into 3 rows by vertical center
    comps.sort(key=lambda b: (b[1] + b[3]) / 2)
    rows = []
    for b in comps:
        cy = (b[1] + b[3]) / 2
        if not rows or abs(cy - rows[-1]["cy"]) > 160:
            rows.append({"cy": cy, "items": [b]})
        else:
            rows[-1]["items"].append(b)
            rows[-1]["cy"] = sum((it[1] + it[3]) / 2 for it in rows[-1]["items"]) / len(rows[-1]["items"])

    expected_names = [
        ["ground_left", "ground_mid", "ground_right", "ground_fill", "plat_small", "plat_wide"],
        ["olive_tree_1", "olive_tree_2", "wall_left", "wall_right", "spikes", "altar_lit"],
        ["pickup_water", "pickup_stone", "pickup_shield", "tent_israel", "tent_philistine"],
    ]

    catalog = {}
    for ri, rdata in enumerate(rows):
        items = sorted(rdata["items"], key=lambda b: b[0])
        names = expected_names[ri] if ri < len(expected_names) else []
        for ci, bbox in enumerate(items):
            if ci >= len(names):
                continue
            name = names[ci]
            # Crop with small margin, then trim strictly to real alpha > 12 inside the crop
            px0 = max(0, bbox[0] - 2)
            py0 = max(0, bbox[1] - 2)
            px1 = min(w, bbox[2] + 2)
            py1 = min(h, bbox[3] + 2)
            # Erase any pixel from another row/neighbor only by masking against the exact component box
            piece = clean.crop((px0, py0, px1, py1))
            tbb = alpha_bbox(piece, thresh=10)
            if tbb:
                piece = piece.crop(tbb)
            out_file = out_dir / "tiles" / f"{name}.png"
            piece.save(out_file, "PNG", optimize=True)
            catalog[name] = {
                "src": f"assets/tiles/{name}.png",
                "width": piece.width,
                "height": piece.height,
            }

    if len(catalog) != 17:
        print(f"WARNING: expected 17 tiles, got {len(catalog)}: {list(catalog.keys())}", file=sys.stderr)
    return catalog


def remove_golden_sky_top_down(im_rgb: Image.Image) -> Image.Image:
    """Removes bright warm sunset sky above the distant mountain & walled-city silhouette."""
    rgba = im_rgb.convert("RGBA")
    w, h = rgba.size
    data = bytearray(rgba.tobytes())
    visited = bytearray(w * h)
    q = deque()

    def is_sky_pixel(r: int, g: int, b: int) -> bool:
        return r >= 220 and g >= 175 and b >= 115 and r >= g and (r - b) <= 125

    def can_step(pr: int, pg: int, pb: int, r: int, g: int, b: int) -> bool:
        if not is_sky_pixel(r, g, b):
            return False
        diff = abs(r - pr) + abs(g - pg) + abs(b - pb)
        return diff <= 26

    for x in range(w):
        o = x * 4
        if is_sky_pixel(data[o], data[o + 1], data[o + 2]):
            visited[x] = 1
            q.append(x)

    while q:
        idx = q.popleft()
        o = idx * 4
        pr, pg, pb = data[o], data[o + 1], data[o + 2]
        data[o + 3] = 0
        x = idx % w
        y = idx // w
        if x > 0 and not visited[idx - 1]:
            no = (idx - 1) * 4
            if can_step(pr, pg, pb, data[no], data[no + 1], data[no + 2]):
                visited[idx - 1] = 1
                q.append(idx - 1)
        if x + 1 < w and not visited[idx + 1]:
            no = (idx + 1) * 4
            if can_step(pr, pg, pb, data[no], data[no + 1], data[no + 2]):
                visited[idx + 1] = 1
                q.append(idx + 1)
        if y > 0 and not visited[idx - w]:
            no = (idx - w) * 4
            if can_step(pr, pg, pb, data[no], data[no + 1], data[no + 2]):
                visited[idx - w] = 1
                q.append(idx - w)
        if y + 1 < h and not visited[idx + w]:
            no = (idx + w) * 4
            if can_step(pr, pg, pb, data[no], data[no + 1], data[no + 2]):
                visited[idx + w] = 1
                q.append(idx + w)

    # 1px soft feather along the mountain/city roofline
    for y in range(1, h - 1):
        row = y * w
        for x in range(1, w - 1):
            idx = row + x
            if visited[idx]:
                continue
            if visited[idx - w] or visited[idx - 1] or visited[idx + 1]:
                o = idx * 4
                r, g, b = data[o], data[o + 1], data[o + 2]
                if r >= 180 and g >= 145:
                    data[o + 3] = 165

    return Image.frombytes("RGBA", (w, h), bytes(data))


def slice_parallax(out_dir: Path) -> dict:
    """Slices parallax.png into bg_sky.png, bg_city.png, and bg_hills.png with clean transparent horizons."""
    im = Image.open(RAW_DIR / "parallax.png").convert("RGB")
    w, h = im.size
    px = im.load()

    # Horizontal bounds (trim outer white margins)
    x0 = 0
    while x0 < w and all(min(px[x0, y]) >= 245 for y in range(60, h - 60, 12)):
        x0 += 1
    x1 = w - 1
    while x1 > x0 and all(min(px[x1, y]) >= 245 for y in range(60, h - 60, 12)):
        x1 -= 1

    # Find vertical bands using wide-row density first
    bands = []
    in_band = False
    start = 0
    for y in range(h):
        nonwhite = sum(1 for x in range(x0 + 10, x1 - 10, 8) if min(px[x, y]) < 245)
        active = nonwhite > ((x1 - x0) // 8) * 0.45
        if active and not in_band:
            start = y
            in_band = True
        elif not active and in_band:
            if y - start > 80:
                bands.append((start, y - 1))
            in_band = False
    if in_band and h - start > 80:
        bands.append((start, h - 1))

    # Band 0: Sky
    sky_y0, sky_y1 = bands[0]
    sky = im.crop((x0 + 2, sky_y0 + 2, x1 - 1, sky_y1 - 1)).convert("RGBA")

    # Band 1: Distant mountains + ancient city
    city_y0, city_y1 = bands[1]
    city_raw = im.crop((x0 + 2, city_y0 + 2, x1 - 1, city_y1 - 1))
    city = remove_golden_sky_top_down(city_raw)

    # Band 2: Start right after Band 1 at the VERY FIRST row containing ANY non-white pixel (preserves olive treetops!)
    hills_y0 = city_y1 + 10
    while hills_y0 < bands[2][0]:
        has_ink = any(min(px[x, hills_y0]) < 238 for x in range(x0 + 4, x1 - 4, 2))
        if has_ink:
            break
        hills_y0 += 1
    hills_y0 = max(city_y1 + 6, hills_y0 - 4)
    hills_y1 = bands[2][1]
    hills_raw = im.crop((x0 + 2, hills_y0, x1 - 1, hills_y1 - 1))
    hills = flood_fill_white_border(hills_raw, tol=34, max_chroma=30, seed_bottom=False, aa_pass=True)

    out_files = {
        "sky": (sky, "bg_sky.png", 0.1),
        "city": (city, "bg_city.png", 0.3),
        "hills": (hills, "bg_hills.png", 0.6),
    }
    catalog = {}
    for key, (img, fname, factor) in out_files.items():
        img.save(out_dir / "bg" / fname, "PNG", optimize=True)
        catalog[key] = {
            "src": f"assets/bg/{fname}",
            "width": img.width,
            "height": img.height,
            "speed": factor,
        }
    return catalog


def mirror_directory(src: Path, dst: Path) -> None:
    if dst.exists():
        shutil.rmtree(dst)
    shutil.copytree(src, dst)


def main() -> None:
    if not RAW_DIR.exists():
        raise SystemExit(f"Missing raw assets directory: {RAW_DIR}")

    ensure_dirs(OUT_PUBLIC)
    sprites = {}

    print("==> Slicing Format A: david_donkey (1x6 -> 256x256 unified 6x6)...")
    sprites["david_donkey"] = build_david_donkey_sheet(OUT_PUBLIC)

    format_b_specs = [
        ("david_foot", 160, ["idle", "run", "jump", "sling_attack", "special_slash", "hurt_defeat"], [7, 12, 10, 12, 13, 9]),
        ("donkey_alone", 192, ["idle", "grazing", "walk", "gallop", "jump", "hurt"], [6, 5, 9, 12, 10, 9]),
        ("spearman", 160, ["idle", "walk", "jump", "spear_attack", "hurt", "defeat"], [6, 9, 10, 12, 9, 8]),
        ("shield_guard", 160, ["idle", "walk", "shield_block", "attack", "hurt", "defeat"], [6, 8, 8, 12, 9, 8]),
        ("archer", 160, ["idle", "walk", "jump", "aim_shoot", "hurt", "defeat"], [6, 9, 10, 11, 9, 8]),
        ("bear", 192, ["idle", "run", "leap", "claw_attack", "hurt", "defeat"], [6, 10, 10, 12, 9, 8]),
        ("lion", 192, ["idle", "run", "pounce", "roar_bite", "hurt", "defeat"], [7, 12, 11, 12, 9, 8]),
        ("goliath", 256, ["idle_walk", "spear_throw", "shield_slam", "charge", "hurt_stun", "kneel_defeat"], [7, 11, 11, 12, 9, 8]),
    ]
    for name, size, anims, fps in format_b_specs:
        print(f"==> Slicing Format B: {name} ({size}x{size})...")
        sprites[name] = slice_format_b(name, RAW_DIR / f"{name}.png", size, anims, fps, OUT_PUBLIC)

    print("==> Slicing Format C: tileset.png (17 connected components)...")
    tiles = slice_tileset(OUT_PUBLIC)

    print("==> Slicing Format D: parallax.png (3 layers)...")
    bg = slice_parallax(OUT_PUBLIC)

    manifest = {
        "version": "1.0.0",
        "generatedBy": "scripts/slice_assets.py",
        "sprites": sprites,
        "tiles": tiles,
        "bg": bg,
    }
    manifest_path = OUT_PUBLIC / "manifest.json"
    manifest_path.write_text(json.dumps(manifest, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")

    print("==> Mirroring public/assets/ -> web/assets/ for Vercel outputDirectory...")
    mirror_directory(OUT_PUBLIC, OUT_WEB)
    print(f"DONE: {len(sprites)} sprite sheets, {len(tiles)} tiles, {len(bg)} parallax layers.")


if __name__ == "__main__":
    main()
