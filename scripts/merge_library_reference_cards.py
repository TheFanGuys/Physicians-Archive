"""Merge the editorial library card batch and register its documented source plates.

Renders are supplied from the already-ingested facsimiles (see data/library-reference-cards.md).
No download, ingestion, or change to the set of readable editions is performed here.
"""
from pathlib import Path
import gzip
import json

root = Path(__file__).resolve().parents[1]
data = root / 'public/data'
topics_file = data / 'topics.json'
editions_file = data / 'editions.json'
topics = {t['id']: t for t in json.loads(topics_file.read_text())}
editions = json.loads(editions_file.read_text())
books = {b['id']: b for b in editions}
needed = set()
batch = {}
for number, line in enumerate((root / 'data/library-reference-cards.psv').read_text().splitlines(), 1):
    if not line or line.startswith('#'):
        continue
    id, category, title, kind, aliases, meaning, summary, refs, related, plate = line.split('|')
    assert id and id not in batch, (number, id)
    def citation(value, *, illustration=False):
        book, page, label = value.split(':', 2)
        page = int(page)
        assert 1 <= page <= books[book]['pages'] and label, (number, book, page)
        if not illustration:
            needed.add(book)
        return dict(book=book, page=page, label=label)
    t = dict(id=id, category=category, title=title, summary=summary,
             refs=[citation(value) for value in refs.split(';')],
             reference=dict(kind=kind, meaning=meaning, aliases=aliases.split(','), related=related.split(',')))
    if plate:
        p = t['plate'] = citation(plate, illustration=True)
        asset = f"assets/books/{p['book']}/{p['page']}.webp"
        assert (root / 'public' / asset).stat().st_size > 10000, asset
        books[p['book']]['scans'][str(p['page'])] = asset
    batch[id] = t

pages = {b: [page for part in books[b]['ocrParts'] for page in json.loads(gzip.decompress((data / part).read_bytes()))] for b in needed}
topics.update(batch)
for t in batch.values():
    assert set(t['reference']['related']) <= topics.keys(), t['id']
    for r in t['refs']:
        assert pages[r['book']][r['page'] - 1].strip(), r

def save(path, data):
    path.write_text(json.dumps(data, ensure_ascii=False, indent=2) + '\n')

editions_file.write_text(json.dumps(editions, ensure_ascii=False, separators=("," , ":")) + "\n")
save(topics_file, list(topics.values()))
save(root / 'data/reading-notes.json', list(topics.values()))
print(f"Editorial cards: {len(batch)} ({sum('plate' in t for t in batch.values())} with source plates), {len(topics)} total.")
