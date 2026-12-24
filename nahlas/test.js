// Spuštění: node test.js (potřebuje Playwright s Chromiem)
const { chromium } = require('playwright');
const assert = require('assert');
const fs = require('fs'), http = require('http'), path = require('path');
const A = path.join(__dirname, 'assets');
const snimky = process.argv[2];

(async () => {
  const srv = http.createServer((q, r) => {
    const f = path.join(A, q.url === '/' ? 'index.html' : path.basename(q.url));
    if (!fs.existsSync(f)) { r.statusCode = 404; return r.end(); }
    r.setHeader('content-type', f.endsWith('.js') ? 'text/javascript' : 'text/html');
    r.end(fs.readFileSync(f));
  }).listen(0);
  const url = `http://localhost:${srv.address().port}/`;
  const b = await chromium.launch({ args: ['--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream'] });
  const okno = { viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, locale: 'cs-CZ' };
  const c = await b.newContext(okno);
  const p = await c.newPage();
  const chyby = [];
  p.on('pageerror', e => chyby.push(String(e)));
  p.on('dialog', d => d.accept());
  const klik = (t, i = 0) => p.getByRole('button', { name: t }).nth(i).click();
  const foto = n => snimky && p.screenshot({ path: `${snimky}/${n}.png`, fullPage: false });
  const pocet = () => p.evaluate(async () => (await nahravky()).map(n => [n.l, n.delka, n.blob.size > 0]));
  const nahraj = async i => { await p.locator('.rec').nth(i).click(); await p.waitForTimeout(1200); await p.locator('.rec').nth(i).click(); await p.getByText('Uloženo v telefonu.').nth(0).waitFor(); await p.waitForTimeout(200); };

  const dal = (q = p) => q.locator('.dole button').first().click();
  const krok = async (q, hash) => { await q.goto(url + '#' + hash); await q.locator('.pruh').waitFor(); };
  const spravne = (q = p) => q.evaluate(() => { const s = SITUACE[+location.hash.split('/')[1]]; document.querySelectorAll('.moznost')[s.moznosti.findIndex(m => m[2])].click(); });
  await c.grantPermissions(['clipboard-read', 'clipboard-write']);

  await p.goto(url);
  await p.getByText('den 1 ze 6').waitFor(); await foto('1-cesta');
  assert.equal(await p.locator('.uzel:enabled').count(), 1); // další lekce jsou zamčené

  // Lekce 1 krok za krokem
  await klik('Začít lekci'); await p.getByText('Dnešní myšlenka').waitFor(); await foto('2-tip');
  await dal(); await p.locator('.moznost').first().click();
  assert(await p.getByText('Zkus ještě jinou').isVisible());
  assert(await p.locator('.dole .main').isDisabled());
  await spravne(); assert(await p.getByText('Přesně tak').isVisible()); await foto('3-situace');
  await dal(); await dal();
  await nahraj(0);
  assert(await p.getByText('Zatím ji neposlouchej').isVisible());
  assert.equal(await p.getByRole('button', { name: 'Přehrát' }).count(), 0);
  await foto('4-nahravani');

  // Zavřená lekce pokračuje tam, kde skončila
  await klik('Zavřít lekci'); await klik('Pokračovat v lekci');
  await p.getByText('Mluv 2 minuty').waitFor();
  await dal(); await dal(); await dal();
  await p.getByRole('button', { name: 'Mluvit v Gemini' }).click();
  await p.getByText('Zadání je zkopírované').waitFor();
  const zadani = await p.evaluate(() => navigator.clipboard.readText());
  assert(/Petr, můj šéf/.test(zadani) && /Začni větou/.test(zadani) && !/undefined|null/.test(zadani));
  await foto('5-gemini');
  await dal(); await klik(/^2$/); await dal();
  await p.getByText('Lekce hotová!').waitFor();
  assert(await p.getByText('Hotovo 1 z 24. 1 den v tempu.').isVisible()); await p.waitForTimeout(300); await foto('6-hotovo');
  await klik('Zpět na cestu'); await p.getByText('den 2 ze 6').waitFor();
  assert.equal(await p.getByText('Chybí ti první nahrávka').count(), 0);
  await foto('7-cesta-po-lekci');
  await klik(/^5$/); // úkol dopadl
  await p.waitForTimeout(100);

  // Odchod během nahrávání nahrávku uloží a uvolní mikrofon
  await krok(p, 'lekce/1/nahlas/3');
  await p.locator('.rec').click(); await p.waitForTimeout(1200);
  await p.evaluate(() => { location.hash = 'pokrok'; });
  await p.getByText('1/24').waitFor();
  assert.equal(await p.getByRole('button', { name: 'Smazat', exact: true }).count(), 2); // i právě ukončená je hned vidět
  assert.equal((await pocet()).length, 2);
  assert.equal(await p.evaluate(() => nahrava), null);

  // Z lekce zůstává první a poslední
  await krok(p, 'lekce/2/nahlas/2');
  await nahraj(0); const prvni = await p.evaluate(async () => (await nahravky()).pop().id);
  await nahraj(0); await nahraj(0);
  const l3 = await p.evaluate(async () => (await nahravky()).filter(n => n.l === 2).map(n => n.id));
  assert.equal(l3.length, 2); assert.equal(l3[0], prvni);
  // Rozbor se otevře až po odhadu a nahrávka jde přehrát
  await dal();
  assert.equal(await p.getByText('jako by mluvil někdo cizí').isVisible(), false);
  await klik(/^3$/);
  await p.getByRole('button', { name: '▶ Přehrát' }).first().click();
  await p.waitForFunction(() => zvuk.currentTime > 0.1);
  await foto('8-rozbor');

  // Rozhovor: povinné pole, HTML se nevykoná, zadání obsahuje vyplněné
  await p.goto(url + '#rozhovor');
  await klik('Jsem připravený'); await p.getByText('Napiš nahoře aspoň, co chceš.').waitFor();
  await p.getByLabel('Co chci?').fill('<b id=zlo>x</b>');
  await p.getByLabel('S kým?').fill('šéf');
  await klik('Zahrát si to v Gemini'); await p.getByText('Zadání je zkopírované').waitFor();
  const muj = await p.evaluate(() => navigator.clipboard.readText());
  assert(/rozhovor: šéf/.test(muj) && /chci <b id=zlo>x/.test(muj) && !/undefined/.test(muj));
  await foto('9-rozhovor');
  await klik('Jsem připravený');
  await p.getByText('<b id=zlo>').waitFor();
  assert.equal(await p.locator('#zlo').count(), 0);

  // Po znovuotevření vše zůstane
  await p.close();
  const p2 = await c.newPage(); p2.on('pageerror', e => chyby.push(String(e))); p2.on('dialog', d => d.accept());
  await p2.goto(url); await p2.getByText('<b id=zlo>').waitFor();
  await p2.goto(url + '#pokrok'); await p2.getByText('V průměru čekáš 2 a dopadne to na 5.').waitFor();
  if (snimky) await p2.screenshot({ path: `${snimky}/a-pokrok.png` });
  await p2.getByRole('button', { name: 'Smazat všechny nahrávky' }).click();
  await p2.getByText('Zatím žádné.').waitFor();

  // Tempo: den volna ho nezruší, dva ano
  const tempa = await p2.evaluate(() => {
    const puvodni = stav.hotovo, den = n => ({ l: 0, ts: Date.now() - n * 864e5, rezim: 'nahlas' });
    const v = [[], [0], [0, 1, 2], [1, 2], [2, 3], [3, 4], [0, 2, 3], [0, 3]].map(d => { stav.hotovo = d.map(den); return tempo(); });
    stav.hotovo = puvodni; return v;
  });
  assert.deepEqual(tempa, [0, 1, 3, 2, 2, 0, 3, 1]);

  // Tichá a krátká verze až do konce programu
  for (let i = 1; i < 24; i++) {
    await p2.goto(url + '#dnes');
    await p2.getByText(`Týden ${Math.floor(i / 6) + 1}, den ${i % 6 + 1} ze 6`).waitFor();
    await p2.locator('.dole').getByRole('button', { name: i % 2 ? 'Mezi lidmi' : 'Jen 2 minuty' }).click();
    await p2.getByText('Dnešní myšlenka').waitFor(); await dal(p2);
    await p2.locator('.moznost').first().waitFor(); await spravne(p2); await dal(p2); await dal(p2);
    await p2.getByText('Dokončit lekci').waitFor(); await dal(p2);
    await p2.getByText('Zpět na cestu').waitFor();
  }
  await p2.goto(url + '#dnes'); await p2.getByText('Zvládl jsi to celé').waitFor();

  // Na malém telefonu nic nepřetéká, v žádném kroku žádné lekce
  await p2.setViewportSize({ width: 320, height: 640 });
  for (const x of ['dnes', 'rozhovor', 'pokrok', 'pomoc', 'hotovo/0', ...[...Array(24).keys()].flatMap(i => [0, 1, 2, 3, 4, 5, 6, 7].map(k => `lekce/${i}/nahlas/${k}`))]) {
    await p2.evaluate(x => { location.hash = x; }, x);
    await p2.waitForFunction(x => location.hash === '#' + x && document.querySelector('#app').children.length, x); await p2.waitForTimeout(15);
    assert(await p2.evaluate(() => document.documentElement.scrollWidth <= innerWidth), x);
  }

  // Poslední lekce přehraje první den i dnešek
  const p4 = await (await b.newContext(okno)).newPage(); p4.on('pageerror', e => chyby.push(String(e)));
  for (const h of ['lekce/0/nahlas/3', 'lekce/23/nahlas/2']) {
    await krok(p4, h); await p4.locator('.rec').click(); await p4.waitForTimeout(1200); await p4.locator('.rec').click();
    await p4.getByText('Uloženo v telefonu.').waitFor(); await p4.evaluate(() => ukladani);
  }
  await dal(p4);
  for (const t of ['▶ První den', '▶ Dnes']) {
    await p4.getByRole('button', { name: t }).click(); await p4.waitForFunction(() => zvuk.currentTime > 0.1);
  }

  // Data z verze 1.1 se načtou
  const p5 = await (await b.newContext(okno)).newPage(); p5.on('pageerror', e => chyby.push(String(e)));
  await p5.addInitScript(() => localStorage.setItem('nahlas', JSON.stringify({ hotovo: [{ l: 0, ts: Date.now(), rezim: 'nahlas' }], denik: [], poznamky: {}, vety: ['A', 'B', 'C'], koncept: {}, pripominka: '' })));
  await p5.goto(url); await p5.getByText('den 2 ze 6').waitFor();
  await p5.getByRole('button', { name: 'Doplnit nahrávku' }).click(); await p5.getByText('Co mě baví a proč').waitFor();

  // Obsah: každá lekce i situace je úplná, rozbor má před sebou nahrávku
  const vadne = await p4.evaluate(() => LEKCE.filter((l, i) => {
    const s = SITUACE[i];
    return !l.nazev || !l.tip || !l.ukol || !l.ticho || !l.kratce
      || l.kroky.some((k, j) => !k.text || ((k.rozbor || k.porovnani) && !(l.kroky[j - 1] || {}).rec))
      || !s || !POSTAVY[s.kdo] || !VLASY[s.kdo] || !s.kde || !s.otazka || !s.cvik || !s.zacni || s.moznosti.length !== 3 || s.moznosti.filter(m => m[2]).length !== 1;
  }).map(l => l.nazev));
  assert.deepEqual(vadne, []);
  assert.equal(await p4.evaluate(() => SITUACE.length), 24);

  if (snimky) {
    await p4.goto(url); await p4.evaluate(() => { const d = document.createElement('div'); d.id = 'vsichni'; d.style.cssText = 'position:fixed;z-index:9;top:0;left:0;right:0;bottom:0;background:#0e1226;display:grid;grid-template-columns:1fr 1fr;align-content:center;gap:20px'; Object.keys(POSTAVY).forEach(k => d.append(postava(k, 160))); document.body.append(d); });
    await p4.screenshot({ path: `${snimky}/b-postavy.png` });
  }

  // Odmítnutý mikrofon lekci nezablokuje
  const p3 = await (await b.newContext(okno)).newPage();
  await p3.addInitScript(() => { navigator.mediaDevices.getUserMedia = () => Promise.reject(new Error('ne')); });
  await krok(p3, 'lekce/0/nahlas/3');
  await p3.locator('.rec').click(); await p3.getByText('Mikrofon není povolený').waitFor();
  assert(await p3.locator('.dole .main').isEnabled());

  assert.deepEqual(chyby, []);
  await b.close(); srv.close();
  console.log('OK');
})().catch(e => { console.error(e); process.exit(1); });
