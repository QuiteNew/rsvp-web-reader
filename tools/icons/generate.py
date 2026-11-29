"""Writes the website's icons into public/icons/, drawn by the desktop app's code.

The desktop app's icon is a 256 pixel picture, assets/icons/app.png. The
desktop project measured the shapes in it and wrote store/make_icons.py,
which draws the same icon from those shapes at any size and can also give it
as an SVG. Its tests hold the drawing against app.png. This script loads that
file from a clone of the desktop repository and asks it for what the website
needs, so the web icon is the desktop's own icon and not a copy made by eye.

How to run it, from the root of the web repository:

    python -B tools/icons/generate.py --desktop PATH_TO_DESKTOP_CLONE

The desktop clone needs store/make_icons.py, which came with desktop commit
a7085f2. The icons in the repository were made from 33269d5 (version 4.2.0)
with Pillow 12.3.0, the version in the desktop's requirements.txt.

Rules this script keeps, the same as tools/fixtures/generate.py:

- It only reads the desktop repository. It writes nothing there, and it
  refuses to run if the output folder is inside it. Run it with -B so Python
  writes no __pycache__ there either (the script also switches that off
  itself, before it loads the desktop file).
- The output is the same on every run for the same desktop commit and the
  same Pillow version. If a file changes, one of those two changed.

What it writes:

- icon.svg: the icon as the desktop's svg_text() gives it, with one comment
  added that names the desktop commit. Browsers that can show an SVG in the
  tab use it, at any size.
- icon-32.png: the icon at 32 pixels, for browsers that cannot (Safari before
  version 26).
"""

import sys

sys.dont_write_bytecode = True

import argparse
import importlib.util
import subprocess
from pathlib import Path


def desktop_commit(desktop):
    """The commit the desktop clone is at. Reading it changes nothing there."""
    try:
        done = subprocess.run(
            ["git", "-C", str(desktop), "rev-parse", "--short", "HEAD"],
            capture_output=True, text=True, check=True,
        )
    except (OSError, subprocess.CalledProcessError):
        return "unknown"
    return done.stdout.strip()


def load_make_icons(desktop):
    """Loads the desktop's store/make_icons.py by its path. It is a script and
    not part of a package, so it cannot be imported by name."""
    path = desktop / "store" / "make_icons.py"
    spec = importlib.util.spec_from_file_location("desktop_make_icons", path)
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    return module


def svg_with_source(icons, commit):
    """The desktop's SVG, with a comment after the opening tag that says where
    it came from. The comment changes nothing in the picture."""
    text = icons.svg_text()
    end_of_tag = text.index(">") + 1
    note = (
        "<!-- The app icon of RSVP Desktop Reader. Written by tools/icons/generate.py "
        f"from the desktop's store/make_icons.py at commit {commit}. -->"
    )
    return text[:end_of_tag] + note + text[end_of_tag:]


def main():
    here = Path(__file__).resolve()
    arguments = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    arguments.add_argument("--desktop", required=True, help="path to a clone of rsvp-desktop-reader")
    arguments.add_argument(
        "--out", default=str(here.parents[2] / "public" / "icons"),
        help="folder to write the icons into (default: public/icons in this repository)",
    )
    options = arguments.parse_args()

    desktop = Path(options.desktop).resolve()
    out = Path(options.out).resolve()

    if not (desktop / "store" / "make_icons.py").is_file():
        sys.exit(
            f"{desktop} has no store/make_icons.py. It needs the desktop repository at "
            "commit a7085f2 or later."
        )
    if out == desktop or desktop in out.parents:
        sys.exit("The output folder is inside the desktop repository. Nothing may be written there.")

    commit = desktop_commit(desktop)
    icons = load_make_icons(desktop)
    out.mkdir(parents=True, exist_ok=True)

    svg = out / "icon.svg"
    # newline="\n" so the file has the same bytes on Windows.
    svg.write_text(svg_with_source(icons, commit), encoding="utf-8", newline="\n")
    print(svg)

    png = out / "icon-32.png"
    icons.render(32).save(png)
    print(png)

    import PIL

    print(f"From desktop commit {commit}, with Pillow {PIL.__version__}.")


if __name__ == "__main__":
    main()
