#!/usr/bin/env python3
"""Build a single-file sampler. It embeds the whole OCR and selected facsimiles."""
import base64,json,re,sys
from pathlib import Path
D=Path('dist')
M={'jpeg':'image/jpeg','jpg':'image/jpeg','webp':'image/webp','svg':'image/svg+xml'}
def inline(rel):
 p=D/rel
 return 'data:'+M[p.suffix[1:]]+';base64,'+base64.b64encode(p.read_bytes()).decode()
h=(D/'index.html').read_text()
h=re.sub(r'<link[^>]+rel="icon"[^>]*>','',h)
def js(m):
 src=m.group(1).lstrip('/')
 text=(D/src).read_text().replace('</script','<\\/script')
 return '<script type="module">'+text+'</script>'
h,count=re.subn(r'<script\b[^>]*src="([^"]+\.js)"[^>]*></script>',js,h)
assert count==1,count
payload=json.loads((D/'data/catalog.json').read_text())
payload['pages']=[page for name in payload.pop('ocrParts') for page in json.loads((D/'data'/name).read_text())]
payload['pilot']['scans']={n:inline(v) for n,v in payload['pilot']['scans'].items()}
payload_text=json.dumps(payload,ensure_ascii=False,separators=(',',':')).replace('<','\\u003c')
styles='<style>:root{--plates:url("'+inline('assets/approved-art-reference.jpeg')+'");--hero:url("'+inline('assets/hero.webp')+'")}</style>'
h=h.replace('</head>',styles+'</head>')
h=h.replace('</body>','<script type="application/json" id="archive-data">'+payload_text+'</script></body>')
Path(sys.argv[1]).write_text(h)
