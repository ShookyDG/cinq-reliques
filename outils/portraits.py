# Refait les portraits des téléphones après un changement dans public/modeles.js.
# pip install playwright && playwright install chromium, puis : python3 outils/portraits.py
import base64, http.server, pathlib, threading, functools
from playwright.sync_api import sync_playwright
racine = pathlib.Path(__file__).resolve().parent.parent
class H(http.server.SimpleHTTPRequestHandler):
    def translate_path(self, p):
        p = p.split('?')[0]
        return str(racine / 'outils/portraits.html') if p == '/atelier' else str(racine / 'public') + p
    def send_head(self):
        self.extensions_map['.js'] = 'text/javascript'; return super().send_head()
    def guess_type(self, p): return 'text/html' if p.endswith('.html') else super().guess_type(p)
    def log_message(self, *a): pass
srv = http.server.ThreadingHTTPServer(('127.0.0.1', 8124), H); threading.Thread(target=srv.serve_forever, daemon=True).start()
with sync_playwright() as p:
    b = p.chromium.launch(args=['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader']); q = b.new_page()
    q.on('pageerror', lambda e: print('ERREUR', e)); q.on('console', lambda m: print(m.text) if m.type == 'error' else None)
    q.goto('http://127.0.0.1:8124/atelier'); q.wait_for_function('window.pret', timeout=60000)
    for n in q.evaluate('NOMS'):
        (racine / 'public/img' / f'{n}.webp').write_bytes(base64.b64decode(q.evaluate('n => photo(n)', n).split(',')[1]))
    print(len(q.evaluate('NOMS')), 'portraits')
