#!/usr/bin/env python3
"""Кладе креслярку всередину застосунку для iPhone / iPad: python3 tools/ios-web.py → ios/Web (у git не зберігається)."""
import os, re, shutil
R = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
O = R + '/ios/Web'
if os.path.isdir(O): shutil.rmtree(O)
os.makedirs(O)
w = open(R + '/sw.js', encoding='utf8').read()
for f in re.findall(r"'([\w.-]+\.\w+)'", re.search(r"const F=\[(.*?)\]", w).group(1)) + ['sw.js']: shutil.copy(f'{R}/{f}', O)
shutil.copytree(R + '/pdfjs', O + '/pdfjs')
v = re.search(r"'(7seven-v\d+)'", w).group(1)
assert f"'{v}'" in open(O + '/index.html', encoding='utf8').read(), 'версії в index.html і sw.js різні'
print(v, len(os.listdir(O)))
