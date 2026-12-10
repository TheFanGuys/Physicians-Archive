"""Validate and integrate the curated whole-work guides and their new plate cards."""
import json
from pathlib import Path
root=Path(__file__).resolve().parents[1]
def load(p):return json.loads((root/p).read_text())
def save(p,data):
    (root/p).write_text(json.dumps(data,ensure_ascii=False,indent=2)+'\n')
volumes=load('public/data/editions.json')
bybook={b['id']:b for b in volumes}
topics=load('public/data/topics.json')
byid={t['id']:t for t in topics}
bigelow=load('data/bigelow-guide.json')
trall=load('data/trall-guide.json')
recipes=load('data/trall-recipes.json')
notes={int(n):(title,description,detail) for n,title,description,detail in (line.split('|') for line in (root/'data/bigelow-plate-notes.psv').read_text().splitlines() if line and not line.startswith('#'))}
assert [r['plateNumber'] for r in bigelow]==list(range(1,61))
for r in bigelow:
    n=r['plateNumber']; b=bybook[r['book']]
    assert 0<r['page']<=b['pages'] and 0<r['platePage']<=b['pages']
    name=f"assets/books/{b['id']}/{r['platePage']}.webp"
    assert (root/'public'/name).stat().st_size>5000
    b['scans'][str(r['platePage'])]=name
    if n in notes:
        title,meaning,summary=notes[n]
        id='bigelow-plate-'+str(n)
        ref={'book':r['book'],'page':r['page'],'label':'Bigelow’s chapter opening'}
        plate={'book':r['book'],'page':r['platePage'],'label':f'Bigelow’s Plate {n}: {r["latin"]}','view':'plate'}
        row={'id':id,'category':'botanicals','title':title,'summary':summary,'refs':[ref,plate],'plate':plate,
             'reference':{'kind':'Illustrated plant record','meaning':meaning,'aliases':[r['title'],r['latin']]}}
        byid[id]=row
        r['entryId']=id
    assert not r.get('entryId') or r['entryId'] in byid
for r in trall:
    assert r['book']=='trall-1854' and 0<r['page']<=bybook[r['book']]['pages']
    assert r['group'] and r['title'] and r['note']
    assert not r.get('entryId') or r['entryId'] in byid
assert len(trall)>=35
assert [r['number'] for r in recipes]==list(range(1,282))
assert all(r['book']=='trall-1854' and 0<r['page']<=bybook[r['book']]['pages'] and r['group'] and r['title'] for r in recipes)
assert all(a['page']<=b['page'] for a,b in zip(recipes,recipes[1:]))
new=list(byid.values())
save('public/data/editions.json',volumes)
save('public/data/topics.json',new)
save('data/reading-notes.json',new)
save('public/data/volume-guides.json',{'bigelow':bigelow,'trall':trall,'recipes':recipes})
print(len(bigelow),'plate chapters;',len(trall),'cookbook entries;',len(notes),'editorial plant cards;',len(new),'encyclopedia cards')
