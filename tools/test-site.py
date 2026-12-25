#!/usr/bin/env python3
"""Збирає тестову сторінку «лише для власника» в папку test/ (для main): python3 tools/test-site.py <куди>
Основна сторінка сайту не змінюється. Тестова має свій кеш, тож не зачіпає роботу основної без інтернету."""
import os, re, shutil, sys
R = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
O = os.path.join(sys.argv[1], 'test')
if os.path.isdir(O): shutil.rmtree(O)
os.makedirs(O)
import subprocess; subprocess.check_call([sys.executable, R + '/tools/vbuduvaty.py', '--check'])
s = open(R + '/index.html', encoding='utf8').read()
w = open(R + '/sw.js', encoding='utf8').read()
F = re.findall(r"'([\w.-]+\.\w+)'", re.search(r"const F=\[(.*?)\]", w).group(1))
for f in F:
    if f != 'index.html': shutil.copy(f'{R}/{f}', O)
shutil.copytree(R + '/pdfjs', O + '/pdfjs')

def r(a, b):
    global s
    assert s.count(a) == 1, (s.count(a), a)
    s = s.replace(a, b)
r('<title>7Seven', '<meta name="robots" content="noindex"><title>7Seven ТЕСТ')
r('<span id="hName" hidden>', '<b style="background:#f59e0b;color:#16181d;border-radius:8px;padding:2px 8px;font-size:12px;white-space:nowrap;flex:none">ТЕСТ</b><span id="hName" hidden>')
r("new URL('ark/#z='", "new URL('../ark/#z='")
r("const VER='7seven-v", "const VER='7test-v")
r("(VER.replace('7seven-v','')/100).toFixed(2)", "(VER.replace('7test-v','')/100).toFixed(2)+' (тест)'")
r(r"/'(7seven-v\d+)'/", r"/'(7test-v\d+)'/")
r("k.startsWith('7seven')", "k.startsWith('7test')")
r('function clUI(){', 'function clUI(){tGate();')
r('window.__7s={', r'''/* тестова сторінка відкривається лише власнику фірми */
function tGate(){const ok=!!(CL.tok&&CL.org&&CL.role==='owner');let g=$('#tGate');if(ok){if(g)g.remove();return}
 const wrong=!!CL.tok;if(g&&g.dataset.w===String(wrong))return;if(g)g.remove();g=document.createElement('div');g.id='tGate';g.dataset.w=wrong;
 g.style.cssText='position:fixed;inset:0;top:0;left:0;right:0;bottom:0;z-index:9999;background:var(--bg,#fff);overflow:auto;padding:24px';
 g.innerHTML='<div style="max-width:380px;margin:8vh auto 0"><h2 style="margin:0 0 8px">Тестова версія 7Seven</h2>'+(wrong?'<p>Ця сторінка лише для власника фірми. Ви увійшли з іншого акаунта.</p><button id="tgX" class="ghost" style="width:100%">Увійти як власник</button>':'<p>Лише для власника. Увійдіть тією самою поштою, що й у креслярці.</p><label>Пошта<input id="tgE" type="email" autocomplete="username" autocapitalize="off"></label><label style="margin-top:8px">Пароль<input id="tgP" type="password" autocomplete="current-password"></label><button id="tgI" class="pri" style="width:100%;margin-top:12px">Увійти</button><p id="tgM" style="color:#e0253a"></p>')+'<p style="margin-top:20px"><a href="../">Відкрити звичайну креслярку</a></p></div>';
 document.body.append(g);
 if(wrong)$('#tgX').onclick=()=>{CL.tok=null;CL.org='';CL.role='';CL.pend=false;CL.m={};CL.cur='';CL.au={};clSave();clUI()};
 else $('#tgI').onclick=async()=>{const b=$('#tgI');b.disabled=true;$('#tgM').textContent='';
  try{clTok(await clAuth({email:$('#tgE').value.trim(),password:$('#tgP').value},'password'));CL.m={};CL.cur='';CL.au={};await clHello();clUI();if(CL.org&&CL.role==='owner'){clSync(true);clAdmin()}}
  catch(e){const m=$('#tgM');if(m)m.textContent=/invalid login/i.test(e.message)?'Неправильна пошта або пароль':'Не вдалося: '+e.message}finally{b.disabled=false}}}
tGate();
window.__7s={''')
open(O + '/index.html', 'w', encoding='utf8').write(s)
w = w.replace("const C='7seven-v", "const C='7test-v").replace('k.filter(x=>x!==C)', "k.filter(x=>x!==C&&x.startsWith('7test'))")
assert "const C='7test-v" in w and "startsWith('7test')" in w
open(O + '/sw.js', 'w', encoding='utf8').write(w)
m = open(O + '/manifest.webmanifest', encoding='utf8').read()
m2 = m.replace('"name":"7Seven', '"name":"7Seven ТЕСТ').replace('"short_name":"7Seven"', '"short_name":"7Seven ТЕСТ"')
assert m2 != m
open(O + '/manifest.webmanifest', 'w', encoding='utf8').write(m2)
print('ok', O, len(os.listdir(O)))
