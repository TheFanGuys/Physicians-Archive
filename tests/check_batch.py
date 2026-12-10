import gzip, json, re
from pathlib import Path
d=Path('docs/data')
def load(n):return json.loads((d/n).read_text())
c=load('catalog.json'); books=load('editions.json'); topics=load('topics.json')
base=[p for f in c['ocrParts'] for p in load(f)]
known={'king-1858':len(base)}
texts={'king-1858':base}
for b in books:
 pack=[page for f in b['ocrParts'] for page in json.loads(gzip.decompress((d/f).read_bytes()))]
 assert len(pack)==b['pages'] and str(b['year']) in re.sub(r'\s+','',pack[b['titlePage']-1])
 assert all((Path('docs')/x).exists() for x in b['scans'].values())
 assert len(b['sha256'])==64
 known[b['id']]=len(pack);texts[b['id']]=pack
assert len(c['rows'])==len({r['id'] for r in c['rows']})==63
assert len(known)==8 and sum(known.values())==c['stats']['scansTotal']==5404
assert c['stats']['acquired']==5
assert len(topics)==33 and len({t['id'] for t in topics})==33
assert len([t for t in topics if 'botanical' in t])==3
by_id={b['id']:b for b in books}
assert by_id['bigelow-1817-v1']['pdfOffset']==6
assert '1974' not in texts['bigelow-1817-v1'][0]
for b in books:
 for j in b.get('contents',[]):
  assert 1<=j['page']<=b['pages'] and texts[b['id']][j['page']-1].strip()
for topic in topics:
 if b:=topic.get('botanical'):
  assert (Path('docs')/b['art']).stat().st_size>10000
  assert set(b['related'])<={t['id'] for t in topics}
 if plate:=topic.get('plate'):
  assert str(plate['page']) in by_id[plate['book']]['scans']
 for ref in topic['refs']:
  assert 1<=ref['page']<=known[ref['book']]
  assert texts[ref['book']][ref['page']-1].strip()
assert not list(Path('docs').rglob('*.pdf'))
assert len(list(Path('docs/_astro').glob('*.js')))==1
print('Verified:',len(c['rows']),'catalog records;',known,';',len(topics),'reading notes with valid internal citations.')
index=load('reading-index.json')
assert set(index)==set(known)
for key,b in index.items():
 assert 1<=b['start']<=known[key] and texts[key][b['start']-1].strip()
 assert [d['page'] for d in b['contents']]==sorted(d['page'] for d in b['contents'])
 for d1 in b['contents']:assert 1<=d1['page']<=known[key]
edits=load('corrected-pages.json')
assert sum(map(len,edits.values()))==23
for book,parts in edits.items():
 for page,txt in parts.items():assert 1<=int(page)<=known[book] and len(txt)>200
assert len([t for t in topics if t.get('reference')])==15
assert all(set(t.get('reference',{}).get('related',[]))<={x['id'] for x in topics} for t in topics)
