"""Report transcription coverage without claiming that OCR was proofread."""
import gzip
import json
import re
from pathlib import Path

folder=Path(__file__).resolve().parents[1]/'public/data'
catalog=json.loads((folder/'catalog.json').read_text())
volumes=[dict(id='king-1858', pages=catalog['stats']['pages'], ocrParts=catalog['ocrParts']),
         *json.loads((folder/catalog['editionIndex']).read_text())]
coverage={}
for book in volumes:
    pages=[]
    for name in book['ocrParts']:
        raw=(folder/name).read_bytes()
        pages.extend(json.loads(gzip.decompress(raw) if raw.startswith(b'\x1f\x8b') else raw))
    assert len(pages)==book['pages'], book['id']
    words=[len(re.findall(r"[^\W_]+(?:['’][^\W_]+)*",text)) for text in pages]
    coverage[book['id']]={'pagePositions':len(pages),
      'nonemptyPages':sum(bool(p.strip()) for p in pages),
      'ocrTokens':sum(words),
      'noText': [i for i,p in enumerate(pages,1) if not p.strip()]}
(folder/'text-coverage.json').write_text(json.dumps(coverage,ensure_ascii=False,separators=(',',':'))+'\n')
print(len(coverage),'volumes;', sum(d['nonemptyPages'] for d in coverage.values()),
      'non-empty pages;', sum(d['ocrTokens'] for d in coverage.values()),'OCR tokens')
