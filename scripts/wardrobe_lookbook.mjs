// Build the private wardrobe review from local native portrait stills.
// node scripts/wardrobe_lookbook.mjs STILL_DIR OUT_DIR
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { createRequire } from 'node:module';

const require = createRequire(new URL('../src/web/package.json', import.meta.url));
const puppeteer = require('puppeteer');
const [src, out] = process.argv.slice(2);
const members = ['SEOL','BOMI','HAEON','YUL'];
const collections = [
  ['soft','Soft Romance','#9b3855',[
    ['Cobalt & gold','Lace collar'], ['Rose fit and flare','Blue tie-front'],
    ['Camel overcoat','Ivory cable knit'], ['Black three-piece','Crimson lining']]],
  ['street','Street Beat','#124f9e',[
    ['Ice gradient','Cyan panels'], ['Rose embroidery','Apricot jacket'],
    ['Ink shirt','Cropped trousers'], ['Utility harness','Garnet shell']]],
  ['academy','Academy','#22594b',[
    ['Piped blazer','Sailor collar'], ['Ribbon blouse','Fawn cardigan'],
    ['Sand blazer','Shirt & tie'], ['Charcoal knit','Stand collar']]]
];
function card(key, label, letter) {
  const file = path.join(src, key + '_' + letter.toLowerCase() + '.png');
  const bytes = fs.readFileSync(file);
  if (bytes.readUInt32BE(16) !== 2160 || bytes.readUInt32BE(20) !== 3840)
    throw new Error('Expected a native 2160×3840 portrait for ' + file);
  const image = execFileSync('convert', [file,'-resize','1080x1920','-quality','93','jpeg:-'],
    {maxBuffer:8e6}).toString('base64');
  return `<article>
    <button class="photo" aria-label="Enlarge ${label}"><img src="data:image/jpeg;base64,${image}" alt="${label}"></button>
    <button class="pick" data-key="${key}" data-choice="${letter}" aria-pressed="false">
      <b>${letter}</b><span>${label}</span><i></i></button>
  </article>`;
}
function section([id,title,color,labels], i) {
  return `<section id="${id}" style="--accent:${color}">
    <header><div class="line"><strong>STEM POP</strong>WARDROBE &nbsp; / &nbsp; VOL. 02 <em>0${i+1} &nbsp; / &nbsp; 03</em></div>
    <h1>${title}</h1></header>
    <main>${members.map((m,j) => {
      const key = id+'_'+m.toLowerCase();
      return `<div class="pair"><h2>${m}</h2>${card(key,labels[j][0],'A')}${card(key,labels[j][1],'B')}</div>`;
    }).join('')}</main>
    <footer>VRoid Studio 2.5.0 &nbsp; / &nbsp; Official presets on default models &nbsp; / &nbsp; Studio colors &nbsp; / &nbsp; Member fitting pending</footer>
  </section>`;
}
const html = `<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>STEM POP · Wardrobe 02</title>
<style>
*{box-sizing:border-box}body{margin:0;color:#201f25;background:#faf9f6;font:16px Arial,sans-serif}
nav,aside{background:#201f25;color:white;display:flex;gap:20px;align-items:center;justify-content:center;padding:15px;flex-wrap:wrap}
nav{position:sticky;top:0;z-index:2;font-size:14px}a{color:inherit;text-underline-offset:5px}
button{cursor:pointer;color:inherit;font:inherit;background:transparent;padding:0;border:0}
nav button,aside button{border:1px solid #aaa;border-radius:4px;padding:7px 12px}
section{scroll-margin-top:78px;max-width:1180px;margin:auto;padding:48px 40px}
.line{display:flex;align-items:baseline;gap:24px;font:600 13px Arial;letter-spacing:2px;border-top:2px solid;padding-top:14px}
strong{font:900 22px Arial;letter-spacing:-1.2px}em{margin-left:auto;font-style:normal}
h1{font:italic 72px/1 Georgia,serif;letter-spacing:-3px;margin:26px 0;color:var(--accent)}
main{display:grid;grid-template-columns:1fr 1fr;gap:32px 38px}
.pair{display:grid;grid-template-columns:1fr 1fr;gap:10px}
h2{grid-column:1/-1;margin:0;font:700 18px Arial;letter-spacing:3px;border-bottom:1px solid #b8b5b4;padding-bottom:9px}
.photo,img{width:100%;display:block}.photo{cursor:zoom-in}
.pick{display:flex;align-items:center;text-align:left;gap:10px;width:100%;padding:10px 6px;border-bottom:1px solid #d1cdcc;font-size:15px}
.pick b{color:var(--accent);font-size:18px}.pick i{width:15px;height:15px;border:1px solid #777;border-radius:50%;margin-left:auto;flex:none}
.pick:hover{background:#edeae5}.pick[aria-pressed=true]{color:white;background:var(--accent)}
.pick[aria-pressed=true] b{color:white}.pick[aria-pressed=true] i{background:white;border:3px double var(--accent)}
footer{padding-top:23px;color:#57545c;font-size:14px}p{text-align:center;line-height:1.6;padding:0 12px}
dialog{border:none;padding:0;max-height:98vh;background:white}dialog::backdrop{background:#161222d9}
dialog img{height:91vh;width:auto;max-width:94vw;object-fit:contain}dialog button{display:block;margin:auto;padding:10px}
textarea{width:min(95vw,600px);height:7em;padding:10px;font:14px/1.6 monospace}
@media screen and (max-width:800px){main{grid-template-columns:1fr}nav{gap:12px;font-size:12px;padding:10px}
section{padding:28px 14px;scroll-margin-top:100px}.line{font-size:10px;gap:8px;letter-spacing:1px}strong{font-size:17px}
h1{font-size:48px}.pick{font-size:13px;gap:5px}footer{line-height:1.6}}
@page{size:1180px 1480px;margin:0}
@media print{nav,p,aside,dialog{display:none}section{break-after:page}section:last-of-type{break-after:auto}.pick i{display:none}}
</style>
<nav>${collections.map(([id,name])=>`<a href="#${id}">${name}</a>`).join('')}<button id="review">Picks · 0 / 12</button></nav>
<p>Tap a photo to enlarge it. Choose A or B below each look, or leave both blank to pass.<br>
Selections stay in this file while it’s open. Copy your picks to share them.</p>
${collections.map(section).join('')}
<aside id="summary"><textarea readonly aria-label="Your picks"></textarea><button id="copy">Copy picks</button></aside>
<dialog><img alt=""><button>Close</button></dialog>
<script>
const q=s=>document.querySelector(s), all=s=>[...document.querySelectorAll(s)];
const box=q('dialog'), picks={}, area=q('textarea');
function update(){
  all('.pick').forEach(b=>b.setAttribute('aria-pressed',String(picks[b.dataset.key]===b.dataset.choice)));
  q('#review').textContent='Picks · '+Object.keys(picks).length+' / 12';
  area.value=all('section').map(s=>s.querySelector('h1').textContent+' — '+Array.from(s.querySelectorAll('h2'),h=>h.textContent+' '+(picks[s.id+'_'+h.textContent.toLowerCase()]||'–')).join(', ')).join('\\n');
  q('#copy').textContent='Copy picks';
}
all('.pick').forEach(b=>b.onclick=()=>{const {key,choice}=b.dataset;
  if(picks[key]===choice)delete picks[key];else picks[key]=choice;update()});
all('.photo').forEach(b=>b.onclick=()=>{const i=b.querySelector('img');q('dialog img').src=i.src;q('dialog img').alt=i.alt;box.showModal()});
box.onclick=()=>box.close();
q('#review').onclick=()=>q('#summary').scrollIntoView();
q('#copy').onclick=async()=>{area.select();try{await navigator.clipboard.writeText(area.value);q('#copy').textContent='Copied'}catch{q('#copy').textContent=document.execCommand('copy')?'Copied':'Select and copy'}};
update();
</script></html>`;
fs.mkdirSync(out,{recursive:true});
const dest=path.resolve(out,'STEM-POP-Wardrobe.html');
fs.writeFileSync(dest,html);
const browser=await puppeteer.launch({headless:true,args:['--no-sandbox']});
try {
  const page=await browser.newPage();
  await page.goto('file://'+dest,{waitUntil:'load'});
  await page.pdf({path:dest.replace('.html','.pdf'),printBackground:true,preferCSSPageSize:true});
} finally { await browser.close(); }
