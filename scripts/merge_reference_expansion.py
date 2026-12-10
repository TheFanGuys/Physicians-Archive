"""Add editorial reader cards keyed to original archive page ordinals."""
import collections
import json
import re
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
BOOKS = {
    'K':'king-1858','T':'trall-1854','S':'scudder-1870','B1':'bigelow-1817-v1',
    'B2':'bigelow-1818-v2','B3':'bigelow-1820-v3','D':'king-1905-v1','D0':'king-1854',
}
target = ROOT / 'public/data/topics.json'
existing = json.loads(target.read_text())
index = {x['id']: x for x in existing}
new = {}
for line in (ROOT / 'data/reference-expansion.psv').read_text().splitlines():
    if not line.strip():
        continue
    if line.startswith('@'):
        category, kind = line[1:].split('|')
        continue
    key, title, aliases, meaning, summary, pointers, related = line.split('|')
    refs = []
    for pointer in pointers.split(';'):
        locator, label = pointer.split(':', 1)
        code, page = re.fullmatch(r'(B[123]|D0|[KTSD])(\d+)', locator).groups()
        refs.append(dict(book=BOOKS[code], page=int(page), label=label))
    assert key not in new and len(refs) >= 2
    assert len(summary.split()) >= 23 and len(meaning.split()) >= 14
    new[key] = dict(id=key, category=category, title=title, summary=summary, refs=refs,
                    reference=dict(kind=kind, meaning=meaning, aliases=aliases.split(','),
                                   related=related.split(',')))
index.update(new)
for topic in index.values():
    for related in topic.get('reference', {}).get('related', []):
        assert related in index and related != topic['id'], (topic['id'], related)
encoded = json.dumps(list(index.values()), ensure_ascii=False, indent=2)+'\n'
target.write_text(encoded)
(ROOT / 'data/reading-notes.json').write_text(encoded)
print('Added batch:',len(new), dict(collections.Counter(t['category'] for t in new.values())))
print('Catalog total:',len(index), dict(collections.Counter(t['category'] for t in index.values())))
