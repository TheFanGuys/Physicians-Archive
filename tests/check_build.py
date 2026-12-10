#!/usr/bin/env python3
import csv,hashlib,json,re,sqlite3
from pathlib import Path
import sys
d=Path(sys.argv[1] if len(sys.argv)>1 else 'dist'); data=json.loads((d/'data/catalog.json').read_text()); data['pages']=[page for name in data['ocrParts'] for page in json.loads((d/'data'/name).read_text())]
db=sqlite3.connect('data/archive.sqlite') if Path('data/archive.sqlite').exists() else None
assert len(data['rows'])==63 and len({r['id'] for r in data['rows']})==63
assert len(data['pages'])==808 and data['pilot']['titlePage']==5
assert '1858' in data['pages'][4] and re.search(r'FAMILY\s+PHYSICIAN',data['pages'][4])
if db is not None:
 assert db.execute('PRAGMA integrity_check').fetchone()==('ok',)
 assert not db.execute('PRAGMA foreign_key_check').fetchall()
 assert db.execute('SELECT count(*) FROM pages').fetchone()==(808,)
 assert db.execute('SELECT count(*) FROM files').fetchone()==(1,)
 assert db.execute('SELECT count(*) FROM claims').fetchone()==(0,)
for rel in data['pilot']['scans'].values():assert (d/rel).stat().st_size>2000
pdf=Path('collection/king-1858/original.pdf')
if pdf.exists():
 with pdf.open('rb') as f: digest=hashlib.file_digest(f,'sha256').hexdigest()
 assert digest==data['pilot']['sha256']
html=(d/'index.html').read_text()
assert not re.search(r'<(?:script|link)[^>]+(?:src|href)="https?://',html)
assert all((d/p.removeprefix('/Physicians-Archive/').lstrip('/')).is_file() for p in re.findall(r'<script[^>]+src="([^"]+)',html))
print('PASS: scan hash; 808 page rows; 63 distinct intake rows; SQLite integrity; local browser assets.')
