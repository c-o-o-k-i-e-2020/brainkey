import re
def sub(s,a,b):
    assert s.count(a)==1,(s.count(a),a); return s.replace(a,b)
# --- site
h=open('dev/google/Index.html').read()
css=re.search(r'<style>\n(.*?)</style>',h,re.S)
js=re.search(r'<script>\n(\{.*?)</script>',h,re.S)
c=css[1]
c=sub(c,'header{background','header{padding-top:env(safe-area-inset-top);background')
c+="#bar{background:var(--cream);padding:10px 18px;display:flex;flex-wrap:wrap;gap:8px;align-items:center;justify-content:center}\n#foot .bad{margin-left:auto}\n"
open('./style.css','w').write(c)
u=js[1]
u=sub(u,"else main.innerHTML = '<h2>전용 링크로 들어와 주세요</h2><p>동장이 보내 준 본인 링크를 눌러야 열려요.</p>';","else window.BRAINKEY_WELCOME();")
u=u.replace('<a rel="noopener"','<a target="_blank" rel="noopener"')
u=sub(u,'if (KEY) start();','if (KEY) { window.BRAINKEY_STATE.set(window.BRAINKEY_DRAFT); start(); }')
open('./ui.js','w').write(u)
h=h.replace(css[0],'<link rel="stylesheet" href="style.css">').replace(js[0],'<script src="ui.js"></script>')
h=sub(h,'<script>const KEY = <?!= keyJson ?>;</script>','<script src="bridge.js"></script>')
h=sub(h,'<base target="_blank">','''<title>BRAINKEY 활동 노트</title>
<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'self'; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; font-src https://fonts.gstatic.com; img-src 'self'; manifest-src 'self'; worker-src 'self'; connect-src 'self' https://script.google.com https://script.googleusercontent.com; base-uri 'none'; form-action 'none'">
<meta name="robots" content="noindex">
<meta name="referrer" content="no-referrer">
<meta name="theme-color" content="#ffecf1">
<meta name="apple-mobile-web-app-capable" content="yes">
<meta name="mobile-web-app-capable" content="yes">
<meta name="apple-mobile-web-app-title" content="BRAINKEY">
<link rel="icon" href="icon-192.png">
<link rel="apple-touch-icon" href="apple-touch-icon.png">''')
h=h.replace('<main class','<div id="bar" role="status" hidden></div>\n<main class')
h=sub(h,"<div class=\"in\"><div><h1>","<div class=\"in\"><div><h1>")
open('./index.html','w').write(h)
