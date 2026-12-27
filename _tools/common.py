"""Small things that travel.py and sketches.py both need."""
import json
import re
import sys
import unicodedata
from pathlib import Path

SITE = Path(__file__).resolve().parent.parent
PICTURES = {".jpg", ".jpeg", ".png", ".webp", ".tif", ".tiff"}
IGNORED = {"desktop.ini", "thumbs.db"}
VIDEOS = {".mp4", ".mov", ".avi", ".mkv"}  # may lie beside the photos; the page shows none
notes = []  # what the person should know, shown at the end


def plain(text):
    """Königssee -> konigssee: for comparing names, and for the names of published files."""
    text = unicodedata.normalize("NFKD", text).encode("ascii", "ignore").decode().lower()
    return re.sub(r"[^a-z0-9]+", "-", text).strip("-")


def ask(question):
    try:
        return input(question).strip()
    except EOFError:
        return ""


def yes(question):
    return ask(question + " (y/n) ").lower().startswith("y")


def read_list(path, needed):
    """Reads a list that is edited by hand. A comma too many is fine; other mistakes are pointed out."""
    text = path.read_text(encoding="utf-8-sig")
    try:
        items = json.loads(text)
    except json.JSONDecodeError:
        try:
            items = json.loads(re.sub(r",(\s*[\]}])", r"\1", text))
        except json.JSONDecodeError as problem:
            line = text.splitlines()[max(0, problem.lineno - 1)].strip() if text.strip() else ""
            sys.exit(f"\nThere is a typing mistake in {path.name}, at or just above line {problem.lineno}:\n    {line}\n"
                     "Often it is a missing comma or quotation mark. Nothing was changed.")
    for item in items:
        if not item.get(needed):
            sys.exit(f"\nIn {path.name}, one entry has no \"{needed}\". Nothing was changed.")
    return items


def write_list(path, items, rows, group=None):
    """Writes a list so that it is easy to read and edit: a short block for each item, an empty line between them,
    and a wider gap between groups. rows says which things share a line."""
    blocks, last = [], None
    for item in items:
        rest = [[k] for k in item if not any(k in row for row in rows)]
        lines = [", ".join(f"{json.dumps(k)}: {json.dumps(item[k], ensure_ascii=False)}" for k in row if k in item) for row in rows + rest]
        gap = "\n\n" if group and blocks and item.get(group) != last else ""
        blocks.append(gap + "  {\n    " + ",\n    ".join(line for line in lines if line) + "\n  }")
        last = item.get(group)
    path.write_text("[\n" + ",\n\n".join(blocks) + "\n]\n", encoding="utf-8", newline="\n")
