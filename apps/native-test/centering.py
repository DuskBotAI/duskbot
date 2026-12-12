#!/usr/bin/env python3
"""Checks that text and controls sit centred in their containers on a phone screenshot.

    python3 apps/native-test/centering.py SHOT.png SPEC.json [--scale 3] [--crops DIR] [--tolerance 1]

SPEC is a list of checks, boxes in points (x, y, w, h) on the screenshot:

    {"name": "bot bubble", "box": [16, 136, 330, 40], "kind": "text"}
        the box holds one container (a bubble, pill or button) with a little ground around it; the container is found
        by its fill, and the text inside by its ink (only between the x and width of "ink": [x, y, w, h] when given,
        to leave out icons sharing the container). A glass container has no fill of its own: give "probe": x, a
        column inside it with no text, and its top and bottom are read from the darkest rows of its rim there. Passes when the text's optical centre (top of the tallest glyph to
        the baseline, descenders left out) is within tolerance of the container's centre.
    {"name": "send disc", "box": [356, 790, 40, 40], "kind": "object", "against": "composer"}
        the bounding box of whatever differs from the local ground in `box`; passes when its centre is within
        tolerance of the `against` check's container centre. "threshold" (default 24, summed RGB difference) can be
        raised for a strongly coloured object next to a faint rim.

Exits 1 when any check fails. With --crops, writes each check's crop with the two centres drawn on it.
"""
import argparse
import json
import os
import sys

import numpy as np
from PIL import Image, ImageDraw


def border_mode(px):
    edge = np.concatenate([px[0], px[-1], px[:, 0], px[:, -1]])
    values, counts = np.unique(edge.reshape(-1, 3), axis=0, return_counts=True)
    return values[counts.argmax()].astype(int)


def differs(px, color, threshold):
    return np.abs(px.astype(int) - color).sum(axis=2) > threshold


def span(mask_counts, fraction):
    rows = np.where(mask_counts >= fraction * mask_counts.max())[0]
    return (int(rows[0]), int(rows[-1])) if len(rows) else None


def container(px):
    ground = border_mode(px)
    mask = differs(px, ground, 9)
    rows = span(mask.sum(axis=1), 0.5)
    cols = span(mask.sum(axis=0), 0.5)
    if not rows or not cols:
        return None
    top, bottom = rows
    left, right = cols
    inner = px[top:bottom + 1, left:right + 1]
    fill = np.median(inner.reshape(-1, 3), axis=0).astype(int)
    return {"top": top, "bottom": bottom, "left": left, "right": right, "fill": fill}


def rim(px, probe):
    """A glass container: its top and bottom are the rows of its rim that stand out most from the ground (darker in
    light mode, lighter in dark), read in a text-free column."""
    strip = px[:, max(0, probe - 2):probe + 3].astype(int).sum(axis=2).mean(axis=1)
    contrast = np.abs(strip - int(border_mode(px).sum()))
    # the rim sits in the crop's outer quarters, the text and any glyph in its middle half
    quarter = len(strip) // 4
    top = int(contrast[:quarter].argmax())
    bottom = len(strip) - quarter + int(contrast[-quarter:].argmax())
    cols = differs(px[(top + bottom) // 2:(top + bottom) // 2 + 1], border_mode(px), 9)[0]
    xs = np.where(cols)[0]
    inner = px[top + 3:bottom - 2, probe - 2:probe + 3]
    fill = np.median(inner.reshape(-1, 3), axis=0).astype(int)
    return {"top": top, "bottom": bottom, "left": int(xs[0]) if len(xs) else 0, "right": int(xs[-1]) if len(xs) else px.shape[1] - 1, "fill": fill}


def optical(px, box, cols=None):
    radius = (box["bottom"] - box["top"]) // 2
    pad_x = min(radius, (box["right"] - box["left"]) // 4)
    left, right = cols if cols else (box["left"] + pad_x, box["right"] - pad_x + 1)
    # the rim and its inner light sit in the outer eighth; text never does
    edge = max(3, (box["bottom"] - box["top"]) // 8)
    inner = px[box["top"] + edge:box["bottom"] - edge, left:right]
    # text is far from its fill; glass glows and gradients are not
    ink = differs(inner, box["fill"], 150)
    counts = ink.sum(axis=1)
    if counts.max() == 0:
        return None
    # a row needs more than a stray rim pixel to count as ink; blank rows split the ink into lines
    rows = counts > max(2, 0.08 * counts.max())
    lines, start = [], None
    for i, on in enumerate(list(rows) + [False]):
        if on and start is None:
            start = i
        elif not on and start is not None:
            lines.append((start, i - 1))
            start = None
    top = lines[0][0]
    last = counts[lines[-1][0]:lines[-1][1] + 1]
    # the last line's baseline: the bottom of its dense band, so descenders are left out
    dense = np.where(last >= 0.4 * last.max())[0]
    baseline = lines[-1][0] + int(dense[-1])
    xband = np.where(last >= 0.6 * last.max())[0]
    xtop = lines[-1][0] + int(xband[0])
    off = box["top"] + edge
    return {"top": top + off, "baseline": baseline + off, "centre": (top + baseline) / 2 + off, "xtop": xtop + off,
            "lines": len(lines)}


def object_box(px, threshold=24):
    ground = border_mode(px)
    mask = differs(px, ground, threshold)
    ys, xs = np.where(mask)
    if not len(ys):
        return None
    return {"top": int(ys.min()), "bottom": int(ys.max()), "left": int(xs.min()), "right": int(xs.max())}


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("shot")
    ap.add_argument("spec")
    ap.add_argument("--scale", type=float, default=3)
    ap.add_argument("--crops")
    ap.add_argument("--tolerance", type=float, default=1.0)
    args = ap.parse_args()

    image = Image.open(args.shot).convert("RGB")
    px_all = np.array(image)
    s = args.scale
    checks = json.load(open(args.spec))
    centres = {}
    failed = False
    if args.crops:
        os.makedirs(args.crops, exist_ok=True)

    for check in checks:
        x, y, w, h = [round(v * s) for v in check["box"]]
        px = px_all[y:y + h, x:x + w]
        name = check["name"]
        lines = []
        if check.get("kind", "text") == "text":
            box = rim(px, round(check["probe"] * s) - x) if "probe" in check else container(px)
            cols = None
            if "ink" in check:
                ix, _, iw, _ = [round(v * s) for v in check["ink"]]
                cols = (ix - x, ix - x + iw)
            ink = optical(px, box, cols) if box else None
            if not box or not ink:
                print(f"?    {name}: no container or no ink found")
                failed = True
                continue
            box_centre = (box["top"] + box["bottom"]) / 2
            centres[name] = y + box_centre
            delta = (ink["centre"] - box_centre) / s
            lines = [(box_centre, (255, 0, 160)), (ink["centre"], (0, 150, 255)), (ink["baseline"], (0, 200, 120))]
            x_delta = ((ink["xtop"] + ink["baseline"]) / 2 - box_centre) / s
            detail = f"container {box['top'] / s:.1f}-{box['bottom'] / s:.1f}pt, ink {ink['top'] / s:.1f}-{ink['baseline'] / s:.1f}pt"
            detail += f", x-height band {x_delta:+.2f}pt" if ink["lines"] == 1 else f", {ink['lines']} lines"
        else:
            obj = object_box(px, check.get("threshold", 24))
            ref = centres.get(check.get("against", ""))
            if not obj or ref is None:
                print(f"?    {name}: nothing found or no reference")
                failed = True
                continue
            obj_centre = (obj["top"] + obj["bottom"]) / 2
            delta = (y + obj_centre - ref) / s
            lines = [(ref - y, (255, 0, 160)), (obj_centre, (0, 150, 255))]
            detail = f"object {obj['top'] / s:.1f}-{obj['bottom'] / s:.1f}pt against {check['against']}"
        ok = abs(delta) <= args.tolerance
        failed |= not ok
        print(f"{'ok  ' if ok else 'FAIL'} {name}: {delta:+.2f}pt ({'low' if delta > 0 else 'high'}), {detail}")
        if args.crops:
            crop = Image.fromarray(px.copy())
            draw = ImageDraw.Draw(crop)
            for row, colour in lines:
                draw.line([(0, row), (crop.width, row)], fill=colour, width=1)
            slug = "".join(c if c.isalnum() else "-" for c in name.lower())
            crop.save(os.path.join(args.crops, f"{slug}.png"))
    sys.exit(1 if failed else 0)


if __name__ == "__main__":
    main()
