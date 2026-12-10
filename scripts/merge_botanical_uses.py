import csv
import json
from pathlib import Path

root=Path(__file__).resolve().parents[1]
def read(p): return json.loads((root/p).read_text())
def write(p,data): (root/p).write_text(json.dumps(data,ensure_ascii=False,indent=2)+'\n')
topics=read('public/data/topics.json')
books={x['id']:x for x in read('public/data/editions.json')}
by_id={t['id']:t for t in topics}
rows={}
for line in (root/'data/botanical-uses.psv').read_text().splitlines():
    if not line or line.startswith('#'): continue
    id,book,page,subject,text=next(csv.reader([line],delimiter='|'))
    t=by_id[id]
    assert t['category']=='botanicals' and 1<=int(page)<=books[book]['pages'],line
    r={'book':book,'page':int(page),'subject':subject,'text':text}
    rows.setdefault(id,[]).append(r)
for id,items in rows.items():
    t=by_id[id]
    t['historicalUses']=items
    for item in items:
        if not any(r['book']==item['book'] and r['page']==item['page'] for r in t['refs']):
            t['refs'].append({'book':item['book'],'page':item['page'],'label':item['subject']})
assert len(rows)>=30
print(len(rows),'cards;',sum(len(r) for r in rows.values()),'source-linked notes')
write('data/reading-notes.json',topics)
write('public/data/topics.json',topics)
