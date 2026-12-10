#!/usr/bin/env python3
"""Build the catalog, page ledger, and browser index from one verified scan."""
import csv, hashlib, json, re, sqlite3, subprocess, xml.etree.ElementTree as ET
from pathlib import Path
import fitz
ROOT=Path(__file__).resolve().parents[1]
D=ROOT/'data'; P=ROOT/'public'; SOURCE=ROOT/'collection'/'king-1858'
PDF=SOURCE/'original.pdf'
ARCHIVE='https://archive.org/details/americanfamilyph00king'
FILE='https://archive.org/download/americanfamilyph00king/americanfamilyph00king.pdf'
TITLE='The American Family Physician; or, Domestic Guide to Health'
EXPECTED='783167ba03ed3acf92bb1765ea53c5adb07b2938150b33e52723309bd21a95a4'
if not PDF.exists():
    raise SystemExit('Run scripts/fetch_pilot.sh before ingesting.')
with PDF.open('rb') as f: digest=hashlib.file_digest(f,'sha256').hexdigest()
assert digest==EXPECTED,'Wrong source scan'
doc=fitz.open(PDF);assert len(doc)==808 and not doc.is_encrypted
assert '1858' in doc[4].get_text() and 'PHYSICIAN' in doc[4].get_text().upper()
ocr=SOURCE/'raw-ocr.txt'
if not ocr.exists(): subprocess.run(['pdftotext','-layout',str(PDF),str(ocr)],check=True)
pages=ocr.read_text().split('\f')
if pages[-1]=='':pages.pop()
assert len(pages)==len(doc), (len(pages),len(doc))
scans={}; (P/'assets'/'king').mkdir(parents=True,exist_ok=True)
for i in (1,4,5,6,7,8,9,10,11,400,800,805,808):
    path=P/'assets'/'king'/f'{i}.jpg'
    pix=doc[i-1].get_pixmap(matrix=fitz.Matrix(.65,.65),alpha=False)
    pix.save(str(path),jpg_quality=76)
    scans[str(i)]=f'assets/king/{i}.jpg'
with (D/'source-manifest.csv').open(newline='') as f: rows=list(csv.DictReader(f))
assert len(rows)==63 and len({r['id'] for r in rows})==63
b009=next(r for r in rows if r['id']=='B009')
b009.update(status='Scan verified; OCR imported',verified_edition=TITLE+' · John King · Cincinnati: Longley Brothers, 1858',download_url=FILE,sha256=digest,notes='808 PDF pages; title page scan 5. Raw OCR uncorrected. Printed-page concordance not validated.')
( D/'reconciliation.csv').write_text('')
with (D/'reconciliation.csv').open('w',newline='') as f:
    writer=csv.DictWriter(f,fieldnames=list(rows[0]));writer.writeheader();writer.writerows(rows)
dbpath=D/'archive.sqlite'
if dbpath.exists():dbpath.unlink()
db=sqlite3.connect(dbpath); db.executescript((D/'schema.sql').read_text());db.execute('PRAGMA foreign_keys=ON')
db.executemany('INSERT INTO intake VALUES (?,?,?,?,?,?)',[(r['id'],r['requested_title'],r['requested_author'],r['requested_year'],r['status'],r['discovery_url']) for r in rows])
db.execute('INSERT INTO works VALUES (?,?,?)',('american-family-physician',TITLE,'John King'))
db.execute('INSERT INTO editions VALUES (?,?,?,?,?)',('king-1858','american-family-physician',1858,'Longley Brothers',ARCHIVE))
db.execute('INSERT INTO volumes VALUES (?,?,?)',('king-1858-v1','king-1858',1))
db.execute('INSERT INTO files VALUES (?,?,?,?,?,?)',('king-1858-pdf','king-1858-v1','collection/king-1858/original.pdf',digest,PDF.stat().st_size,FILE))
db.executemany('INSERT INTO pages VALUES (?,?,?,?,?,?)',[(f'king-1858-p{i:04}','king-1858-v1',i,None,t,None) for i,t in enumerate(pages,1)])
db.execute('INSERT INTO processing_ledger VALUES (?,?,?,?,?,?)',('king-1858','scan_verified_ocr_imported',808,808,0,'Review printed-page mapping and OCR; extract only sourced research headings.'))
db.commit()
assert db.execute('PRAGMA integrity_check').fetchone()==('ok',)
assert not db.execute('PRAGMA foreign_key_check').fetchall()
stats={'intake':db.execute('SELECT count(*) FROM intake').fetchone()[0],'acquired':db.execute('SELECT count(*) FROM files').fetchone()[0],'pages':db.execute('SELECT count(*) FROM pages').fetchone()[0]}
state={'stats':stats,'pilot':{'title':TITLE,'author':'John King','year':1858,'source':ARCHIVE,'download':FILE,'sha256':digest,'sizeBytes':PDF.stat().st_size,'scans':scans,'titlePage':5,'contributor':'University of Connecticut Libraries'},'rows':rows,'pages':pages}
(P/'data').mkdir(exist_ok=True)
state.pop('pages')
state['ocrParts']=[]
for i in range(0,len(pages),80):
 name=f'ocr-{i//80+1:03}.json'
 state['ocrParts'].append(name)
 (P/'data'/name).write_text(json.dumps(pages[i:i+80],ensure_ascii=False,separators=(',',':')))
(P/'data'/'catalog.json').write_text(json.dumps(state,ensure_ascii=False,separators=(',',':')))
(D/'king-1858-checkpoint.json').write_text(json.dumps({**stats,'id':'B009','sha256':digest,'title_page':5,'scan_pages_accounted_for':len(doc),'ocr_pages_human_reviewed':0,'claim_count':0,'next':'Verified printed-page concordance and title reconciliation for B001–B008, B010 onwards.'},indent=2)+'\n')
print(stats, 'SHA-256', digest)
