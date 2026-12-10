"""Document checked bibliographic exceptions without marking unverified books as readable."""
from pathlib import Path
import csv,json
base=Path('data')
path=Path('public/data/catalog.json')
doc=json.loads(path.read_text())
notes=json.loads((base/'edition-follow-up-07.json').read_text())
ids={x['id'] for x in doc['rows']}
assert set(notes)<=ids
for r in doc['rows']:
 if r['id'] in notes and r['status']=='pending verification':r['notes']=notes[r['id']]
path.write_text(json.dumps(doc,ensure_ascii=False,separators=(',',':'))+'\n')
with (base/'reconciliation.csv').open('w',newline='') as f:
 writer=csv.DictWriter(f,fieldnames=list(doc['rows'][0]),lineterminator='\n')
 writer.writeheader();writer.writerows(doc['rows'])
