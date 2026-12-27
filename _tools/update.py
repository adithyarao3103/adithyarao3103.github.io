"""Updates the travel page and the sketches page, then offers to publish. Started by UPDATE.bat."""
import subprocess
import sys

try:
    import numpy, PIL  # noqa: F401
except ImportError:
    sys.exit("This needs Pillow and NumPy. Install them with:  python -m pip install Pillow numpy")

import sketches
import travel
from common import SITE, notes, yes

FILES = travel.FILES + sketches.FILES


def git(*command):
    return subprocess.run(["git", "-C", str(SITE), *command], capture_output=True, text=True, encoding="utf-8")


def publish():
    if not git("ls-files", "_tools/update.py").stdout.strip():
        print("\nThis new setup is not online yet, so there is nothing to publish to.")
        return
    if not git("status", "--porcelain", "--", *FILES).stdout.strip():
        print("\nNothing new to publish.")
        return
    if not yes("\nPut this on your website now?"):
        print("Not published. Run UPDATE.bat again whenever you want to.")
        return
    for command in (["add", "--", *FILES], ["commit", "-m", "Update travels and sketches", "--", *FILES], ["push"]):
        result = git(*command)
        if result.returncode:
            print(f"This did not work (git {command[0]}):\n{result.stderr or result.stdout}")
            return
    print("Published. The website shows it in a minute or two.")


places, photos = travel.update()
drawings, new = sketches.update()
print(f"\nCities: {places}, with {photos} new photo{'' if photos == 1 else 's'}.")
print(f"Sketches: {drawings}, {new} of them new or changed.")
for note in notes:
    print("  -", note)
publish()
