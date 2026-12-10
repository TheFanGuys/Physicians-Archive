"""Reassemble the King register from accepted, page-aligned entries and reading notes."""
import gzip,re,json,unicodedata
from pathlib import Path
root=Path(__file__).resolve().parents[1]
def load(n): return json.loads((root/n).read_text())
def save(n,d): (root/n).write_text(json.dumps(d,ensure_ascii=False,indent=2)+'\n')
def norm(s):
    s=s.casefold().replace('æ','ae').replace('œ','oe')
    return ' '.join(re.findall('[a-z]+',unicodedata.normalize('NFKD',s).encode('ascii','ignore').decode()))
def psv(n): return [s.split('|') for s in (root/n).read_text().splitlines() if s and not s.startswith('#')]
ed=load('public/data/editions.json')
books={b['id']:b for b in ed if b['id'] in ['king-1905-v1','king-1905-v2']}
def raw_pages(b):
    out=[]
    for name in b['ocrParts']:
        raw=(root/'public/data'/name).read_bytes()
        out.extend(json.loads(gzip.decompress(raw) if raw.startswith(b'\x1f\x8b') else raw))
    assert len(out)==b['pages']
    return out
pages={id:raw_pages(b) for id,b in books.items()}
accepted=load('data/king-headwords-matched.json')
rows={}
for row in accepted:
    assert row['evidence'] in pages[row['book']][row['page']-1]
    ident=(row['book'],row['page'],norm(row['latin']))
    assert ident not in rows
    rows[ident]={k:v for k,v in row.items() if k!='evidence'}
for v,p,latin,name in psv('data/king-headwords-reviewed.psv'):
    v,p=int(v),int(p);id='king-1905-v'+str(v)
    assert pages[id][p-1].strip()
    rows[(id,p,norm(latin))]={'book':id,'page':p,'latin':latin,'title':name,
       'letter':norm(latin)[0].upper(),'printed':p+(-16 if v==1 else 890)}
topics={x['id']:x for x in load('public/data/topics.json')}
for row in psv('data/king-reading-notes.psv'):
    v,p,latin,name,entry,meaning,summary,*fig=row
    v,p=int(v),int(p);id='king-1905-v'+str(v)
    index=rows[(id,p,norm(latin))]
    index.update(title=name,note=meaning,entryId=entry)
    t={'id':entry,'category':'botanicals' if entry not in ('king-isinglass','king-beer-yeast') else 'preparations',
       'title':name,'summary':summary,'refs':[{'book':id,'page':p,'label':"King’s 1905 entry"}],
       'reference':{'kind':'Dispensatory reading note','meaning':meaning,'aliases':[latin]}}
    if fig:
        n=int(fig[0]);path=f'assets/books/{id}/{n}.webp'
        assert (root/'public'/path).is_file()
        books[id]['scans'][str(n)]=path
        t['plate']={'book':id,'page':n,'label':'Original dispensatory illustration','view':'plate'}
        index['platePage']=n
    topics[entry]=t
for entry,v,p,subject,text in psv('data/king-uses.psv'):
    id,p='king-1905-v'+v,int(p)
    assert pages[id][p-1].strip()
    t=topics[entry]
    t.setdefault('historicalUses',[]).append({'book':id,'page':p,'subject':subject,'text':text})
    if not any(r['book']==id and r['page']==p for r in t['refs']):
        t['refs'].append({'book':id,'page':p,'label':subject})
aliases={norm(l):(id,s) for l,id,s in psv('data/king-links.psv')}
for entry in rows.values():
    alias=aliases.get(norm(entry['latin']))
    if alias:
        indexId,entry['aliases']=alias
        if indexId:
            assert indexId in topics
            entry['entryId']=indexId
new=sorted(rows.values(),key=lambda r:(norm(r['latin']),r['book'],r['page']))
assert len(new)>=530
save('public/data/king-guide.json',new)
save('public/data/editions.json',ed)
save('public/data/topics.json',list(topics.values()))
save('data/reading-notes.json',list(topics.values()))
print(len(new),'valid headwords;',sum(x['book'].endswith('v1') for x in new),'in I;',sum(x['book'].endswith('v2') for x in new),'in II;',sum(bool(x.get('entryId')) for x in new),'linked cards;',len(topics),'encyclopedia cards')
