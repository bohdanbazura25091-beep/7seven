#!/usr/bin/env python3
"""Переносить lightlines.js усередину index.html (там вбудована копія): python3 tools/vbuduvaty.py · лише перевірити: --check"""
import os, re, sys
R = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
s = open(R + '/index.html', encoding='utf8').read()
ll = open(R + '/lightlines.js', encoding='utf8').read().strip()
m = re.search(r'(=== lightlines\.js: [^\n]*\n)(.*?)(\n/\* === кінець lightlines\.js === \*/)', s, re.S)
assert m, 'не знайдено місце вбудованої копії'
if m.group(2) == ll: print('однакові')
elif '--check' in sys.argv: sys.exit('index.html і lightlines.js різні: запустіть python3 tools/vbuduvaty.py')
else: open(R + '/index.html', 'w', encoding='utf8').write(s[:m.start(2)] + ll + s[m.end(2):]); print('оновлено')
