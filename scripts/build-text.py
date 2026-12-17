#!/usr/bin/env python3
"""Reads the project text from your Google Sheet and writes content/sheet-data.json,
which the website uses for the project list, order, descriptions, details and the
Client Work filter.

GitHub runs this by itself every time it publishes. To preview locally, run it
from the main folder:

    python3 scripts/build-text.py        (Mac)
    python scripts/build-text.py         (Windows)

Offline testing with a CSV file you exported yourself:

    python3 scripts/build-text.py --file my-export.csv
"""
import csv, io, json, os, re, sys, time, urllib.error, urllib.request

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
CONFIG = os.path.join(ROOT, 'scripts', 'sheet-config.json')
PROJECTS = os.path.join(ROOT, 'content', 'projects.json')
OUT = os.path.join(ROOT, 'content', 'sheet-data.json')
SLUG_RE = re.compile(r'^[a-z0-9-]+$')


def die(msg):
    print('ERROR:', msg)
    sys.exit(1)


def sheet_url(cfg):
    url = 'https://docs.google.com/spreadsheets/d/%s/export?format=csv' % cfg['sheet_id']
    if str(cfg.get('gid') or '').strip():
        url += '&gid=%s' % str(cfg['gid']).strip()
    return url


def download(url):
    last = None
    for attempt in range(1, 4):
        try:
            req = urllib.request.Request(url, headers={'User-Agent': 'Mozilla/5.0 (site-build)'})
            with urllib.request.urlopen(req, timeout=30) as r:
                text = r.read().decode('utf-8-sig')
            head = text.lstrip()[:300].lower()
            if head.startswith('<!doctype html') or '<html' in head:
                die('Google sent back a web page instead of the spreadsheet. In the sheet, click Share and set '
                    'General access to "Anyone with the link" (Viewer), then try again.')
            return text
        except urllib.error.HTTPError as e:
            last = 'HTTP %s %s' % (e.code, e.reason)
            if e.code in (401, 403, 404):
                break
        except Exception as e:      # network trouble: try again
            last = str(e)
        time.sleep(2 * attempt)
    die('Could not download the sheet (%s). Check that the sheet is shared as "Anyone with the link" (Viewer) '
        'and that the sheet_id in scripts/sheet-config.json is right.' % last)


def norm(h):
    return re.sub(r'\s+', ' ', (h or '').strip().lower())


def clean_url(u):
    u = (u or '').strip()
    if not u:
        return ''
    if re.match(r'^[a-z][a-z0-9+.-]*:', u, re.I):      # https:, mailto:, tel: ...
        return u
    if u.startswith(('/', '#', './', '../', 'assets/')):
        return u
    return 'https://' + u                              # "example.com" -> "https://example.com"


def existing_images():
    """Hand-written image lists in projects.json (custom order, ratio, alt) are kept."""
    try:
        with open(PROJECTS, encoding='utf-8') as f:
            data = json.load(f)
        return {p['slug']: p['images'] for g in data['groups'] for p in g['projects'] if p.get('images')}, \
               {p['slug'] for g in data['groups'] for p in g['projects']}
    except Exception:
        return {}, set()


def main():
    if '--file' in sys.argv:
        path = sys.argv[sys.argv.index('--file') + 1]
        with open(path, encoding='utf-8-sig') as f:
            text = f.read()
        print('Reading', path)
    else:
        with open(CONFIG, encoding='utf-8') as f:
            cfg = json.load(f)
        url = sheet_url(cfg)
        print('Downloading the sheet...')
        text = download(url)

    rows = list(csv.reader(io.StringIO(text)))
    if not rows:
        die('The sheet is empty.')
    header = [norm(h) for h in rows[0]]
    col = {name: i for i, name in enumerate(header) if name}
    for need in ('group', 'title', 'slug'):
        if need not in col:
            die('The first row of the sheet must have a column called "%s". Found: %s' % (need, ', '.join(h for h in header if h)))

    def cell(row, name):
        i = col.get(name)
        v = row[i] if i is not None and i < len(row) else ''
        return v.replace('\r\n', '\n').replace('\r', '\n').strip()

    manual_images, old_slugs = existing_images()
    groups, order, seen = {}, [], {}
    errors, warnings = [], []

    for n, row in enumerate(rows[1:], start=2):
        title, slug, group = cell(row, 'title'), cell(row, 'slug'), cell(row, 'group')
        if not any((title, slug, group, cell(row, 'description'))):
            continue                                   # blank spare row
        if not title:
            errors.append('Row %d has no Title.' % n); continue
        if not slug or not SLUG_RE.match(slug):
            errors.append('Row %d (%s): the Slug "%s" must use only lowercase letters, numbers and hyphens.' % (n, title, slug)); continue
        if slug in seen:
            errors.append('Row %d (%s): the Slug "%s" is already used by row %d.' % (n, title, slug, seen[slug])); continue
        if not group:
            errors.append('Row %d (%s) has no Group.' % (n, title)); continue
        seen[slug] = n

        wt = cell(row, 'work type')
        work = ''
        if wt:
            if wt.lower() == 'client work':
                work = 'Client Work'
            else:
                warnings.append('Row %d (%s): Work type "%s" is not recognised (use Client Work or leave empty), so it was ignored.' % (n, title, wt))

        details = []
        link_text = re.sub(r'\s+', ' ', cell(row, 'link text'))
        link_url = clean_url(cell(row, 'link url'))
        if link_text:
            details.append({'text': link_text, 'url': link_url} if link_url else link_text)
        elif link_url:
            warnings.append('Row %d (%s): there is a Link URL but no Link text, so the link was ignored.' % (n, title))
        for name in ('format', 'media', 'details'):
            for line in cell(row, name).split('\n'):
                if line.strip():
                    details.append(line.strip())

        proj = {'title': title, 'slug': slug}
        if work:
            proj['workType'] = work
        proj['description'] = cell(row, 'description')
        proj['details'] = details
        proj['images'] = manual_images.get(slug, [])
        if group not in groups:
            groups[group] = []; order.append(group)
        groups[group].append(proj)

    if errors:
        print('The sheet has problems, so nothing was published:')
        for e in errors:
            print('  -', e)
        sys.exit(1)
    if not seen:
        die('No projects were found in the sheet.')

    data = {'groups': [{'label': g, 'projects': groups[g]} for g in order]}
    with open(OUT, 'w', encoding='utf-8') as f:
        json.dump(data, f, indent=2, ensure_ascii=False)
        f.write('\n')

    total = sum(len(v) for v in groups.values())
    clients = sum(1 for g in groups.values() for p in g if p.get('workType'))
    print('Wrote content/sheet-data.json: %d project(s), %d marked Client Work.' % (total, clients))
    for g in order:
        print('  %-20s %d' % (g, len(groups[g])))
    gone = sorted(old_slugs - set(seen))
    if gone:
        print('Note: in projects.json but not in the sheet (ignored): ' + ', '.join(gone))
    for w in warnings:
        print('WARNING:', w)


if __name__ == '__main__':
    main()
