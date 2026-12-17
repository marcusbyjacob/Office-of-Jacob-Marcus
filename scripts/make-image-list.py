#!/usr/bin/env python3
"""Looks inside every folder in images/ and writes content/images.json:
a list of the picture files found for each project, in natural order (01, 02, ... 10).

GitHub runs this by itself every time you publish. To see new images in a local
preview, run it yourself from the main folder:

    python3 scripts/make-image-list.py        (Mac)
    python scripts/make-image-list.py         (Windows)
"""
import json, os, re, sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
IMAGES = os.path.join(ROOT, 'images')
PROJECTS = os.path.join(ROOT, 'content', 'projects.json')
SHEET_DATA = os.path.join(ROOT, 'content', 'sheet-data.json')
OUT = os.path.join(ROOT, 'content', 'images.json')

PICTURES = {'.jpg', '.jpeg', '.png', '.webp', '.gif', '.avif', '.svg'}
SKIP = {'put-images-here.txt', '.ds_store', '.gitkeep', 'thumbs.db', 'desktop.ini'}


def natural(name):
    # "2.jpg" sorts before "10.jpg"
    return [int(t) if t.isdigit() else t.lower() for t in re.split(r'(\d+)', name)]


def known_slugs():
    for path in (SHEET_DATA, PROJECTS):      # the sheet's list wins; projects.json is the fallback
        try:
            with open(path, encoding='utf-8') as f:
                data = json.load(f)
            return {p['slug'] for g in data['groups'] for p in g['projects']}
        except Exception:
            continue
    return None


def main():
    if not os.path.isdir(IMAGES):
        print('No images folder found at', IMAGES)
        return
    slugs = known_slugs()
    result, warnings = {}, []

    for folder in sorted(os.listdir(IMAGES)):
        path = os.path.join(IMAGES, folder)
        if folder.startswith('.') or not os.path.isdir(path):
            continue
        found = []
        for name in os.listdir(path):
            full = os.path.join(path, name)
            if name.startswith('.') or name.lower() in SKIP:
                continue
            if os.path.isdir(full):
                warnings.append('images/%s/%s is a folder inside a project folder, so it was ignored.' % (folder, name))
            elif os.path.splitext(name)[1].lower() in PICTURES:
                found.append(name)
            else:
                warnings.append('images/%s/%s is not a picture type the site can show (use JPG, PNG, WebP or GIF), so it was ignored.' % (folder, name))
        found.sort(key=natural)
        if found:
            result[folder] = found
            if slugs is not None and folder not in slugs:
                warnings.append('images/%s has pictures, but no project in the sheet has the slug "%s". Check the folder name.' % (folder, folder))

    with open(OUT, 'w', encoding='utf-8') as f:
        json.dump(result, f, indent=2, ensure_ascii=False)
        f.write('\n')

    total = sum(len(v) for v in result.values())
    print('Wrote content/images.json: %d image(s) across %d project(s).' % (total, len(result)))
    for folder, files in result.items():
        print('  %-40s %d' % (folder, len(files)))
    for w in warnings:
        print('WARNING:', w)


if __name__ == '__main__':
    main()
