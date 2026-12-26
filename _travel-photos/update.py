"""Puts the photos and cities of this folder on the travel page. Started by UPDATE.bat.

<Country>/<City>/   the originals; they stay on this computer
cities.json                the cities, in page order, with their notes
From these it writes, for the site:
../travel/photos/          small copies, made from the pictures alone: no place, time or phone in them
../travel/cities.js        the list the page reads
"""
import hashlib
import json
import re
import subprocess
import sys
import unicodedata
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

try:
    from PIL import Image, ImageOps
except ImportError:
    sys.exit("This needs the Pillow package. Install it with:  python -m pip install Pillow")

HERE = Path(__file__).resolve().parent
SITE = HERE.parent
PHOTOS, LIST = HERE, HERE / "cities.json"
COPIES, PAGE_LIST = SITE / "travel" / "photos", SITE / "travel" / "cities.js"
PICTURES = {".jpg", ".jpeg", ".png", ".webp", ".tif", ".tiff"}
WIDE, LARGEST = (840, 400), (1800, 1400)
notes = []


def plain(text):
    """Königssee -> konigssee: for comparing names, and for the names of the published folders."""
    text = unicodedata.normalize("NFKD", text).encode("ascii", "ignore").decode().lower()
    return re.sub(r"[^a-z0-9]+", "-", text).strip("-")


def ask(question):
    try:
        return input(question).strip()
    except EOFError:
        return ""


def yes(question):
    return ask(question + " (y/n) ").lower().startswith("y")


def pictures_in(folder):
    if not folder.is_dir():
        return []
    files = sorted(f for f in folder.iterdir() if f.is_file())
    return [f for f in files if f.suffix.lower() in PICTURES]


# ---- New cities ----

def place_of(files):
    """Where the photos were taken, if one of them says so."""
    for f in files:
        try:
            gps = Image.open(f).getexif().get_ifd(0x8825)
            lat, long = (sum(float(x) / 60 ** i for i, x in enumerate(gps[k])) for k in (2, 4))
            if lat or long:
                return (-lat if gps.get(1) == "S" else lat), (-long if gps.get(3) == "W" else long)
        except Exception:
            continue


def ask_place(files):
    found = place_of(files)
    if found:
        print("  Its place on the map comes from your photos.")
        return found
    print("  Where is it? In Google Maps, right-click the city, then click the two numbers to copy them.")
    while True:
        answer = ask("  Paste them here (or press Enter to skip this city): ")
        if not answer:
            return None
        numbers = re.findall(r"-?\d+(?:\.\d+)?", answer)
        if len(numbers) == 2 and abs(float(numbers[0])) <= 90 and abs(float(numbers[1])) <= 180:
            return float(numbers[0]), float(numbers[1])
        print("  That should look like  18.5204, 73.8567")


def find_new(cities):
    """Match every folder that has photos to a city; ask about those that are not in the list yet."""
    countries = {c["Photos"].split("/")[0]: c["Country"] for c in cities if c.get("Photos")}
    linked = {c["Photos"].lower() for c in cities if c.get("Photos")}
    for folder in sorted(PHOTOS.glob("*/*")):
        path, files = folder.relative_to(PHOTOS).as_posix(), pictures_in(folder)
        if not files or path.lower() in linked:
            continue
        country = countries.get(folder.parent.name, folder.parent.name)
        same = [c for c in cities if plain(c["Name"]) == plain(folder.name) and plain(c["Country"]) == plain(country)]
        if same:
            same[0]["Photos"] = path
            continue
        print(f"\nNew city: {folder.name}, {country}")
        place = ask_place(files)
        if not place:
            notes.append(f"{folder.name} was skipped")
            continue
        city = {"Name": folder.name, "Country": country, "Lat": round(place[0], 5), "Long": round(place[1], 5)}
        year = ask("  Which year? (Enter to leave out) ")
        if year:
            city["Year"] = int(year) if year.isdigit() else year
        city["Description"] = ask("  A short note? (Enter to leave out) ")
        city["Photos"] = path
        after = [i for i, c in enumerate(cities) if c["Country"] == country]
        way = [i for i, c in enumerate(cities) if c["Country"] == "On the way"]
        cities.insert(after[-1] + 1 if after else way[0] if way else len(cities), city)


# ---- The small copies ----

def save(picture, path):
    Image.frombytes("RGB", picture.size, picture.tobytes()).save(path, quality=76, method=5)


def convert(job):
    source, target, wide, height = job
    try:
        picture = ImageOps.exif_transpose(Image.open(source)).convert("RGB")
        if wide:
            save(ImageOps.fit(picture, WIDE, Image.LANCZOS, centering=(0.5, height)), target)
        else:
            picture.thumbnail(LARGEST, Image.LANCZOS)
            save(picture, target)
    except Exception as problem:
        return f"{source.name} could not be read ({problem})"


def make_copies(cities):
    jobs, wanted = [], set()
    for city in cities:
        if not city.get("Photos"):
            continue
        originals = PHOTOS / city["Photos"]
        copies = COPIES / "/".join(plain(p) for p in city["Photos"].split("/"))
        files = pictures_in(originals)
        if originals.is_dir():
            for f in sorted(originals.iterdir()):
                if f.is_file() and f not in files and f.name.lower() not in ("desktop.ini", "thumbs.db"):
                    notes.append(f"{city['Name']}: {f.name} is not a JPG or PNG, so it was left out")
        old = set(copies.glob("*.webp"))
        if not files:  # an emptied folder, or a computer without the originals
            if old and not yes(f"\n{city['Name']} has no photos in its folder. Take its photos off the page?"):
                wanted |= old
            continue
        first, height = city.get("Cover"), city.get("CoverHeight", 0.5)
        if first and first not in [f.name for f in files]:
            notes.append(f"{city['Name']}: its Cover, {first}, is not in the folder")
        files.sort(key=lambda f: (f.name != first, f.name))
        copies.mkdir(parents=True, exist_ok=True)
        seen = set()
        for f in files:
            mark = hashlib.sha256(f.read_bytes()).hexdigest()[:8]  # so a photo is copied once, and only when new
            if mark in seen:
                notes.append(f"{city['Name']}: {f.name} is there twice, so it is shown once")
                continue
            seen.add(mark)
            targets = [(copies / f"{len(seen):02}-{mark}.webp", False)]
            if len(seen) == 1:
                targets.append((copies / f"cover-{mark}-{round(100 * height)}.webp", True))
            for target, wide in targets:
                wanted.add(target)
                if target not in old:
                    jobs.append((f, target, wide, height))
    with ThreadPoolExecutor(6) as pool:
        notes.extend(problem for problem in pool.map(convert, jobs) if problem)
    for f in COPIES.rglob("*.webp"):
        if f not in wanted:
            f.unlink()
    return sum(not wide for _, _, wide, _ in jobs)


# ---- Borders of new countries ----

def points_of(steps):
    """borders.json holds each outline in hundredths of a degree, as the step from one point to the next."""
    x = y = 0
    points = []
    for dx, dy in zip(steps[::2], steps[1::2]):
        x, y = x + dx, y + dy
        points.append((x / 100, y / 100))
    return points


def inside(long, lat, points):
    odd = False
    for (x1, y1), (x2, y2) in zip(points, points[1:] + points[:1]):
        if (y1 > lat) != (y2 > lat) and long < x1 + (lat - y1) * (x2 - x1) / (y2 - y1):
            odd = not odd
    return odd


def find_borders(cities):
    """The outline of every visited country that is not already in travel/countries-l.js, found from where its
    cities are, so the name of the folder does not matter. Also how close the map should go."""
    world = json.loads((HERE / "borders.json").read_text(encoding="utf-8"))
    there = re.findall(r'"admin":"([^"]+)"', (SITE / "travel" / "countries-l.js").read_text(encoding="utf-8"))
    known = {plain(name) for name in there}
    shapes = None
    borders, zooms = {}, {}
    for city in cities:
        if plain(city["Country"]) in known or city["Name"] in ("Dubai", "Kuwait"):
            continue
        shapes = shapes or {name: [points_of(r) for r in rings] for name, rings in world.items()}
        long, lat = city["Long"], city["Lat"]
        name = next((n for n, rings in shapes.items() if any(inside(long, lat, r) for r in rings)), None)
        if not name:  # on the coast, just outside the simplified outline
            distance, name = min((min((x - long) ** 2 + (y - lat) ** 2 for r in rings for x, y in r), n) for n, rings in shapes.items())
            if distance > 1:
                notes.append(f"{city['Name']}: its place on the map is not in any country; check Lat and Long")
                continue
        if plain(name) in known:
            continue
        borders[name] = world[name]
        largest = max(shapes[name], key=len)
        size = max(max(x for x, _ in largest) - min(x for x, _ in largest), 1.5 * (max(y for _, y in largest) - min(y for _, y in largest)))
        zooms[city["Country"]] = round(min(11, max(2, 60 / size)), 1)
    return borders, zooms


def write_page_list(cities):
    page = []
    borders, zooms = find_borders(cities)
    for city in cities:
        shown = {k: city[k] for k in ("Name", "Country", "Lat", "Long", "Year", "Description") if k in city}
        if city.get("Photos"):
            copies = COPIES / "/".join(plain(p) for p in city["Photos"].split("/"))
            files = sorted(f.relative_to(PAGE_LIST.parent).as_posix() for f in copies.glob("*.webp"))
            cover = [f for f in files if "/cover-" in f]
            if cover:
                shown["photos"] = {"cover": cover[0], "all": [f for f in files if f not in cover]}
        page.append(shown)
    lines = ",\n".join("    " + json.dumps(c, ensure_ascii=False) for c in page)
    PAGE_LIST.write_text("// Written by _travel-photos/UPDATE.bat; change the cities there, not here.\n"
                         f"const cities = [\n{lines}\n];\n"
                         "// Countries that are not in countries-l.js: their borders, and how close the map goes.\n"
                         f"const newBorders = {json.dumps(borders, ensure_ascii=False, separators=(',', ':'))};\n"
                         f"const newZooms = {json.dumps(zooms, ensure_ascii=False)};\n", encoding="utf-8", newline="\n")


# ---- Putting it online ----

def git(*command):
    return subprocess.run(["git", "-C", str(SITE), *command], capture_output=True, text=True, encoding="utf-8")


def publish():
    ours = ["_travel-photos/cities.json", "travel/cities.js", "travel/photos"]
    if not git("ls-files", "_travel-photos/update.py").stdout.strip():
        print("\nThe new travel page itself is not online yet, so there is nothing to publish to.")
        return
    if not git("status", "--porcelain", "--", *ours).stdout.strip():
        print("\nNothing new to publish.")
        return
    if not yes("\nPut this on your website now?"):
        print("Not published. Run UPDATE.bat again whenever you want to.")
        return
    for command in (["add", "--", *ours], ["commit", "-m", "Update travels", "--", *ours], ["push"]):
        result = git(*command)
        if result.returncode:
            print(f"This did not work (git {command[0]}):\n{result.stderr or result.stdout}")
            return
    print("Published. The website shows it in a minute or two.")


def main():
    cities = json.loads(LIST.read_text(encoding="utf-8"))
    find_new(cities)
    new = make_copies(cities)
    LIST.write_text(json.dumps(cities, ensure_ascii=False, indent=4) + "\n", encoding="utf-8", newline="\n")
    write_page_list(cities)
    for city in cities:  # a folder ready for every city
        if not city.get("Photos"):
            (PHOTOS / city["Country"] / city["Name"]).mkdir(parents=True, exist_ok=True)
    print(f"\nDone: {new} new photo{'' if new == 1 else 's'}.")
    for note in notes:
        print("  -", note)
    publish()


main()
