"""Persist reading catalog and distinguish full titles from partial holdings."""
import csv,json
from pathlib import Path
ROOT=Path('public/data')
def put(p,value):
    Path(p).write_text(json.dumps(value,ensure_ascii=False,separators=(',',':'))+'\n')
def write_reading_catalog(eds,index,changed):
    put(ROOT/'editions.json',eds)
    put('data/edition-ledger.json',eds)
    put(ROOT/'reading-index.json',index)
    c=json.loads((ROOT/'catalog.json').read_text())
    full={'B009'}|{b['row'] for b in eds if not b.get('partialReason')}
    allrows={'B009'}|{b['row'] for b in eds}
    for row in c['rows']:
        if row['id'] not in changed:continue
        matches=[b for b in eds if b['row']==row['id']]
        if not matches: continue
        edition='; '.join(f"{b['title']} ({b.get('yearLabel',b['year'])})" for b in matches)
        row.update(status='Searchable in archive' if row['id'] in full else 'Partially readable',
                   verified_edition=edition, download_url=matches[0].get('original',matches[0]['source']),sha256=matches[0]['sha256'],
                   notes=next((b['partialReason'] for b in matches if b.get('partialReason')),
                              'See the edition record for copy, date and text details.') if row['id'] not in full
                         else next((b.get('notes','') for b in matches if b.get('notes')), 'See the edition record for every volume.'))
    with Path('data/reconciliation.csv').open('w',newline='') as f:
        writer=csv.DictWriter(f,fieldnames=list(c['rows'][0]),lineterminator='\n')
        writer.writeheader();writer.writerows(c['rows'])
    c['stats'].update(acquired=len(full),partial=len(allrows-full),scansTotal=c['stats']['pages']+sum(b['pages'] for b in eds))
    put(ROOT/'catalog.json',c)
    print(c['stats'])
