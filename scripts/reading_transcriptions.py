"""Ingest independently sourced, explicitly identified text renditions of historical books."""
import gzip,hashlib,json,re,sys
from html.parser import HTMLParser
from pathlib import Path
import fitz
from reading_catalog import write_reading_catalog
src=Path(sys.argv[1]);manifest=json.loads(Path(sys.argv[2]).read_text())
d=Path('public/data'); booklist=json.loads((d/'editions.json').read_text()); idx=json.loads((d/'reading-index.json').read_text())
class BookHTML(HTMLParser):
    def __init__(self):
        super().__init__(convert_charrefs=True)
        self.current=1
        self.data={1:[]}
    def handle_starttag(self,tag,attrs):
        p=dict(attrs)
        if tag=='a' and re.fullmatch(r'Page_\d+',p.get('id','')):
            i=int(p['id'][5:]); assert i>self.current
            self.current=i
            self.data[i]=[]
        if tag=='br':self.data[self.current].append('\n')
    def handle_endtag(self,tag):
        if tag in ('p','h1','h2','h3','h4','li','tr'):
            self.data[self.current].append('\n\n')
    def handle_data(self,data):self.data[self.current].append(data)
def gutenberg(f):
    b=f.read_text()
    start=b.index('<h1',b.index('*** START OF THE PROJECT GUTENBERG EBOOK'))
    last=b.index('*** END OF THE PROJECT GUTENBERG EBOOK',start)
    end=re.search(r'<(?:section|div|footer)[^>]*id="pg-footer"',b[start:])
    if end:last=min(start+end.start(),last)
    raw=b[start:last]
    raw=re.split(r'<div\b[^>]*class="[^"]*(?:transnote|tnote)[^"]*"',raw,1)[0]
    parser=BookHTML();parser.feed(raw)
    return ['\n\n'.join(t for line in re.split(r'\n\s*\n',''.join(parser.data.get(i,[]))) if (t:=' '.join(line.split()))) for i in range(1,max(parser.data)+1)]
def sha(p):
    with p.open('rb') as f:return hashlib.file_digest(f,'sha256').hexdigest()
def clean(t,s):
    if s.get('lineWatermarks'):
        t='\n'.join(x for x in t.splitlines() if not any(re.search(pattern,x) for pattern in s['lineWatermarks']))
    return t.strip()
new=[]
for s in manifest:
    text=[]; use=s['readingSource']; bookid=s['id']
    for f in s['files']:
        p=src/f['filename'];assert sha(p)==f['sha256']
        if use=='gutenberg-html': sub=gutenberg(p)
        else:
            with fitz.open(p) as doc:
                sub=[clean(page.get_text(sort=f.get('sort',True)),s) for page in doc]
        assert len(sub)==f['pages'],(p,len(sub),f['pages'])
        for p in f.get('omitEditorialPages',[]):sub[p-1]=''
        text+=sub
    assert len(text)==s['pages']
    nk=lambda t:re.sub('[^A-Z0-9]','',t.upper())
    assert s['titleToken'] in nk(text[s['titleCheckPage']-1]),bookid
    assert nk(s['dateToken']) in nk(text[s['datePage']-1]),bookid
    for p,n in s['anchors']:
        assert n.lower() in ' '.join(text[p-1].lower().split()),(bookid,p,n)
    assert sum(bool(x.strip()) for x in text)/len(text)>.85
    packs=[]
    for i in range(0,len(text),100):
        name=f'{bookid}-{i//100+1:02}.json.gz';packs.append(name)
        (d/name).write_bytes(gzip.compress(json.dumps(text[i:i+100],ensure_ascii=False,separators=(',',':')).encode(),mtime=0))
    new.append({**{k:s[k] for k in ('id','row','title','author','year','titlePage','datePage','dateToken','pages','publisher','contributor','source','original','notes','pageBasis')},
                **{k:s[k] for k in ('partialReason','yearLabel','renditionLabel','titleLabel','catalogRecord') if k in s},
                'sha256':s['files'][0]['sha256'],'transcriptionSource':s['source'],'sourceFiles':s['files'],
                'transcription':s['transcription'],'rights':'Underlying historical text: public domain in the United States',
                'ocrSource':use,'scans':{},'ocrParts':packs})
    idx[bookid]=dict(start=s['start'],contents=[dict(label=label,page=p) for p,label in s['contents']])
index={x['id']:x for x in booklist}
index.update((x['id'],x) for x in new)
write_reading_catalog(list(index.values()),idx,{b['row'] for b in new})
