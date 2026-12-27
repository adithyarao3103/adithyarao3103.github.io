"""The sketches page, from _sketches/.

_sketches/*.jpg, *.png    photos of the drawings; they stay on this computer
_sketches/sketches.json   the sketches, in page order, with their notes
From these it writes, for the site:
art/images/               copies made from the pictures alone: no place, time or phone in them
art/sketches.js           the list the page reads

In sketches.json, any sketch can also have:
"Turning": true                       beside the page title, turning slowly; suits a round drawing
"Trim": [left, top, right, bottom]    cuts the edges of the photo; 0.02 is 2%
"Clear": [[left, top, right, bottom]] whitens a part of it, such as a shadow in a corner; also in fractions
"""
import hashlib
import io
import json
import re
from pathlib import Path

import numpy as np
from PIL import Image, ImageCms, ImageDraw, ImageOps

from common import IGNORED, PICTURES, SITE, ask, notes, plain, read_list, write_list, yes

HERE = SITE / "_sketches"
LIST = HERE / "sketches.json"
COPIES, PAGE_LIST = SITE / "art" / "images", SITE / "art" / "sketches.js"
FILES = ["_sketches/sketches.json", "art/sketches.js", "art/images"]
EDGES = [0.01, 0.01, 0.01, 0.01]  # cut from a photo when its sketch has no "Trim"


# ---- New and removed sketches ----

def find_changes(sketches):
    listed = {s["Photo"].lower() for s in sketches}
    for f in sorted(HERE.iterdir()):
        if not f.is_file() or f.name.lower() in IGNORED | {LIST.name} or f.name.lower() in listed:
            continue
        if f.suffix.lower() not in PICTURES:
            notes.append(f"{f.name} is not a JPG or PNG, so it was left out")
            continue
        print(f"\nNew sketch: {f.name}")
        title = ask("  Its title? (Enter to skip this sketch) ")
        if not title:
            notes.append(f"{f.name} was skipped")
            continue
        sketch = {"Title": title, "Photo": f.name}
        place = ask("  Which temple or place? (Enter to leave out) ")
        if place:
            sketch["Place"] = place
        sketch["Note"] = ask("  A short note? (Enter to leave out) ")
        sketches.append(sketch)
    for sketch in list(sketches):
        if not (HERE / sketch["Photo"]).is_file():
            if yes(f"\nThe photo of {sketch['Title']}, {sketch['Photo']}, is not in the folder. Take the sketch and its note off the page?"):
                sketches.remove(sketch)


# ---- The copies ----

def open_photo(path):
    """The photo, upright, in the colours that browsers expect (phones often use wider ones)."""
    photo = ImageOps.exif_transpose(Image.open(path))
    profile = photo.info.get("icc_profile")
    if profile and photo.mode == "RGB":
        photo = ImageCms.profileToProfile(photo, ImageCms.ImageCmsProfile(io.BytesIO(profile)), ImageCms.createProfile("sRGB"))
    return photo.convert("RGB")


def lift_ink(photo, trim, clear):
    """The drawing without its paper: evens out the light so the paper turns white, then cuts away the empty rim."""
    grey = photo.convert("L")
    w, h = grey.size
    grey = grey.crop((int(trim[0] * w), int(trim[1] * h), int(w - trim[2] * w), int(h - trim[3] * h)))
    grey.thumbnail((2600, 2600), Image.LANCZOS)
    light = np.asarray(grey, np.float32) / 255
    h, w = light.shape

    # The paper's brightness: a smooth surface through the brightest part of each tile, mostly ignoring dark tiles.
    tiles = 28
    ys, xs = np.linspace(0, h, tiles + 1, dtype=int), np.linspace(0, w, tiles + 1, dtype=int)
    points = np.array([((b + .5) / tiles * 2 - 1, (a + .5) / tiles * 2 - 1,
                        np.percentile(light[ys[a]:ys[a + 1], xs[b]:xs[b + 1]], 97))
                       for a in range(tiles) for b in range(tiles)])
    powers = [(i, j) for i in range(4) for j in range(4 - i)]
    terms = np.stack([points[:, 0] ** i * points[:, 1] ** j for i, j in powers], -1)
    weight = np.ones(len(points))
    for _ in range(12):
        fit = np.linalg.lstsq(terms * weight[:, None], points[:, 2] * weight, rcond=None)[0]
        weight = np.where(points[:, 2] - terms @ fit < -0.015, 0.08, 1.0)
    x, y = np.meshgrid(np.linspace(-1, 1, w), np.linspace(-1, 1, h))
    paper = np.zeros_like(light)
    for size, (i, j) in zip(fit, powers):
        paper += size * x ** i * y ** j

    darkness = 1 - light / np.clip(paper, .3, 1.2)
    ink = Image.fromarray(((1 - np.clip((darkness - .13) / (.86 - .13), 0, 1)) * 255).astype(np.uint8))
    draw = ImageDraw.Draw(ink)
    for left, top, right, bottom in clear:
        draw.rectangle((left * w, top * h, right * w, bottom * h), fill=255)

    dark = np.asarray(ink) < 150
    cols, rows = np.where(dark.mean(0) > .004)[0], np.where(dark.mean(1) > .004)[0]
    if not len(cols) or not len(rows):
        return ink
    margin = int(.008 * max(w, h))
    return ink.crop((max(0, cols[0] - margin), max(0, rows[0] - margin), min(w, cols[-1] + margin), min(h, rows[-1] + margin)))


def round_part(ink):
    """The largest circle around the middle of the drawing, fading out at its rim."""
    light = np.asarray(ink, np.float32) / 255
    h, w = light.shape
    dark = light < .4
    cx, cy = np.average(np.arange(w), weights=dark.sum(0)), np.average(np.arange(h), weights=dark.sum(1))
    r = min(cx, w - cx, cy, h - cy)
    yy, xx = np.mgrid[0:h, 0:w]
    inside = np.clip((r * .995 - np.hypot(xx - cx, yy - cy)) / (.03 * r), 0, 1)
    circle = Image.fromarray(((1 - (1 - light) * inside) * 255).astype(np.uint8))
    return circle.crop((int(cx - r), int(cy - r), int(cx + r), int(cy + r)))


def save(picture, largest, quality, path):
    picture = picture.convert("RGB")
    picture.thumbnail((largest, largest), Image.LANCZOS)
    Image.frombytes("RGB", picture.size, picture.tobytes()).save(path, quality=quality, method=6)


def copies_of(sketch):
    """The published files of a sketch. Their names change with the photo and its settings, so a copy is
    made only when something is new, and browsers never show an old one."""
    settings = json.dumps([sketch.get("Trim", EDGES), sketch.get("Clear", [])])
    mark = hashlib.sha256((HERE / sketch["Photo"]).read_bytes() + settings.encode()).hexdigest()[:8]
    name = f"{plain(Path(sketch['Photo']).stem) or 'sketch'}-{mark}"
    kinds = ["drawing", "photo", "photo-small"] + (["round"] if sketch.get("Turning") else [])
    return {kind: COPIES / f"{name}-{kind}.webp" for kind in kinds}


def make_copies(sketches):
    """Returns the page's list, and how many sketches got new copies."""
    COPIES.mkdir(parents=True, exist_ok=True)
    before = {}
    if PAGE_LIST.exists():  # for a computer without the original photos
        found = re.search(r"const SKETCHES = (\[.*?\n\]);", PAGE_LIST.read_text(encoding="utf-8"), re.S)
        before = {s["title"]: s for s in json.loads(found[1])} if found else {}
    page, new = [], 0
    for sketch in sketches:
        words = {"title": sketch["Title"], "place": sketch.get("Place", ""), "note": sketch.get("Note", ""),
                 "alt": sketch.get("Alt") or sketch["Title"]}
        if not (HERE / sketch["Photo"]).is_file():
            if sketch["Title"] in before:
                page.append({**before[sketch["Title"]], **words})
            else:
                notes.append(f"{sketch['Title']}: {sketch['Photo']} is not in the folder")
            continue
        files = copies_of(sketch)
        try:
            if not all(f.exists() for f in files.values()):
                photo = open_photo(HERE / sketch["Photo"])
                ink = lift_ink(photo, sketch.get("Trim", EDGES), sketch.get("Clear", []))
                save(ink, 900, 80, files["drawing"])
                save(photo, 2400, 80, files["photo"])
                save(photo, 640, 70, files["photo-small"])
                if "round" in files:
                    save(round_part(ink), 1300, 80, files["round"])
                new += 1
            shape = {}
            for kind in ("drawing", "photo"):
                with Image.open(files[kind]) as picture:
                    shape[kind] = round(picture.width / picture.height, 3)
        except Exception as problem:
            notes.append(f"{sketch['Title']}: {sketch['Photo']} could not be read ({problem})")
            continue
        page.append({**words, "ratio": shape["drawing"], "photoRatio": shape["photo"],
                     "files": {kind: "/art/images/" + f.name for kind, f in files.items()}})
    page.sort(key=lambda s: "round" not in s["files"])  # the turning one comes first
    wanted = {Path(f).name for s in page for f in s["files"].values()}
    for f in COPIES.glob("*.webp"):
        if f.name not in wanted:
            f.unlink()
    return page, new


def write_page_list(page):
    lines = ",\n".join("    " + json.dumps(s, ensure_ascii=False) for s in page)
    PAGE_LIST.write_text("// Written by UPDATE.bat from _sketches/sketches.json. Edit that one; this file is overwritten.\n"
                         "// ratio is width / height, of the drawing and of its photo.\n"
                         f"const SKETCHES = [\n{lines}\n];\n", encoding="utf-8", newline="\n")


def update():
    sketches = read_list(LIST, "Photo")
    find_changes(sketches)
    page, new = make_copies(sketches)
    write_list(LIST, sketches, [["Title"], ["Photo", "Place"], ["Note"]])
    write_page_list(page)
    return len(page), new
