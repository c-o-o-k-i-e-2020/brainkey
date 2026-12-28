const {chromium}=require('/opt/node22/lib/node_modules/playwright');
(async()=>{const b=await chromium.launch({executablePath:'/usr/bin/google-chrome'});
const h=require('fs').readFileSync('dev/google/Index.html','utf8');const svg=h.match(/<svg[\s\S]*?<\/svg>/)[0];
for(const [n,s,w,r] of [['icon-192',192,.8,.22],['icon-512',512,.8,.22],['icon-maskable',512,.62,0],['apple-touch-icon',180,.76,0]]){
const p=await b.newPage({viewport:{width:s,height:s}});await p.setContent(`<style>body{margin:0;background:transparent}div{width:${s}px;height:${s}px;border-radius:${s*r}px;background:#ffe0e9;display:grid;place-items:center}svg{width:${s*w}px;height:auto;margin-left:${s*.01}px}</style><div>${svg.replace('viewBox="0 0 118 84"','viewBox="6 0 110 80"')}</div>`);
await p.screenshot({path:`./${n}.png`,omitBackground:true});}
await b.close()})()
