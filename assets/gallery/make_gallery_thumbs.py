#!/usr/bin/env python3
"""Create small grid thumbnails for the gallery.

Usage:  pip install pillow
        python3 scripts/make_gallery_thumbs.py assets/gallery

Writes assets/gallery/thumbs/<name>.jpg (max 600px on the long side, EXIF-rotated).
Skips images whose thumbnail is already newer than the original.
Full-size files are left untouched; the lightbox still shows them.
"""
import os
import sys

from PIL import Image, ImageOps

SRC = sys.argv[1] if len(sys.argv) > 1 else "assets/gallery"
DST = os.path.join(SRC, "thumbs")
EXTS = (".jpg", ".jpeg", ".png", ".webp", ".gif", ".avif")
MAX_SIDE = 600

os.makedirs(DST, exist_ok=True)
made = skipped = 0
for name in sorted(os.listdir(SRC)):
    if not name.lower().endswith(EXTS):
        continue
    src_path = os.path.join(SRC, name)
    stem = os.path.splitext(name)[0]
    out_path = os.path.join(DST, stem + ".jpg")
    if os.path.exists(out_path) and os.path.getmtime(out_path) >= os.path.getmtime(src_path):
        skipped += 1
        continue
    with Image.open(src_path) as im:
        im = ImageOps.exif_transpose(im).convert("RGB")
        im.thumbnail((MAX_SIDE, MAX_SIDE), Image.LANCZOS)
        im.save(out_path, "JPEG", quality=80, optimize=True, progressive=True)
    made += 1
    print(f"thumb: {name}")
print(f"done: {made} created, {skipped} up to date")
