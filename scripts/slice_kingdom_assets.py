#!/usr/bin/env python3
"""
Idempotent Hi-Bit Pixel Art slicer & cleaner for Kingdom: Two Crowns HD-2D assets.
Reads assets/kingdom_raw/*.jpg -> outputs transparent bottom-center PNGs in
web/assets/kingdom/ and mirrors to public/assets/kingdom/, plus manifest.json
and a dark-background inspection contact sheet.
"""

import json
import math
import os
import shutil
from collections import deque
from pathlib import Path
from PIL import Image, ImageDraw

ROOT = Path(__file__).resolve().parent.parent
RAW_DIR = ROOT / "assets" / "kingdom_raw"
OUT_WEB = ROOT / "web" / "assets" / "kingdom"
OUT_PUBLIC = ROOT / "public" / "assets" / "kingdom"
SCRATCH_DIR = ROOT / "scratch"


def is_bg_pixel(r, g, b, bg_r, bg_g, bg_b, tol=42, protect_warm_glow=False):
    # Protect warm orange/golden glow pixels (fire halo, anointed slash arcs)
    if protect_warm_glow and (r - b) >= 24 and r >= 180:
        return False
    dr = r - bg_r
    dg = g - bg_g
    db = b - bg_b
    dist = math.sqrt(dr * dr + dg * dg + db * db)
    if dist <= tol:
        return True
    # Also catch neutral very-bright JPEG white/grey compression noise connected to background
    lum = (r + g + b) / 3.0
    sat = max(r, g, b) - min(r, g, b)
    if lum >= 232 and sat <= 20:
        return True
    return False


def remove_background_floodfill(img, tol=42, protect_warm_glow=False, decon_passes=1, clear_enclosed_white=False):
    """Flood-fill BFS strictly from image borders + gentle exterior halo cleanup."""
    rgba = img.convert("RGBA")
    w, h = rgba.size
    px = rgba.load()

    # Sample average background color from the 4 corners
    corners = [px[1, 1], px[w - 2, 1], px[1, h - 2], px[w - 2, h - 2]]
    bg_r = sum(c[0] for c in corners) / 4.0
    bg_g = sum(c[1] for c in corners) / 4.0
    bg_b = sum(c[2] for c in corners) / 4.0

    visited = bytearray(w * h)
    q = deque()

    def try_seed(x, y):
        idx = y * w + x
        if visited[idx]:
            return
        r, g, b, _ = px[x, y]
        if is_bg_pixel(r, g, b, bg_r, bg_g, bg_b, tol, protect_warm_glow):
            visited[idx] = 1
            q.append((x, y))

    for x in range(w):
        try_seed(x, 0)
        try_seed(x, h - 1)
    for y in range(h):
        try_seed(0, y)
        try_seed(w - 1, y)

    while q:
        x, y = q.popleft()
        r, g, b, _ = px[x, y]
        px[x, y] = (r, g, b, 0)
        if x > 0:
            try_seed(x - 1, y)
        if x + 1 < w:
            try_seed(x + 1, y)
        if y > 0:
            try_seed(x, y - 1)
        if y + 1 < h:
            try_seed(x, y + 1)

    # Clear pure neutral paper-white loops enclosed by bowstrings/reeds/branches (never touches cream tunics or warm flame!)
    if clear_enclosed_white:
        for y in range(h):
            for x in range(w):
                r, g, b, a = px[x, y]
                if a > 0 and r >= 242 and g >= 242 and b >= 242 and (max(r, g, b) - min(r, g, b)) <= 8:
                    px[x, y] = (r, g, b, 0)

    # Run exterior fringe decontamination (pixels directly touching alpha==0)
    for _ in range(decon_passes):
        to_clear = []
        for y in range(1, h - 1):
            for x in range(1, w - 1):
                r, g, b, a = px[x, y]
                if a == 0:
                    continue
                if (
                    px[x - 1, y][3] == 0
                    or px[x + 1, y][3] == 0
                    or px[x, y - 1][3] == 0
                    or px[x, y + 1][3] == 0
                ):
                    lum = (r + g + b) / 3.0
                    sat = max(r, g, b) - min(r, g, b)
                    if protect_warm_glow and (r - b) >= 22 and r >= 175:
                        continue
                    if lum >= 206 and sat <= 34:
                        to_clear.append((x, y))
        for x, y in to_clear:
            r, g, b, _ = px[x, y]
            px[x, y] = (r, g, b, 0)

    return rgba


def row_ink_bands(rgba, expected_rows, min_height=24):
    w, h = rgba.size
    px = rgba.load()
    counts = [0] * h
    for y in range(h):
        c = 0
        for x in range(0, w, 2):
            if px[x, y][3] > 20:
                c += 1
        counts[y] = c

    bands = []
    in_band = False
    start = 0
    for y, c in enumerate(counts):
        if c >= 2 and not in_band:
            in_band = True
            start = y
        elif c < 2 and in_band:
            in_band = False
            if y - start >= min_height:
                bands.append((max(0, start - 2), min(h, y + 2)))
    if in_band and h - start >= min_height:
        bands.append((max(0, start - 2), h))

    if len(bands) == expected_rows:
        return bands

    # Fallback: find expected_rows - 1 minimum-density horizontal cuts near uniform divisions
    cuts = [0]
    for r in range(1, expected_rows):
        center = int(h * r / expected_rows)
        lo = max(cuts[-1] + 20, center - int(h * 0.12))
        hi = min(h - 20, center + int(h * 0.12))
        best_y = min(range(lo, hi), key=lambda y: counts[y])
        cuts.append(best_y)
    cuts.append(h)
    return [(cuts[i], cuts[i + 1]) for i in range(expected_rows)]


def col_valley_cuts(rgba, y0, y1, expected_cols):
    w, _ = rgba.size
    px = rgba.load()
    counts = [0] * w
    for x in range(w):
        c = 0
        for y in range(y0, y1, 2):
            if px[x, y][3] > 20:
                c += 1
        counts[x] = c

    # Find widest empty valley near each uniform k * w / expected_cols split
    cuts = [0]
    for k in range(1, expected_cols):
        target = int(w * k / expected_cols)
        search_half = int(w / (expected_cols * 2.5))
        lo = max(cuts[-1] + 20, target - search_half)
        hi = min(w - 20, target + search_half)
        min_val = min(counts[lo:hi])
        # Center of contiguous minimum run closest to target
        best_x = min(
            (x for x in range(lo, hi) if counts[x] == min_val),
            key=lambda x: abs(x - target),
        )
        cuts.append(best_x)
    cuts.append(w)
    return [(cuts[i], cuts[i + 1]) for i in range(expected_cols)]


def trim_alpha_bbox(img, threshold=20):
    w, h = img.size
    px = img.load()
    min_x, min_y = w, h
    max_x, max_y = -1, -1
    for y in range(h):
        for x in range(w):
            if px[x, y][3] > threshold:
                if x < min_x:
                    min_x = x
                if x > max_x:
                    max_x = x
                if y < min_y:
                    min_y = y
                if y > max_y:
                    max_y = y
    if max_x < min_x:
        return img
    return img.crop((min_x, min_y, max_x + 1, max_y + 1))


def fit_bottom_center(cell_img, out_w, out_h, target_max_h, pad_bottom=2, pad_side=4):
    cropped = trim_alpha_bbox(cell_img)
    cw, ch = cropped.size
    if cw <= 0 or ch <= 0:
        return Image.new("RGBA", (out_w, out_h), (0, 0, 0, 0))

    max_w = out_w - pad_side * 2
    scale = min(max_w / cw, target_max_h / ch)
    nw = max(1, int(round(cw * scale)))
    nh = max(1, int(round(ch * scale)))

    resized = cropped.resize((nw, nh), Image.Resampling.LANCZOS)
    # Crisp binary alpha for clean NearestFilter HD-2D edges without blur halos
    r_px = resized.load()
    for y in range(nh):
        for x in range(nw):
            r, g, b, a = r_px[x, y]
            r_px[x, y] = (r, g, b, 255 if a >= 115 else 0)

    canvas = Image.new("RGBA", (out_w, out_h), (0, 0, 0, 0))
    dest_x = (out_w - nw) // 2
    dest_y = out_h - pad_bottom - nh
    canvas.paste(resized, (dest_x, dest_y), resized)
    return canvas


def build_grid_sheet(rgba, rows_slice, cols, cell_w, cell_h, target_max_h, all_rows):
    sheet = Image.new("RGBA", (cols * cell_w, len(rows_slice) * cell_h), (0, 0, 0, 0))
    for out_r, src_r in enumerate(rows_slice):
        y0, y1 = all_rows[src_r]
        col_ranges = col_valley_cuts(rgba, y0, y1, cols)
        for c, (x0, x1) in enumerate(col_ranges):
            cell = rgba.crop((x0, y0, x1, y1))
            frame = fit_bottom_center(cell, cell_w, cell_h, target_max_h)
            sheet.paste(frame, (c * cell_w, out_r * cell_h))
    return sheet


def extract_uniform_strip(rgba, y0, y1, target_h):
    strip = trim_alpha_bbox(rgba.crop((0, y0, rgba.size[0], y1)))
    # Trim 14px off left/right edges to avoid corner border artifacts
    sw, sh = strip.size
    if sw > 40:
        strip = strip.crop((8, 0, sw - 8, sh))
        sw, sh = strip.size
    scale = target_h / max(1, sh)
    nw = max(1, int(round(sw * scale)))
    out = strip.resize((nw, target_h), Image.Resampling.LANCZOS)
    px = out.load()
    for y in range(target_h):
        for x in range(nw):
            r, g, b, a = px[x, y]
            px[x, y] = (r, g, b, 255 if a >= 115 else 0)
    return out


def save_both(img, rel_path):
    p_web = OUT_WEB / rel_path
    p_pub = OUT_PUBLIC / rel_path
    p_web.parent.mkdir(parents=True, exist_ok=True)
    p_pub.parent.mkdir(parents=True, exist_ok=True)
    img.save(p_web, optimize=True)
    shutil.copy2(p_web, p_pub)
    return p_web


def main():
    OUT_WEB.mkdir(parents=True, exist_ok=True)
    OUT_PUBLIC.mkdir(parents=True, exist_ok=True)
    SCRATCH_DIR.mkdir(parents=True, exist_ok=True)

    manifest = {"version": "1.0.0", "sprites": {}, "props": {}}

    # 1. David on foot (2x4 -> 4x2 cells of 128x128)
    print("Slicing david_foot...")
    df_rgba = remove_background_floodfill(Image.open(RAW_DIR / "david_foot.jpg"), tol=44, protect_warm_glow=True, decon_passes=2)
    df_rows = row_ink_bands(df_rgba, 2)
    df_sheet = build_grid_sheet(df_rgba, [0, 1], 4, 128, 128, 112, df_rows)
    save_both(df_sheet, "david_foot.png")
    manifest["sprites"]["david_foot"] = {"file": "david_foot.png", "cols": 4, "rows": 2, "frameW": 128, "frameH": 128, "pivot": "bottom-center"}

    # 1b. David with Sling & Praying pose (2x4 -> 4x2 cells of 128x128, ZERO staff)
    print("Slicing david_sling...")
    ds_rgba = remove_background_floodfill(Image.open(RAW_DIR / "david_sling.jpg"), tol=44, protect_warm_glow=True, decon_passes=2, clear_enclosed_white=True)
    ds_rows = row_ink_bands(ds_rgba, 2)
    ds_sheet = build_grid_sheet(ds_rgba, [0, 1], 4, 128, 128, 112, ds_rows)
    save_both(ds_sheet, "david_sling.png")
    manifest["sprites"]["david_sling"] = {"file": "david_sling.png", "cols": 4, "rows": 2, "frameW": 128, "frameH": 128, "pivot": "bottom-center"}

    # 1c. David Charged Walk (row 0: whirling sling walk, row 1: charged staff walk, 4x2 cells of 128x128)
    print("Slicing david_charge_walk...")
    dcw_rgba = remove_background_floodfill(Image.open(RAW_DIR / "david_charge_walk.jpg"), tol=44, protect_warm_glow=True, decon_passes=2, clear_enclosed_white=True)
    dcw_rows = row_ink_bands(dcw_rgba, 2)
    dcw_sheet = build_grid_sheet(dcw_rgba, [0, 1], 4, 128, 128, 112, dcw_rows)
    save_both(dcw_sheet, "david_charge_walk.png")
    manifest["sprites"]["david_charge_walk"] = {"file": "david_charge_walk.png", "cols": 4, "rows": 2, "frameW": 128, "frameH": 128, "pivot": "bottom-center"}

    # 2. David on Donkey (2x4 -> 4x2 cells of 160x160)
    print("Slicing david_donkey...")
    dd_rgba = remove_background_floodfill(Image.open(RAW_DIR / "david_donkey.jpg"), tol=44, protect_warm_glow=True, decon_passes=2)
    dd_rows = row_ink_bands(dd_rgba, 2)
    dd_sheet = build_grid_sheet(dd_rgba, [0, 1], 4, 160, 160, 140, dd_rows)
    save_both(dd_sheet, "david_donkey.png")
    manifest["sprites"]["david_donkey"] = {"file": "david_donkey.png", "cols": 4, "rows": 2, "frameW": 160, "frameH": 160, "pivot": "bottom-center"}

    # 3. Philistines (3x4 -> spearman, shield_guard, archer, each 4x1 of 128x128)
    print("Slicing philistines...")
    ph_rgba = remove_background_floodfill(Image.open(RAW_DIR / "philistines.jpg"), tol=42, protect_warm_glow=False, decon_passes=2, clear_enclosed_white=True)
    ph_rows = row_ink_bands(ph_rgba, 3)
    for row_idx, name in [(0, "spearman"), (1, "shield_guard"), (2, "archer")]:
        sh = build_grid_sheet(ph_rgba, [row_idx], 4, 128, 128, 112, ph_rows)
        save_both(sh, f"{name}.png")
        manifest["sprites"][name] = {"file": f"{name}.png", "cols": 4, "rows": 1, "frameW": 128, "frameH": 128, "pivot": "bottom-center"}

    # 4. Beasts: Lion from beasts.jpg (4x1) + upgraded Quadruped Bear from bear_walk.jpg (4x2)
    print("Slicing beasts...")
    be_rgba = remove_background_floodfill(Image.open(RAW_DIR / "beasts.jpg"), tol=42, protect_warm_glow=False, decon_passes=2)
    be_rows = row_ink_bands(be_rgba, 2)
    lion_sh = build_grid_sheet(be_rgba, [1], 4, 160, 128, 112, be_rows)
    save_both(lion_sh, "lion.png")
    manifest["sprites"]["lion"] = {"file": "lion.png", "cols": 4, "rows": 1, "frameW": 160, "frameH": 128, "pivot": "bottom-center"}

    print("Slicing bear_walk (4x2 quadruped)...")
    bw_rgba = remove_background_floodfill(Image.open(RAW_DIR / "bear_walk.jpg"), tol=42, protect_warm_glow=False, decon_passes=2)
    bw_rows = row_ink_bands(bw_rgba, 2)
    bear_sh = build_grid_sheet(bw_rgba, [0, 1], 4, 160, 128, 112, bw_rows)
    save_both(bear_sh, "bear.png")
    manifest["sprites"]["bear"] = {"file": "bear.png", "cols": 4, "rows": 2, "frameW": 160, "frameH": 128, "pivot": "bottom-center"}

    # 5. Goliath (2x4 -> 4x2 cells of 224x224)
    print("Slicing goliath...")
    go_rgba = remove_background_floodfill(Image.open(RAW_DIR / "goliath.jpg"), tol=42, protect_warm_glow=False, decon_passes=2)
    go_rows = row_ink_bands(go_rgba, 2)
    go_sheet = build_grid_sheet(go_rgba, [0, 1], 4, 224, 224, 204, go_rows)
    save_both(go_sheet, "goliath.png")
    manifest["sprites"]["goliath"] = {"file": "goliath.png", "cols": 4, "rows": 2, "frameW": 224, "frameH": 224, "pivot": "bottom-center"}

    # 6. Environment props (2x4)
    print("Slicing env_props...")
    ep_rgba = remove_background_floodfill(Image.open(RAW_DIR / "env_props.jpg"), tol=44, protect_warm_glow=True, decon_passes=2, clear_enclosed_white=False)
    ep_rows = row_ink_bands(ep_rgba, 2)
    prop_specs = [
        (0, 0, "olive_1", 224, 240, 228),
        (0, 1, "olive_2", 240, 240, 228),
        (0, 2, "tent_israel", 224, 192, 180),
        (0, 3, "tent_philistine", 224, 192, 180),
        (1, 0, "altar_unlit", 192, 224, 138),
        (1, 1, "altar_lit_0", 192, 224, 204),
        (1, 2, "altar_lit_1", 192, 224, 214),
        (1, 3, "ruin_wall", 192, 192, 172),
    ]
    saved_props = {}
    for r, c, name, cw, ch, tmax in prop_specs:
        y0, y1 = ep_rows[r]
        cols = col_valley_cuts(ep_rgba, y0, y1, 4)
        x0, x1 = cols[c]
        cell = ep_rgba.crop((x0, y0, x1, y1))
        if name in ("olive_1", "olive_2"):
            cp = cell.load()
            for yy in range(cell.size[1]):
                for xx in range(cell.size[0]):
                    rr, gg, bb, aa = cp[xx, yy]
                    if aa > 0 and rr >= 242 and gg >= 242 and bb >= 242 and (max(rr, gg, bb) - min(rr, gg, bb)) <= 8:
                        cp[xx, yy] = (rr, gg, bb, 0)
        frame = fit_bottom_center(cell, cw, ch, tmax)
        save_both(frame, f"props/{name}.png")
        saved_props[name] = frame
        manifest["props"][name] = {"file": f"props/{name}.png", "w": cw, "h": ch}

    # 6b. Flame-only transparent sprites for static-base altar (ZERO stone pixels!)
    def extract_flame_only(src_img):
        rgba = src_img.convert("RGBA")
        w, h = rgba.size
        out = Image.new("RGBA", (w, h), (0, 0, 0, 0))
        sp = rgba.load()
        op = out.load()
        # Keep strictly the flame plume above the altar top slab & rear horns
        for y in range(min(h, 94)):
            for x in range(w):
                r, g, b, a = sp[x, y]
                if a == 0:
                    continue
                if x < 54 or x > w - 54:
                    continue
                # Fire/ember saturation: exclude muted beige stone horns near the bottom corners
                if y >= 78 and (x < 68 or x > w - 68):
                    continue
                is_fire = (r >= 210 and (r - b) >= 48) or (r >= 242 and g >= 210 and b >= 110 and (r - b) >= 28)
                is_outer_glow = (r >= 244 and g >= 224 and b >= 186 and (r - b) >= 18 and y < 86)
                if is_fire or is_outer_glow:
                    op[x, y] = (r, g, b, a)
        return fit_bottom_center(out, 128, 128, 114, pad_bottom=2, pad_side=4)

    fire_0 = extract_flame_only(saved_props["altar_lit_0"])
    fire_1 = extract_flame_only(saved_props["altar_lit_1"])
    fire_2_base = fire_0.transpose(Image.Transpose.FLIP_LEFT_RIGHT)
    fire_2_stretch = fire_2_base.resize((128, 130), Image.Resampling.NEAREST).crop((0, 2, 128, 130))
    fire_2 = fit_bottom_center(fire_2_stretch, 128, 128, 114, pad_bottom=2, pad_side=4)
    for fname, fimg in [("altar_fire_0", fire_0), ("altar_fire_1", fire_1), ("altar_fire_2", fire_2)]:
        save_both(fimg, f"props/{fname}.png")
        manifest["props"][fname] = {"file": f"props/{fname}.png", "w": 128, "h": 128}

    # 7. Ground tiles & pickups (3 horizontal bands)
    print("Slicing ground_pickups...")
    gp_rgba = remove_background_floodfill(Image.open(RAW_DIR / "ground_pickups.jpg"), tol=42, protect_warm_glow=True, decon_passes=2, clear_enclosed_white=True)
    gp_rows = row_ink_bands(gp_rgba, 3)

    ground_strip = extract_uniform_strip(gp_rgba, gp_rows[0][0], gp_rows[0][1], 96)
    save_both(ground_strip, "props/ground_tile.png")
    manifest["props"]["ground_tile"] = {"file": "props/ground_tile.png", "w": ground_strip.size[0], "h": ground_strip.size[1]}

    ledge_strip = extract_uniform_strip(gp_rgba, gp_rows[1][0], gp_rows[1][1], 64)
    save_both(ledge_strip, "props/ledge_tile.png")
    manifest["props"]["ledge_tile"] = {"file": "props/ledge_tile.png", "w": ledge_strip.size[0], "h": ledge_strip.size[1]}

    b3_y0, b3_y1 = gp_rows[2]
    b3_cols = col_valley_cuts(gp_rgba, b3_y0, b3_y1, 5)
    icon_names = ["pickup_water", "pickup_stone", "pickup_armor", "tall_grass", "reeds"]
    for idx, name in enumerate(icon_names):
        x0, x1 = b3_cols[idx]
        cw, ch, tmax = (128, 128, 114) if name in ("tall_grass", "reeds") else (96, 96, 84)
        frame = fit_bottom_center(gp_rgba.crop((x0, b3_y0, x1, b3_y1)), cw, ch, tmax)
        save_both(frame, f"props/{name}.png")
        manifest["props"][name] = {"file": f"props/{name}.png", "w": cw, "h": ch}

    # Write manifest.json
    manifest_text = json.dumps(manifest, indent=2)
    (OUT_WEB / "manifest.json").write_text(manifest_text, encoding="utf-8")
    (OUT_PUBLIC / "manifest.json").write_text(manifest_text, encoding="utf-8")

    # Build dark-background visual contact sheet for instant QA inspection
    cs = Image.new("RGBA", (1440, 1080), (35, 22, 42, 255))
    draw = ImageDraw.Draw(cs)
    placements = [
        (df_sheet.resize((384, 192), Image.Resampling.NEAREST), 16, 18, "david_foot (4x2)"),
        (ds_sheet.resize((384, 192), Image.Resampling.NEAREST), 416, 18, "david_sling (4x2)"),
        (dd_sheet.resize((384, 192), Image.Resampling.NEAREST), 816, 18, "david_donkey (4x2)"),
        (go_sheet.resize((224, 112), Image.Resampling.NEAREST), 1208, 18, "goliath (4x2)"),
        (bear_sh.resize((480, 192), Image.Resampling.NEAREST), 16, 234, "bear_walk (4x2)"),
        (lion_sh.resize((460, 92), Image.Resampling.NEAREST), 520, 234, "lion (4x1)"),
        (Image.open(OUT_WEB / "spearman.png").resize((360, 90), Image.Resampling.NEAREST), 520, 344, "spearman"),
        (Image.open(OUT_WEB / "shield_guard.png").resize((360, 90), Image.Resampling.NEAREST), 900, 344, "shield_guard"),
        (Image.open(OUT_WEB / "archer.png").resize((360, 90), Image.Resampling.NEAREST), 1020, 234, "archer"),
    ]
    for im, x, y, label in placements:
        cs.alpha_composite(im, (x, y))
        draw.text((x, y - 13), label, fill=(255, 220, 140, 255))

    px_cursor = 16
    for name in ["olive_1", "olive_2", "tent_israel", "tent_philistine", "altar_unlit", "altar_fire_0", "altar_fire_1", "altar_fire_2", "ruin_wall"]:
        pim = Image.open(OUT_WEB / f"props/{name}.png").resize((120, 128), Image.Resampling.NEAREST)
        cs.alpha_composite(pim, (px_cursor, 480))
        draw.text((px_cursor, 466), name, fill=(255, 220, 140, 255))
        px_cursor += 152

    gt = ground_strip.resize((600, 64), Image.Resampling.NEAREST)
    lt = ledge_strip.resize((600, 48), Image.Resampling.NEAREST)
    cs.alpha_composite(gt, (16, 660))
    cs.alpha_composite(lt, (640, 668))
    ix = 16
    for name in icon_names:
        iim = Image.open(OUT_WEB / f"props/{name}.png").resize((96, 96), Image.Resampling.NEAREST)
        cs.alpha_composite(iim, (ix, 760))
        draw.text((ix, 746), name, fill=(255, 220, 140, 255))
        ix += 140

    cs_path = SCRATCH_DIR / "kingdom_contact_sheet.png"
    cs.save(cs_path)
    total_bytes = sum(f.stat().st_size for f in OUT_WEB.rglob("*.png"))
    print(f"Done! Total optimized PNG size: {total_bytes / (1024 * 1024):.2f} MB")
    print(f"Contact sheet: {cs_path}")


if __name__ == "__main__":
    main()
