"""Download and size the part and model photos listed in photos.psv.

Usage: python3 handbook/fetch_photos.py [--force]

Rows whose `source` is a Wikimedia Commons file page are fetched here: missing
files (or all, with --force) come down as 960px Commons thumbnails, fitted to an 800x600
frame (photos far from 4:3 sit on a blurred copy of themselves) and saved as
WebP in handbook/photos/. Other rows are dealership reference photos, framed
by hand to the same 800x600 WebP and committed; this script skips them. Needs
Pillow; the page build itself does not.
"""
import argparse
import csv
import hashlib
import io
import time
import urllib.parse
import urllib.request
from pathlib import Path

from PIL import Image, ImageFilter, ImageOps

HERE = Path(__file__).resolve().parent
OUT = HERE / "photos"
SIZE = (800, 600)
UA = {"User-Agent": "handbook-photo-fetch/1.0 (educational handbook build)"}


def download(source):
    name = urllib.parse.unquote(source.rsplit("/File:", 1)[1]).replace(" ", "_")
    digest = hashlib.md5(name.encode()).hexdigest()
    quoted = urllib.parse.quote(name)
    base = f"https://upload.wikimedia.org/wikipedia/commons/{{}}{digest[0]}/{digest[:2]}/{quoted}"
    # A 960px thumbnail is a standard Commons size; files narrower than that only exist as originals.
    for url in (base.format("thumb/") + f"/960px-{quoted}", base.format("")):
        for attempt in range(6):
            try:
                with urllib.request.urlopen(urllib.request.Request(url, headers=UA), timeout=60) as resp:
                    return resp.read()
            except urllib.error.HTTPError as err:
                if err.code != 429:
                    break
                time.sleep(int(err.headers.get("retry-after") or 10) + 2)
    raise RuntimeError("could not download " + source)


def frame(data):
    img = ImageOps.exif_transpose(Image.open(io.BytesIO(data))).convert("RGB")
    ratio = img.width / img.height
    if 1.15 <= ratio <= 1.55:
        return ImageOps.fit(img, SIZE, Image.LANCZOS)
    back = ImageOps.fit(img, SIZE, Image.LANCZOS).filter(ImageFilter.GaussianBlur(24))
    back = Image.blend(back, Image.new("RGB", SIZE, (24, 40, 34)), 0.45)
    img.thumbnail(SIZE, Image.LANCZOS)
    back.paste(img, ((SIZE[0] - img.width) // 2, (SIZE[1] - img.height) // 2))
    return back


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--force", action="store_true")
    args = parser.parse_args()
    OUT.mkdir(exist_ok=True)
    with (HERE / "photos.psv").open(encoding="utf-8", newline="") as fh:
        rows = list(csv.DictReader(fh, delimiter="|"))
    for row in rows:
        if "commons.wikimedia.org/wiki/File:" not in row["source"]:
            continue
        target = OUT / row["file"]
        if target.exists() and not args.force:
            continue
        frame(download(row["source"])).save(target, "WEBP", quality=70, method=6)
        print("saved", target.name, target.stat().st_size // 1024, "KB")
        time.sleep(0.3)


if __name__ == "__main__":
    main()
