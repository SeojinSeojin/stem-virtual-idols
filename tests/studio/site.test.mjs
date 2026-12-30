// Plays the built website in a real browser: every quiz mode to its end screen, right and wrong answers, no sideways scrolling, no dead links.
// node --test tests/studio/site.test.mjs      SHOTS=folder also saves screenshots
import test, { before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import http from 'node:http';
import { ROOT, require } from '../../studio/lib/load.mjs';

const PUB = path.join(ROOT, 'site/public'), SH = process.env.SHOTS, missing = [];
const T = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.webp': 'image/webp', '.woff2': 'font/woff2' };
const Q = JSON.parse(fs.readFileSync(path.join(PUB, 'questions.json')));
let srv, b, U;

before(async () => {
  srv = http.createServer((q, s) => {
    const f = path.join(PUB, decodeURIComponent(q.url.split('?')[0]));
    if (!fs.existsSync(f) || fs.statSync(f).isDirectory()) { if (!q.url.includes('favicon')) missing.push(q.url); s.writeHead(404); return s.end(); }
    s.writeHead(200, { 'content-type': T[path.extname(f)] }); s.end(fs.readFileSync(f));
  });
  await new Promise((r) => srv.listen(0, '127.0.0.1', r));
  U = `http://127.0.0.1:${srv.address().port}/`;
  b = await require('puppeteer').launch({ headless: 'new', protocolTimeout: 0, args: ['--no-sandbox', '--disable-gpu'] });
});
after(async () => { await b.close(); srv.close(); });

const open = async (u, w, h) => {
  const p = await b.newPage(); p.errors = []; p.on('pageerror', (e) => p.errors.push(e.message));
  // memory games wait for the player; shorten those waits
  await p.evaluateOnNewDocument(() => { const t = window.setTimeout; window.setTimeout = (f, ms, ...a) => t(f, ms > 100 ? ms / 12 : ms, ...a); });
  await p.setViewport({ width: w, height: h, deviceScaleFactor: 1 }); await p.goto(U + u, { timeout: 0 }); return p;
};
const wide = (p) => p.evaluate(() => [...document.querySelectorAll('main h1,main h2,main p,main pre,main button,main strong,main li')].filter((e) => { const r = e.getBoundingClientRect(); return r.width && (r.right > innerWidth + 1 || r.left < -1); }).map((e) => e.textContent.slice(0, 30)));
const shot = (p, name, o) => (SH ? p.screenshot({ path: `${SH}/${name}.png`, ...o }) : null);

for (const [w, h] of [[390, 844], [1440, 900]]) {
  test(`front page ${w}px`, async () => {
    const p = await open('index.html', w, h);
    assert.deepEqual(await wide(p), []);
    await p.click('.faces button[data-m=yul]');
    assert.match(await p.$eval('#says', (e) => e.textContent), /율 → 설/);
    assert.deepEqual(await p.$$eval('a[href^="#"]', (L) => L.filter((a) => !document.getElementById(a.hash.slice(1))).map((a) => a.hash)), []);
    assert.deepEqual(await p.$$eval('main strong, header h1 span', (L) => L.filter((e) => e.getBoundingClientRect().width < 60 || (e.closest('h1') && e.getClientRects().length > 1) || e.offsetHeight > 260).map((e) => e.textContent)), [], 'squeezed titles');
    assert.deepEqual(p.errors, []);
    await p.$$eval('img[loading=lazy]', (L) => Promise.all(L.map((i) => { i.loading = 'eager'; return i.decode(); })));
    await shot(p, `front-${w}`, { fullPage: true });
    await p.close();
  });
  for (const mode of ['mix', 'versus', 'science', 'code', 'mystery', 'memory']) test(`${mode} ${w}px`, async () => {
    const p = await open(`quiz.html#${mode}`, w, h); let right = 0, n = 0, pics = 0;
    for (;;) {
      await p.waitForSelector('.opts button:enabled, canvas.board:nth-of-type(2), .end', { timeout: 60000 });
      if (await p.$('.end')) break;
      n++; assert.ok(n < 30, 'never ends'); assert.deepEqual(await wide(p), []);
      if (pics++ < 1) await shot(p, `${mode}-${w}-q`);
      if (!(await p.$('.opts'))) { // spot the difference: tap every cell of the lower picture
        for (let i = 0; i < 15 && !(await p.$('.after .next')); i++) await p.evaluate((k) => { const c = document.querySelectorAll('canvas.board')[1], r = c.getBoundingClientRect(); c.dispatchEvent(new MouseEvent('click', { clientX: r.left + r.width * ((k % 5) + 0.5) / 5, clientY: r.top + r.height * (Math.floor(k / 5) + 0.5) / 3 })); }, i);
        if (await p.$('.after.good')) right++;
      } else {
        const q = await p.evaluate(() => ({ q: document.querySelector('.q h1').textContent, o: [...document.querySelectorAll('.opts button span')].map((x) => x.textContent) }));
        const known = Q.find((x) => x.q.replaceAll('**', '') === q.q && x.options.join() === q.o.join());
        if (mode !== 'memory') assert.ok(known, q.q);
        const wrong = n % 3 === 0, pick = known ? (wrong ? (known.answer + 1) % known.options.length : known.answer) : 0;
        await p.evaluate((i) => document.querySelectorAll('.opts button')[i].click(), pick);
        const good = !!(await p.$('.after.good'));
        if (known) assert.equal(good, !wrong, q.q);
        if (good) right++;
        assert.equal(await p.$$eval('.opts .right', (x) => x.length), 1);
        assert.doesNotMatch(await p.$eval('#app', (x) => x.textContent), /null|undefined|NaN/);
        assert.ok((await p.$eval('.after p', (x) => x.textContent)).length > 5);
      }
      assert.deepEqual(await wide(p), []);
      if (pics++ < 3) await shot(p, `${mode}-${w}-a`);
      await p.evaluate(() => document.querySelector('.after .next').click());
    }
    assert.equal(+(await p.$eval('.end h1 b', (x) => x.textContent)), right);
    await shot(p, `${mode}-${w}-end`);
    await p.click('.end .next'); await p.waitForSelector('.round'); assert.deepEqual(p.errors, []); await p.close();
  });
}
test('the timer ends a lightning round', async () => {
  const p = await open('quiz.html#versus', 390, 844); await p.waitForSelector('.after .next', { timeout: 20000 });
  assert.equal(await p.$eval('.after h2', (x) => x.textContent), '시간 끝'); await p.close();
});
test('nothing is missing', () => assert.deepEqual(missing, []));
