"""Merge checked source-linked editorial notes for reading batch 08."""
from pathlib import Path
import gzip,json
root=Path(__file__).resolve().parents[1]; d=root/'public/data'
topics=json.loads((d/'topics.json').read_text())
index={t['id']:t for t in topics}
books=json.loads((d/'editions.json').read_text())
pages={b['id']:[p for f in b['ocrParts'] for p in json.loads(gzip.decompress((d/f).read_bytes()))] for b in books}
catalog=json.loads((d/'catalog.json').read_text())
pages['king-1858']=[p for f in catalog['ocrParts'] for p in json.loads((d/f).read_text())]
def refs(text):
    links=[r.split(':',2) for r in text.split(';')]
    for b,p,label in links:
        assert 0<int(p)<=len(pages[b]) and pages[b][int(p)-1].strip(),(b,p,label)
    return [dict(book=b,page=int(p),label=label) for b,p,label in links]
for line in (root/'data/batch-08-source-notes.psv').read_text().splitlines():
    if not line or line.startswith('#'): continue
    if line.startswith('+'):
        id,extra,r=line[1:].split('|')
        entry=index[id]
        if not entry['summary'].endswith(extra):
            entry['summary']+=' '+extra
        for link in refs(r):
            if not any((x['book'],x['page'])==(link['book'],link['page']) for x in entry['refs']):
                entry['refs'].append(link)
    else:
        id,section,title,kind,aliases,meaning,summary,r,related=line.split('|')
        index[id]=dict(id=id,category=section,title=title,summary=summary,refs=refs(r),reference=dict(kind=kind,meaning=meaning,aliases=aliases.split(','),related=related.split(',')))
for t in index.values():
    for id in t.get('reference',{}).get('related',[]): assert id in index,(t['id'],id)
content=json.dumps(list(index.values()),ensure_ascii=False,indent=2)+'\n'
(d/'topics.json').write_text(content)
(root/'data/reading-notes.json').write_text(content)
print('Reference cards:',len(index))
