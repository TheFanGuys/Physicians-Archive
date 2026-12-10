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
 assert len(pack)==b['pages']
 date=b.get('datePage',b['titlePage'])
 if b.get('dateEvidence') in ('title-facsimile','dated-catalog-record'):
  assert str(date) in b['scans'] and len(b['notes'])>50
 else:
  assert b.get('dateToken',str(b['year'])) in re.sub(r'[^A-Z0-9]','',pack[date-1].upper())
 assert all((Path('docs')/x).exists() for x in b['scans'].values())
 assert len(b['sha256'])==64
 known[b['id']]=len(pack);texts[b['id']]=pack
assert len(c['rows'])==len({r['id'] for r in c['rows']})==63
assert len(known)==len(books)+1 and len(known)>=10 and sum(known.values())==c['stats']['scansTotal']
assert known['scudder-1870']==264 and known['still-1899']==289 and known['rafinesque-1828']==660
assert c['stats']['acquired']==len({b['row'] for b in books if not b.get('partialReason')}|{'B009'}) and c['stats']['acquired']>=8
assert len(topics)==len({t['id'] for t in topics}) and len(topics)>=118
assert len([t for t in topics if t['category']=='anatomy'])>=29
assert len([t for t in topics if 'botanical' in t])>=6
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
  if ref.get('view')=='plate': assert str(ref['page']) in by_id[ref['book']]['scans']
  else: assert texts[ref['book']][ref['page']-1].strip()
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
assert len([t for t in topics if t.get('reference')])>=23
assert all(set(t.get('reference',{}).get('related',[]))<={x['id'] for x in topics} for t in topics)

if b:=by_id.get('culpeper-1652'):
 assert b['ocrSource']=='eebo-tcp-1652' and len(b['transcriptionSHA256'])==64
 assert 'Adders Tongue' in texts[b['id']][32] and 'ALPHABETICAL CATALOGUE' in texts[b['id']][191]

assert c['stats'].get('partial',0)==len({b['row'] for b in books}-{b['row'] for b in books if not b.get('partialReason')})

# Batch 09: substitutes and incomplete scans must not silently satisfy exact edition requests.
batch9 = json.loads(Path('data/verified-reading-batch-09.json').read_text())
rows = {r['id']:r for r in c['rows']}
for expected in batch9:
 b = by_id[expected['id']]
 assert b['year'] == expected['year'] and b['pages'] == expected['pages']
 assert b['partialReason'] and rows[b['row']]['status'] == 'Partially readable'
 assert str(b['datePage']) in b['scans']
 assert b['renditionLabel'] and len(index[b['id']]['contents']) >= 3
 for page, token in expected['anchors']:
  assert token in ' '.join(texts[b['id']][page-1].lower().split())
assert len({b['row'] for b in books} | {'B009'}) == len(c['rows'])
