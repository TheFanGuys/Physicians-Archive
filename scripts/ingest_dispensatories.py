#!/usr/bin/env python3
"""Ingest three authenticated IA scans from a local archive folder."""
import csv, gzip, hashlib, json, sys, xml.etree.ElementTree as ET
from pathlib import Path
import fitz
BASE=Path(sys.argv[1]); OUT=Path('public')
RECORDS=[
 ('king-1854','B017','61660590R.nlm.nih.gov','The American Eclectic Dispensatory','John King',1854,'Moore, Wilstach & Keys','National Library of Medicine',9,1404,'25691acf35f728eae95a976e9bbd9062664acfd4','The NLM copy is missing printed page 1391. Every page present in this scan is indexed.',[9,12,13,14]),
 ('king-1905-v1','B027','kingsamericandis01kinguoft','King’s American Dispensatory · Volume I','Harvey Wickes Felter and John Uri Lloyd',1905,'Ohio Valley Company','University of Toronto, Gerstein Science Information Centre',7,964,'a07b61095727a1f22f44b412e188ccb0d7bf93ed','',[7,9,13,17,687,688]),
 ('king-1905-v2','B027','kingsamericandis02kinguoft','King’s American Dispensatory · Volume II','Harvey Wickes Felter and John Uri Lloyd',1905,'Ohio Valley Company','University of Toronto, Gerstein Science Information Centre',7,1348,'cf7204417d165ce6762e4d4c5ec91446dd9f319b','',[7,9,15,19,364,365]),
]
editions=[]
for k,row,source,title,author,year,publisher,credit,title_page,expected,sha1,warning,picture_pages in RECORDS:
 path=BASE/(source+'.pdf')
 with path.open('rb') as f: assert hashlib.file_digest(f,'sha1').hexdigest()==sha1
 with path.open('rb') as f: sha256=hashlib.file_digest(f,'sha256').hexdigest()
 doc=fitz.open(path)
 assert len(doc)==expected and str(year) in "".join(doc[title_page-1].get_text().split())
 if k=='king-1854':
  pages=[]
  for _,el in ET.iterparse(BASE/'61660590R_djvu.xml',events=('end',)):
   if el.tag=='OBJECT':
    pages.append('\n'.join(' '.join((w.text or '') for w in line.iter('WORD')) for line in el.iter('LINE')));el.clear()
  assert 'DISPENSATORY' in pages[title_page-1].upper() and str(year) in "".join(pages[title_page-1].split()),pages[title_page-1][:200]
 else:
  pages=(BASE/(source+'.txt')).read_text().split('\f')
  if not pages[-1]:pages.pop()
 assert len(pages)==expected,(k,len(pages),expected)
 shards=[]
 for j in range(0,len(pages),220):
  filename=f'{k}-{j//220+1:02}.json.gz'
  payload=json.dumps(pages[j:j+220],ensure_ascii=False,separators=(',',':')).encode()
  (OUT/'data'/filename).write_bytes(gzip.compress(payload,mtime=0))
  shards.append(filename)
 thumb_dir=OUT/'assets'/'books'/k;thumb_dir.mkdir(parents=True,exist_ok=True)
 scans={}
 for i in picture_pages:
  pix=doc[i-1].get_pixmap(matrix=fitz.Matrix(.55,.55),alpha=False)
  pix.save(str(thumb_dir/f'{i}.jpg'),jpg_quality=75)
  scans[str(i)]=f'assets/books/{k}/{i}.jpg'
 editions.append(dict(id=k,row=row,title=title,author=author,year=year,publisher=publisher,contributor=credit,titlePage=title_page,pages=expected,ocrParts=shards,scans=scans,source='https://archive.org/details/'+source,sha256=sha256,notes=warning,rights='Public domain in the United States',transcription='Uncorrected source OCR; printed page mapping not certified.'))
 doc.close()
 print(k,expected,sha256)
def write(path,data):Path(path).write_text(json.dumps(data,ensure_ascii=False,separators=(',',':'))+'\n')
write(OUT/'data'/'editions.json',editions)
write('data/edition-ledger.json',editions)
p=Path('data/reconciliation.csv')
with p.open(newline='') as f: rows=list(csv.DictReader(f))
for r in rows:
 if r['id']=='B017':r.update(status='Searchable in archive; holding missing printed page 1391',verified_edition='John King, The American Eclectic Dispensatory (1854)',download_url='https://archive.org/download/61660590R.nlm.nih.gov/61660590R.pdf',sha256=editions[0]['sha256'],notes='Exact requested edition; seek a complete second holding. Existing 1,404 scan pages mapped to IA DjVu OCR.')
 if r['id']=='B027':r.update(status='Both volumes searchable in archive',verified_edition='Harvey Wickes Felter and John Uri Lloyd, King’s American Dispensatory (1905), vols. I–II',download_url='',sha256='',notes='See edition-ledger.json for volume-specific sources, checksums and scan page counts.')
with p.open('w',newline='') as f:
 w=csv.DictWriter(f,fieldnames=list(rows[0]),lineterminator="\n");w.writeheader();w.writerows(rows)
p=OUT/'data'/'catalog.json';d=json.loads(p.read_text())
d['rows']=rows
d['stats']['acquired']=1+len({e['row'] for e in editions})
d['stats']['scansTotal']=d['stats']['pages']+sum(e['pages'] for e in editions)
d['editionIndex']='editions.json'
d['topicIndex']='topics.json'
write(p,d)
