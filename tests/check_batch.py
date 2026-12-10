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
assert len(known)==4 and sum(known.values())==c['stats']['scansTotal']==4524
assert len(topics)==9
for topic in topics:
 for ref in topic['refs']:
  assert 1<=ref['page']<=known[ref['book']]
  assert texts[ref['book']][ref['page']-1].strip()
assert not list(Path('docs').rglob('*.pdf'))
assert len(list(Path('docs/_astro').glob('*.js')))==1
print('Verified:',len(c['rows']),'catalog records;',known,';',len(topics),'reading notes with valid internal citations.')
