"""Attach precise cross-edition comparisons to existing high-use cards."""
import json
from pathlib import Path
root=Path(__file__).resolve().parents[1]
p=root/'public/data/topics.json'
topics=json.loads(p.read_text())
by_id={t['id']:t for t in topics}
ed={b['id']:b['pages'] for b in json.loads((root/'public/data/editions.json').read_text())}
for row in (root/'data/reader-first-comparisons.psv').read_text().splitlines():
    id,b,page,subject,text=row.split('|'); page=int(page)
    assert 1<=page<=ed[b]
    t=by_id[id]
    if not any(r['book']==b and r['page']==page for r in t.get('historicalUses',[])):
        t.setdefault('historicalUses',[]).append(dict(book=b,page=page,subject=subject,text=text))
    if not any(r['book']==b and r['page']==page for r in t['refs']):
        t['refs'].append(dict(book=b,page=page,label=subject))
out=json.dumps(topics,ensure_ascii=False,indent=2)+'\n'
p.write_text(out)
(root/'data/reading-notes.json').write_text(out)
