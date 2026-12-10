#!/usr/bin/env python3
"""Add a reviewed batch of Internet Archive holdings to the static reader."""
import csv, gzip, hashlib, json, re, sys, xml.etree.ElementTree as ET
from pathlib import Path
import fitz
from PIL import Image
from tcp_1652_pages import aligned_text, TCP_SHA, TCP_URL

src=Path(sys.argv[1])
spec=json.loads(Path(sys.argv[2]).read_text())
data=Path('public/data')
def read(p): return json.loads(Path(p).read_text())
def put(p,x): Path(p).write_text(json.dumps(x,ensure_ascii=False,separators=(',',':'))+'\n')
def digest(path,algorithm):
    with path.open('rb') as f: return hashlib.file_digest(f,algorithm).hexdigest()
def text_pages(xml):
    return ['\n'.join(' '.join(w.text or '' for w in line.iter('WORD')) for line in p.iter('LINE'))
            for p in ET.parse(xml).getroot().iter('OBJECT')]

editions=read(data/'editions.json')
index=read(data/'reading-index.json')
new=[]
for s in spec:
    id,ia=s['id'],s['identifier']
    meta=read(src/(ia+'.meta.json'))
    sourcefiles={f['name']:f for f in meta['files']}
    pdf=src/s['pdf']; xml=pdf.with_name(pdf.stem+'_djvu.xml')
    assert digest(pdf,'sha256')==s['sha256'] and digest(pdf,'sha1')==sourcefiles[pdf.name]['sha1']
    ocr=s.get('ocrSource','djvu-xml')
    if ocr=='pdf-text-layer':
        with fitz.open(pdf) as doc:
            pages=[page.get_text(sort=True).strip() for page in doc]
    else:
        assert ocr in {'djvu-xml','eebo-tcp-1652'},ocr
        assert digest(xml,'sha1')==s['xmlSha1']==sourcefiles[xml.name]['sha1']
        pages=text_pages(xml)
        if ocr=='eebo-tcp-1652':
            pages=aligned_text(src/'A35365.xml',pages)
    start=s['start']; tp=s['titlePage']
    with fitz.open(pdf) as doc:
        assert len(doc)==len(pages)==s['pages'],id
        flat=re.sub(r'[^A-Z0-9]','',pages[tp-1].upper())
        assert s['titleToken'] in flat,(id,flat)
        date=s.get('datePage',tp)
        evidence=re.sub(r'[^A-Z0-9]','',pages[date-1].upper())
        if s.get('dateEvidence') in ('title-facsimile','dated-catalog-record'):
            assert date in s['images'] and s['notes'],(id,date,'date evidence requires a visible facsimile and explanation')
        else:
            assert s.get('dateToken',str(s['year'])) in evidence,(id,date,evidence[-100:])
        lo,hi=s.get('textRange',[1,len(pages)])
        assert 1<=lo<=start<=hi<=len(pages),id
        checked=pages[lo-1:hi]
        assert pages[start-1].strip() and sum(bool(x.strip()) for x in checked)/len(checked)>.85,id
        for p,n in s['anchors']:
            assert n.lower() in ' '.join(pages[p-1].lower().split()), (id,p,n)
        scans={}
        for p in s['images']:
            page=doc[p-1]; scale=1075/page.rect.height
            pix=page.get_pixmap(matrix=fitz.Matrix(scale,scale),alpha=False)
            dest=f'assets/books/{id}/{p}.webp'
            target=Path('public')/dest;target.parent.mkdir(parents=True,exist_ok=True)
            Image.frombytes('RGB',[pix.width,pix.height],pix.samples).save(target,'WEBP',quality=78,method=5)
            scans[str(p)]=dest
    parts=[]
    for j in range(0,len(pages),100):
        part=f'{id}-{j//100+1:02}.json.gz'; parts.append(part)
        (data/part).write_bytes(gzip.compress(json.dumps(pages[j:j+100],ensure_ascii=False,separators=(',',':')).encode(),mtime=0))
    original=f'https://archive.org/download/{ia}/{pdf.name}'
    new.append({**{key:s[key] for key in ('id','row','title','author','year','titlePage','pages','publisher','contributor','sha256')},
                'datePage':s.get('datePage',tp),'dateEvidence':s.get('dateEvidence','source-text'),'dateToken':s.get('dateToken',str(s['year'])),'ocrParts':parts,'scans':scans,'source':f'https://archive.org/details/{ia}','original':original,
                'notes':s.get('notes',''),'rights':'Historical work: public domain in the United States',
                'ocrSource':ocr,'transcription':('Keyed EEBO–TCP transcription, CC0, aligned to the 1652 facsimile.' if ocr=='eebo-tcp-1652' else 'Page-aligned source OCR, not fully proofread.'),
                **({'transcriptionSource':TCP_URL,'transcriptionSHA256':TCP_SHA} if ocr=='eebo-tcp-1652' else {}),
                **{key:s[key] for key in ('titleLabel','catalogRecord') if key in s}})
    index[id]=dict(start=start,contents=[dict(label=label,page=p) for p,label in s['contents']])
ids={x['id'] for x in new}
eds=[x for x in editions if x['id'] not in ids]+new
put(data/'editions.json',eds); put('data/edition-ledger.json',eds); put(data/'reading-index.json',index)
c=read(data/'catalog.json')
for row in c['rows']:
    matches=[b for b in new if b['row']==row['id']]
    if not matches: continue
    row.update(status='Searchable in archive',verified_edition='; '.join(f"{b['title']} ({b['year']})" for b in matches),
               download_url=matches[0]['original'],sha256=matches[0]['sha256'],
               notes='Exact year verified on the title or publication leaf. See the edition ledger for copy details and every volume.')
with Path('data/reconciliation.csv').open('w',newline='') as f:
    wr=csv.DictWriter(f,fieldnames=list(c['rows'][0]),lineterminator='\n');wr.writeheader();wr.writerows(c['rows'])
c['stats'].update(acquired=len({b['row'] for b in eds}|{'B009'}),scansTotal=c['stats']['pages']+sum(b['pages'] for b in eds))
put(data/'catalog.json',c); print(c['stats'])
