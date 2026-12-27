"""The travel page, from _travel-photos/.

_travel-photos/cities.json    the cities, in page order, with their notes
_travel-photos/.../<City>/    the original photos, in a folder with the city's name; they stay on this computer
From these it writes, for the site:
travel/photos/                small copies, made from the pictures alone: no place, time or phone in them
travel/cities.js              the list the page reads
"""
import hashlib
import json
import re
import time
import urllib.parse
import urllib.request
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

from PIL import Image, ImageOps

from common import IGNORED, PICTURES, SITE, VIDEOS, ask, notes, plain, read_list, write_list, yes

HERE = SITE / "_travel-photos"
LIST = HERE / "cities.json"
COPIES, PAGE_LIST = SITE / "travel" / "photos", SITE / "travel" / "cities.js"
FILES = ["_travel-photos/cities.json", "travel/cities.js", "travel/photos"]
ROWS = [["Name", "Country", "Year"], ["Description"], ["Cover", "CoverHeight"], ["Lat", "Long"]]  # the lines of a city in cities.json
WIDE, LARGEST = (840, 400), (1800, 1400)


# ---- Folders ----

def pictures_in(folder):
    files = sorted(f for f in folder.iterdir() if f.is_file())
    return [f for f in files if f.suffix.lower() in PICTURES]


def find_folders():
    """Every folder that holds photos, by its name. Folders for countries in between make no difference."""
    folders = {}
    for folder in sorted(f for f in HERE.rglob("*") if f.is_dir()):
        if pictures_in(folder):
            if plain(folder.name) in folders:
                notes.append(f"There are two folders called {folder.name}; only the first is used")
            folders.setdefault(plain(folder.name), folder)
    return folders


# ---- New cities ----

def look_up(name, country=""):
    """Where a city is, from OpenStreetMap. Only the names of the city and country are sent."""
    query = urllib.parse.urlencode({"q": f"{name}, {country}" if country else name, "format": "jsonv2", "limit": 1,
                                    "accept-language": "en", "addressdetails": 1})
    request = urllib.request.Request("https://nominatim.openstreetmap.org/search?" + query, headers={"User-Agent": "travel-page-updater/1.0"})
    try:
        time.sleep(1)  # the service asks for at most one question a second
        with urllib.request.urlopen(request, timeout=15) as answer:
            found = json.load(answer)
    except (OSError, ValueError):
        return None
    if found:
        return {"Lat": round(float(found[0]["lat"]), 5), "Long": round(float(found[0]["lon"]), 5),
                "Country": found[0].get("address", {}).get("country", ""), "where": found[0]["display_name"]}


def year_of(folder):
    """The years the photos were taken, if they say so."""
    years = set()
    for f in pictures_in(folder):
        try:
            with Image.open(f) as picture:
                taken = str(picture.getexif().get_ifd(0x8769).get(0x9003, ""))[:4]
        except Exception:
            continue
        if taken.isdigit() and int(taken) > 1990:
            years.add(int(taken))
    return ", ".join(map(str, sorted(years))) if len(years) > 1 else next(iter(years), None)


def find_new(cities, folders):
    """Adds a city for every new folder, and finds the place of every city that has none yet."""
    listed = {plain(c["Name"]) for c in cities}
    for name, folder in folders.items():
        if name in listed:
            continue
        if not yes(f"\nThe folder {folder.name} has photos, but {folder.name} is not in cities.json. Add it to the page?"):
            continue
        city = {"Name": folder.name}
        year = year_of(folder)
        if year:
            city["Year"] = year
        city["Description"] = ask("  A short note? (Enter to leave out) ")
        cities.append(city)
    for city in cities:
        if "Lat" in city and "Long" in city and city.get("Country"):
            continue
        found = look_up(city["Name"], city.get("Country", "")) or (look_up(city["Name"]) if city.get("Country") else None)
        if not found:
            notes.append(f"{city['Name']} could not be found on the map, so it is not on the page yet. Check the spelling and your internet, "
                         'or write its "Country", "Lat" and "Long" in cities.json')
            continue
        print(f"\nNew city: {city['Name']}. Found it here: {found['where']}")
        if not city.get("Country"):
            city["Country"] = found["Country"]
        city.setdefault("Lat", found["Lat"])
        city.setdefault("Long", found["Long"])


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


def make_copies(cities, folders):
    jobs, wanted = [], set()
    for city in cities:
        copies = COPIES / plain(city["Name"])
        old = set(copies.glob("*.webp"))
        folder = folders.get(plain(city["Name"]))
        if not folder:  # an emptied folder, or a computer without the originals
            if old and not yes(f"\n{city['Name']} has no photos in its folder. Take its photos off the page?"):
                wanted |= old
            continue
        files = pictures_in(folder)
        for f in sorted(folder.iterdir()):
            if f.is_file() and f not in files and f.name.lower() not in IGNORED and f.suffix.lower() not in VIDEOS:
                notes.append(f"{city['Name']}: {f.name} is not a JPG or PNG, so it was left out")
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
    for folder in COPIES.iterdir():
        if folder.is_dir() and not any(folder.iterdir()):
            folder.rmdir()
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
    world = json.loads((Path(__file__).parent / "borders.json").read_text(encoding="utf-8"))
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
        files = sorted(f.relative_to(PAGE_LIST.parent).as_posix() for f in (COPIES / plain(city["Name"])).glob("*.webp"))
        cover = [f for f in files if "/cover-" in f]
        if cover:
            shown["photos"] = {"cover": cover[0], "all": [f for f in files if f not in cover]}
        page.append(shown)
    lines = ",\n".join("    " + json.dumps(c, ensure_ascii=False) for c in page)
    PAGE_LIST.write_text("// Written by UPDATE.bat from _travel-photos/cities.json. Edit that one; this file is overwritten.\n"
                         f"const cities = [\n{lines}\n];\n"
                         "// Countries that are not in countries-l.js: their borders, and how close the map goes.\n"
                         f"const newBorders = {json.dumps(borders, ensure_ascii=False, separators=(',', ':'))};\n"
                         f"const newZooms = {json.dumps(zooms, ensure_ascii=False)};\n", encoding="utf-8", newline="\n")


def update():
    cities, folders = read_list(LIST, "Name"), find_folders()
    find_new(cities, folders)
    placed = [c for c in cities if c.get("Country") and "Lat" in c and "Long" in c]
    new = make_copies(cities, folders)
    countries = list(dict.fromkeys(c.get("Country") for c in cities))
    write_list(LIST, sorted(cities, key=lambda c: countries.index(c.get("Country"))), ROWS, group="Country")
    write_page_list(placed)
    return len(placed), new
