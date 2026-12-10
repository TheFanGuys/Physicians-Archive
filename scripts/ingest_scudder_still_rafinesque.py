#!/usr/bin/env python3
"""Index three exact public-domain holdings from local IA PDF and matching DjVu OCR."""
import csv,gzip,hashlib,io,json,re,sys,xml.etree.ElementTree as ET
from pathlib import Path
import fitz
from PIL import Image
src=Path(sys.argv[1])
data=Path('public/data')
specs=[
 ('scudder-1870','B020','specificmedicati1870scud','Specific Medication and Specific Medicines','John M. Scudder',1870,'Wilstach, Baldwin & Co., printers','Francis A. Countway Library of Medicine / Medical Heritage Library',9,264,11,'d5efd7b182939232ab71dff632f2ed1e58be781ad90b0bff8e454e822dc194a7','6168808ee35980c1eaf69035d5e9b9c5058c9ff9','https://wellcomecollection.org/works/f4svcf45',[(9,'Title page'),(11,'Preface'),(15,'Theory of specific medication'),(39,'Preparation of remedies'),(41,'Office pharmacy'),(43,'Classification of remedies'),(60,'Hemlock spruce'),(107,'Pipsissewa'),(247,'Index')],[9,15,41,60,107]),
 ('still-1899','B057','philosophyosteo00stilgoog','Philosophy of Osteopathy','Andrew Taylor Still',1899,'Published by the author','Lane Medical Library, Stanford University / Google Books',12,289,14,'03570f92472544567e15dc091022c0a45947ca8005d97b2bc790db9a4ed195a0','9fb3660481c94f0b1d97ad30fb4ba598aa19f65f','https://wellcomecollection.org/works/p3jrma4e',[(12,'Title page'),(14,'Preface'),(16,'Table of contents'),(22,'Introductory remarks'),(54,'The head'),(172,'The fascia'),(269,'Concluding remarks'),(281,'The American School of Osteopathy')],[11,12,14,172]),
 ('rafinesque-1828','B037','mobot31753000788254','Medical Flora · Volumes I–II (1828–1830)','C. S. Rafinesque',1828,'Atkinson & Alexander / Samuel C. Atkinson','Peter H. Raven Library, Missouri Botanical Garden / Biodiversity Heritage Library',3,660,6,'bc478b8b4e6dd58228d92b1a73b0ed1ba6105021a2bf9fa0d12e5db50620c5a7','6292dcb78456e3e18e08f9ce59d5b59b8aba7938','https://www.biodiversitylibrary.org/item/10237',[(3,'Volume I title page (1828)'),(6,'Introduction to Volume I'),(11,'Earlier illustrated works'),(337,'Volume II title page (1830)'),(370,'Buckbean'),(407,'Pyrola and Chimaphila'),(414,'Bloodroot')],[3,11,337,370,407,414,623,643,660])
]
def get(p):return json.loads(Path(p).read_text())
def put(p,d):Path(p).write_text(json.dumps(d,ensure_ascii=False,separators=(',',':'))+'\n')
def hashof(path,a):
 with path.open('rb') as f:return hashlib.file_digest(f,a).hexdigest()
editions=get(data/'editions.json')
index=get(data/'reading-index.json')
new=[]
for id,row,ia,title,author,year,publisher,credit,tp,total,start,sha,xmlsha,record,toc,selected in specs:
 pdf=src/(ia+'.pdf'); xml=src/(ia+'_djvu.xml')
 assert sha==hashof(pdf,'sha256') and xmlsha==hashof(xml,'sha1')
 with fitz.open(pdf) as doc:
  assert len(doc)==total
  objects=list(ET.parse(xml).getroot().iter('OBJECT'))
  pages=['\n'.join(' '.join(w.text or '' for w in ln.iter('WORD')) for ln in obj.iter('LINE')) for obj in objects]
  assert len(pages)==total
  match=re.sub(r'[^A-Z0-9]','',pages[tp-1].upper())
  if id.startswith('scudder'):
   assert 'SPECIFICMEDICATION' in match and '1870' in doc[tp-1].get_text()
  elif id.startswith('still'):assert 'PHILOSOPHYOFOSTEOPATHY' in match and '1899' in match,(id,match[:300])
  else:
   assert 'MEDICALFLORA' in match and '1828' in re.sub(r'[^0-9]','',pages[3])
   assert '1830' in pages[336] and 'VOLUME THE SECOND' in ' '.join(pages[336].split()).upper()
   # The 1828 title imprint is obscured in OCR but was checked on the actual scan.
   pages[tp-1]='MEDICAL FLORA; OR, MANUAL OF THE MEDICAL BOTANY OF THE UNITED STATES OF NORTH AMERICA.\n\nVolume the First. By C. S. Rafinesque. Philadelphia: Atkinson & Alexander, 1828.\n\n[Source OCR follows]\n'+pages[tp-1]
  assert pages[start-1].strip()
  if id.startswith('still'):pages[0]='' # Google branding/access notice, not part of Still’s work.
  shards=[]
  for j in range(0,total,80):
   f=f'{id}-{j//80+1:02}.json.gz';shards.append(f)
   (data/f).write_bytes(gzip.compress(json.dumps(pages[j:j+80],ensure_ascii=False,separators=(',',':')).encode(),mtime=0))
  pictures={}
  for n in selected:
   page=doc[n-1];k=1120/page.rect.height
   pix=page.get_pixmap(matrix=fitz.Matrix(k,k),alpha=False)
   dest=f'assets/books/{id}/{n}.webp'
   path=Path('public')/dest;path.parent.mkdir(parents=True,exist_ok=True)
   Image.open(io.BytesIO(pix.tobytes('png'))).save(path,'WEBP',quality=78,method=5)
   pictures[str(n)]=dest
  original=f'https://archive.org/download/{ia}/{ia}.pdf'
  new.append(dict(id=id,row=row,title=title,author=author,year=year,publisher=publisher,contributor=credit,titlePage=tp,pages=total,ocrParts=shards,scans=pictures,source=record,original=original,sha256=sha,notes='',rights='Historical work: public domain in the United States',transcription='Source OCR, not fully proofread. Page jumps refer to the digital edition.'))
  index[id]=dict(start=start,contents=[dict(label=label,page=n) for n,label in toc])
eds=[x for x in editions if x['id'] not in {e['id'] for e in new}]+new
put(data/'editions.json',eds)
put('data/edition-ledger.json',eds)
put(data/'reading-index.json',index)
rec=Path('data/reconciliation.csv')
with rec.open(newline='') as f:rows=list(csv.DictReader(f))
for r in rows:
 if match:=next((e for e in new if r['id']==e['row']),None):
  r.update(status='Searchable in archive',verified_edition=f'{match["author"]}, {match["title"]} ({match["year"]})',download_url=match['original'],sha256=match['sha256'],notes='Exact edition; original holding details, selected original pages and page-aligned OCR are preserved in the edition ledger.')
with rec.open('w',newline='') as f:
 wr=csv.DictWriter(f,fieldnames=list(rows[0]),lineterminator='\n');wr.writeheader();wr.writerows(rows)
c=get(data/'catalog.json');c['rows']=rows;c['stats']['acquired']=len({x['row'] for x in eds}|{'B009'});c['stats']['scansTotal']=c['stats']['pages']+sum(e['pages'] for e in eds)
put(data/'catalog.json',c)
print(c['stats'])
