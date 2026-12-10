#!/usr/bin/env python3
"""Add authenticated Bigelow and Trall scans without replacing earlier releases."""
import csv, gzip, hashlib, io, json, re, sys, xml.etree.ElementTree as ET
from pathlib import Path
import fitz
from PIL import Image

BASE=Path(sys.argv[1])
OUT=Path('public')
PUB='Cummings and Hilliard'
B='Missouri Botanical Garden / Biodiversity Heritage Library'
RECORDS=[
 ('bigelow-1817-v1','B034','mobot31753000788213','mobot31753000788213','American Medical Botany · Volume I','Jacob Bigelow',1817,PUB,B,7,214,6,'7f28c02c29e23e90c3ca96f407ee12a77ad674f7','fb5394ed9c9c17f5ff7c21e40df0ec546e0b90b1',[7,15,16,79,80,81,214], [('Preface',10),('Aim and method',15),('Bloodroot',80),('List of plants',214)]),
 ('bigelow-1818-v2','B034','mobot31753000788221','mobot31753000788221','American Medical Botany · Volume II','Jacob Bigelow',1818,PUB,B,1,215,0,'8f3e432113aac89f267f50577641382bbf36aff9','87f1d1ef389f22b211e0cdde3387b06c37f2747a',[1,3,4,13,14,16], [('Bigelow’s advertisement',3),('Preface',6),('Winter green / Pyrola umbellata',13)]),
 ('bigelow-1820-v3','B034','mobot31753000788239','mobot31753000788239','American Medical Botany · Volume III','Jacob Bigelow',1820,PUB,B,1,209,0,'3521cdb5814668df325f0e95803df981bdcb3a07','9bab060e7ca85b250c97b293fc3809f038d1e5ec',[1,2,57,58,59,63,206], [('Preface',2),('Gillenia',9),('Buckbean',58),('English index',206)]),
 ('trall-1854','B048','62421050R.nlm.nih.gov','62421050R','The New Hydropathic Cook-Book','R. T. Trall',1854,'Fowlers and Wells','U.S. National Library of Medicine / Medical Heritage Library',5,248,0,'c8babad32c36de4ce4980dd0376dce790151419b','fa8da6bcb80d78b6f93d80ea865c214282ccca87',[5,7,12,19,20,21,22,40,152,159,165,167,169,205,225,226], [('Preface',7),('Contents',19),('Maple sugar and sugar cane',40),('Bread and bread-making',152),('Cakes and biscuits',169),('Prepared fruits',205),('Index',225)]),
]
def digest(p,kind):
 with p.open('rb') as f: return hashlib.file_digest(f,kind).hexdigest()
def write(path,data):
 Path(path).write_text(json.dumps(data,ensure_ascii=False,separators=(',',':'))+'\n')
new=[]
for id,row,ia,stem,title,author,year,publisher,credit,tp,expected,offset,sha,xmlsha,scans,jumps in RECORDS:
 pdf=BASE/(stem+'.pdf'); xml=BASE/(stem+'_djvu.xml')
 assert digest(pdf,'sha1')==sha and digest(xml,'sha1')==xmlsha
 doc=fitz.open(pdf); assert len(doc)==expected
 pages=[]
 for _,el in ET.iterparse(xml,events=('end',)):
  if el.tag=='OBJECT':
   pages.append('\n'.join(' '.join((w.text or '') for w in line.iter('WORD')) for line in el.iter('LINE')))
   el.clear()
 assert len(pages)==expected
 if ia.startswith('mobot'):
  assert str(year) in re.sub(r'\s+','',pages[tp-1]) and 'BOTANY' in pages[tp-1]
 else:
  # The hard-to-OCR imprint date is verified on the title image; neighboring
  # OCR scan has the same date as a library inscription.
  assert 'TRALL' in pages[tp-1].upper() and str(year) in re.sub(r'\s+','',pages[tp])
  pages[tp-1]='[Verified title leaf reading]\nThe New Hydropathic Cook-Book; with Recipes for Cooking on Hygienic Principles\nR. T. Trall, M.D.\nNew York: Fowlers and Wells, 1854.\n\n[Raw OCR below]\n'+pages[tp-1]
 pages=pages[offset:]
 shards=[]
 for j in range(0,len(pages),100):
  name=f'{id}-{j//100+1:02}.json.gz'; shards.append(name)
  (OUT/'data'/name).write_bytes(gzip.compress(json.dumps(pages[j:j+100],ensure_ascii=False,separators=(',',':')).encode(),mtime=0))
 media={}
 for p in scans:
  n=p-offset
  dest=Path(f'assets/books/{id}/{n}.webp')
  (OUT/dest).parent.mkdir(parents=True,exist_ok=True)
  page=doc[p-1]; scale=1200/page.rect.height
  pix=page.get_pixmap(matrix=fitz.Matrix(scale,scale),alpha=False)
  Image.open(io.BytesIO(pix.tobytes('png'))).save(OUT/dest,'WEBP',quality=80,method=6)
  media[str(n)]=str(dest)
 notes=('Dates follow the volume title leaves. A 1974 article bound ahead of Volume I was left out of the online reader.' if offset else '')
 original='https://archive.org/download/'+ia+'/'+stem+'.pdf'
 new.append(dict(id=id,row=row,title=title,author=author,year=year,publisher=publisher,contributor=credit,titlePage=tp-offset,pages=len(pages),pdfOffset=offset,ocrParts=shards,scans=media,source='https://archive.org/details/'+ia,original=original,sha256=digest(pdf,'sha256'),notes=notes,rights='Original historic work: public domain in the United States',transcription='Uncorrected source OCR unless marked; printed page mapping not certified.',contents=[dict(label=label,page=p-offset) for label,p in jumps]))
 doc.close()
 print(id,len(pages),new[-1]['sha256'])
edpath=OUT/'data'/'editions.json'
replace={r['id'] for r in new}
editions=[r for r in json.loads(edpath.read_text()) if r['id'] not in replace]+new
write(edpath,editions)
write('data/edition-ledger.json',editions)
rel=Path('data/reconciliation.csv')
with rel.open(newline='') as f: rows=list(csv.DictReader(f))
for r in rows:
 if r['id']=='B034':r.update(status='All three volumes searchable in archive',verified_edition='Jacob Bigelow, American Medical Botany, vols. I–III (title leaves dated 1817, 1818, 1820)',notes='Missouri Botanical Garden / BHL. First six PDF scans in vol. I are a 1974 reprint, not part of the original. See edition ledger for checksums.')
 if r['id']=='B048':r.update(status='Searchable in archive',verified_edition='R. T. Trall, The New Hydropathic Cook-Book (Fowlers and Wells, 1854)',download_url=new[-1]['original'],sha256=new[-1]['sha256'],notes='U.S. National Library of Medicine / Medical Heritage Library scan; edition corroborated by the Wellcome Collection.')
with rel.open('w',newline='') as f:
 w=csv.DictWriter(f,fieldnames=list(rows[0]),lineterminator='\n');w.writeheader();w.writerows(rows)
p=OUT/'data'/'catalog.json'; d=json.loads(p.read_text());d['rows']=rows
d['stats']['acquired']=1+len({e['row'] for e in editions})
d['stats']['scansTotal']=d['stats']['pages']+sum(e['pages'] for e in editions)
write(p,d)
