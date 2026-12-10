#!/usr/bin/env python3
"""Start a loopback-only reader. No internet is required once unzipped."""
from pathlib import Path
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from functools import partial
import webbrowser
ROOT = Path(__file__).resolve().parent / 'dist'
if not (ROOT / 'index.html').is_file():
    raise SystemExit('This source tree needs npm ci and npm run build first.')
class Handler(SimpleHTTPRequestHandler):
    def end_headers(self):
        self.send_header('X-Content-Type-Options','nosniff')
        super().end_headers()
server = ThreadingHTTPServer(('127.0.0.1', 0), partial(Handler, directory=str(ROOT)))
url = 'http://127.0.0.1:%d/' % server.server_port
print('Physician’s Archive: '+url+'  (Ctrl+C to stop)',flush=True)
webbrowser.open(url)
try: server.serve_forever()
except KeyboardInterrupt: pass
finally: server.server_close()
