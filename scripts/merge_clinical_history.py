"""Link historical descriptions and treatment accounts to their distinct reader pages."""
import gzip,json
from pathlib import Path
root=Path(__file__).resolve().parents[1]
public=root/'public/data'
catalog=json.loads((public/'catalog.json').read_text())
editions={b['id']:b for b in json.loads((public/'editions.json').read_text())}
editions['king-1858']={'ocrParts':catalog['ocrParts'],'pages':catalog['stats']['pages']}
p=public/'topics.json'
topics={t['id']:t for t in json.loads(p.read_text())}
original=len(topics)
loaded={}
def get(book,page):
    if book not in loaded:
        a=[]
        for n in editions[book]['ocrParts']:
            z=(public/n).read_bytes()
            a+=json.loads(gzip.decompress(z) if z[:2]==b'\x1f\x8b' else z)
        assert len(a)==editions[book]['pages']
        loaded[book]=a
    assert 0<page<=len(loaded[book])
    return loaded[book][page-1].strip()
seen=set()
for line in (root/'data/clinical-history.psv').read_text().splitlines():
    if not line or line.startswith('#'):continue
    id,title,group,names,book,description,treatment,signs,approach=line.split('|')
    d,pn=int(description),int(treatment)
    assert (id,book,d,pn) not in seen
    seen.add((id,book,d,pn))
    assert get(book,d) and get(book,pn), (id,book,d,pn)
    t=topics.setdefault(id,{'id':id,'category':'conditions','title':title,'summary':signs,'refs':[],
        'reference':{'kind':'Historical ailment','meaning':signs,'aliases':[]}})
    assert t['category']=='conditions',(id,t['category'])
    t['conditionGroup']=group
    if 'reference' in t:
        t['reference']['aliases']=list(dict.fromkeys(t['reference'].get('aliases',[])+[s.strip() for s in names.split(';')]))
    accounts=t.setdefault('historicalAccounts',[])
    accounts[:]=[a for a in accounts if (a['book'],a['descriptionPage'],a['treatmentPage'])!=(book,d,pn)]
    accounts.append({'book':book,'descriptionPage':d,'treatmentPage':pn,'observed':signs,'approach':approach})
    for pg,label in ((d,'Symptoms described'),(pn,'Treatment described')):
        if not any(r['book']==book and r['page']==pg for r in t['refs']):
            t['refs'].append({'book':book,'page':pg,'label':label})
r=list(topics.values())
out=json.dumps(r,ensure_ascii=False,indent=2)+'\n'
p.write_text(out)
(root/'data/reading-notes.json').write_text(out)
print(len(seen),'source accounts;',len(r)-original,'new cards;',sum(bool(t.get('historicalAccounts')) for t in r),'ailments covered;',len(r),'total cards')
