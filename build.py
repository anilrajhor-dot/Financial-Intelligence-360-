#!/usr/bin/env python3
"""Build index.html (single file) and libs/pdfjs-embed.js from src/."""
import base64, os, sys
root = os.path.dirname(os.path.abspath(__file__))
rd = lambda p: open(os.path.join(root, p), encoding='utf-8').read()
order = ['engine.js', 'engine-ext.js', 'engine-ext2.js', 'rules.js', 'samples.js', 'io.js', 'app-core.js', 'app-views.js', 'app-report.js', 'app-ask.js', 'app-speak.js', 'app-more.js', 'app-more2.js']
js = '\n'.join(rd('src/' + f).replace('</script>', '<\\/script>') for f in order)
def embed():
    src = os.environ.get('PDFJS_DIR', '/opt/npm-tools/node_modules/pdfjs-dist/legacy/build')
    lib, wk = os.path.join(src, 'pdf.min.mjs'), os.path.join(src, 'pdf.worker.min.mjs')
    if os.path.exists(lib) and os.path.exists(wk):
        enc = lambda p: base64.b64encode(open(p, 'rb').read()).decode()
        return 'window.__PDFJS_B64={lib:"%s",worker:"%s"};' % (enc(lib), enc(wk))
    ef = os.path.join(root, 'libs', 'pdfjs-embed.js')
    return open(ef).read() if os.path.exists(ef) else ''
pdfjs = embed()
html = f'''<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>FINANCIAL INTELLIGENCE 360° — Financial Statement Analysis | Developed by ANIL SHARMA</title>
<link rel="manifest" href="manifest.webmanifest">
<meta name="theme-color" content="#1f3a5f">
<link rel="icon" href="icon.svg" type="image/svg+xml">
<meta name="author" content="ANIL SHARMA (Former General Manager, Central Bank of India)">
<meta name="description" content="Offline-first financial statement analysis and decision-support system.">
<style>
{rd('src/styles.css')}
</style>
</head>
<body>
<div id="app"><noscript>This application needs JavaScript.</noscript></div>
<script>
{pdfjs}
</script>
<script>
{js}
</script>
<script>if('serviceWorker' in navigator && /^https?:/.test(location.protocol)){{navigator.serviceWorker.register('sw.js').catch(function(){{}});}}</script>
</body>
</html>
'''
open(os.path.join(root, 'index.html'), 'w', encoding='utf-8').write(html)
print('index.html', len(html) // 1024, 'KB')
# PDF.js embed (only if source available)
src = os.environ.get('PDFJS_DIR', '/opt/npm-tools/node_modules/pdfjs-dist/legacy/build')
lib, wk = os.path.join(src, 'pdf.min.mjs'), os.path.join(src, 'pdf.worker.min.mjs')
os.makedirs(os.path.join(root, 'libs'), exist_ok=True)
if os.path.exists(lib) and os.path.exists(wk):
    b = lambda p: base64.b64encode(open(p, 'rb').read()).decode()
    open(os.path.join(root, 'libs', 'pdfjs-embed.js'), 'w').write('/* PDF.js (Apache-2.0) embedded for offline use */\nwindow.__PDFJS_B64={lib:"%s",worker:"%s"};\n' % (b(lib), b(wk)))
    print('libs/pdfjs-embed.js written')
else:
    print('PDF.js source not found; set PDFJS_DIR to a folder containing pdf.min.mjs and pdf.worker.min.mjs', file=sys.stderr)
