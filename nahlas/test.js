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
  const foto = n => snimky && p.screenshot({ path: `${snimky}/${n}.png`, fullPage: true });
  const pocet = () => p.evaluate(async () => (await nahravky()).map(n => [n.l, n.delka, n.blob.size > 0]));
  const nahraj = async i => { await p.locator('.rec').nth(i).click(); await p.waitForTimeout(1200); await p.locator('.rec').nth(i).click(); await p.getByText('Uloženo v telefonu.').nth(0).waitFor(); await p.waitForTimeout(200); };

  await p.goto(url);
  await p.getByText('den 1 ze 6').waitFor(); await foto('1-dnes');

  // Lekce 1: nahrávka se uloží, ale nenabídne k poslechu
  await klik('Nahlas, 10 minut');
  await nahraj(0);
  assert(await p.getByText('Zatím ji neposlouchej').isVisible());
  assert.equal(await p.getByRole('button', { name: 'Přehrát' }).count(), 0);
  await foto('2-lekce');
  await klik(/^2$/);
  await klik('Lekce hotová');
  await p.getByText('den 2 ze 6').waitFor();
  await p.getByText('Dnešní lekce je hotová').waitFor();
  assert.equal(await p.getByText('Chybí ti první nahrávka').count(), 0); await foto('3-po-lekci');
  await klik(/^5$/); // úkol dopadl
  await p.waitForTimeout(100);

  // Odchod během nahrávání nahrávku uloží a uvolní mikrofon
  await klik('Nahlas, 10 minut');
  await p.locator('.rec').click(); await p.waitForTimeout(1200);
  await p.evaluate(() => { location.hash = 'pokrok'; });
  await p.getByText('1/24').waitFor();
  assert.equal(await p.getByRole('button', { name: 'Smazat', exact: true }).count(), 2); // i právě ukončená je hned vidět
  assert.equal((await pocet()).length, 2);
  assert.equal(await p.evaluate(() => nahrava), null);

  // Z lekce zůstává první a poslední
  await p.goto(url + '#lekce/2/nahlas');
  await nahraj(0); const prvni = await p.evaluate(async () => (await nahravky()).pop().id);
  await nahraj(1); await nahraj(1);
  const l3 = await p.evaluate(async () => (await nahravky()).filter(n => n.l === 2).map(n => n.id));
  assert.equal(l3.length, 2); assert.equal(l3[0], prvni);
  // Rozbor se otevře až po odhadu a nahrávka jde přehrát
  assert.equal(await p.getByText('jako by mluvil někdo cizí').isVisible(), false);
  await klik(/^3$/);
  await p.getByRole('button', { name: '▶ Přehrát' }).first().click();
  await p.waitForFunction(() => zvuk.currentTime > 0.1);
  await foto('4-rozbor');

  // Rozhovor: povinné pole, HTML se nevykoná
  await p.goto(url + '#rozhovor');
  await klik('Jsem připravený'); await p.getByText('Napiš aspoň, co chceš.').waitFor();
  await p.getByLabel('Co chci?').fill('<b id=zlo>x</b>');
  await p.getByLabel('Moje první věta').fill('Dobrý den, mám prosbu.');
  await foto('5-rozhovor');
  await klik('Jsem připravený');
  await p.getByText('<b id=zlo>').waitFor();
  assert.equal(await p.locator('#zlo').count(), 0);

  // Po znovuotevření vše zůstane
  await p.close();
  const p2 = await c.newPage(); p2.on('pageerror', e => chyby.push(String(e))); p2.on('dialog', d => d.accept());
  await p2.goto(url); await p2.getByText('<b id=zlo>').waitFor();
  await p2.goto(url + '#pokrok'); await p2.getByText('V průměru čekáš 2 a dopadne to na 5.').waitFor();
  assert(await p2.getByText('1/24').isVisible());
  if (snimky) await p2.screenshot({ path: `${snimky}/6-pokrok.png`, fullPage: true });
  await p2.getByRole('button', { name: 'Smazat všechny nahrávky' }).click();
  await p2.getByText('Zatím žádné.').waitFor();

  // Tichá a krátká verze, konec programu; šířka bez vodorovného posunu
  for (let i = 1; i < 24; i++) {
    await p2.goto(url + '#dnes');
    await p2.getByText(`Týden ${Math.floor(i / 6) + 1}, den ${i % 6 + 1} ze 6`).waitFor();
    await p2.getByRole('button', { name: i % 2 ? 'Jsem mezi lidmi' : 'Špatný den' }).click();
    await p2.getByRole('button', { name: 'Lekce hotová' }).click();
  }
  await p2.getByText('Máš za sebou celý program').waitFor();
  await p2.setViewportSize({ width: 320, height: 640 });
  for (const s of ['dnes', 'lekce/0/nahlas', 'rozhovor', 'pokrok', 'pomoc']) {
    await p2.goto(url + '#' + s); await p2.waitForTimeout(100);
    assert(await p2.evaluate(() => document.documentElement.scrollWidth <= innerWidth), s);
  }
  if (snimky) { await p2.setViewportSize(okno.viewport); await p2.emulateMedia({ colorScheme: 'dark' }); await p2.screenshot({ path: `${snimky}/7-pomoc-tmava.png`, fullPage: true }); }

  // Poslední lekce přehraje první den i dnešek
  const p4 = await (await b.newContext(okno)).newPage(); p4.on('pageerror', e => chyby.push(String(e)));
  for (const i of [0, 23]) {
    await p4.goto(`${url}#lekce/${i}/nahlas`); await p4.locator('.rec').click(); await p4.waitForTimeout(1200); await p4.locator('.rec').click();
    await p4.getByText('Uloženo v telefonu.').waitFor(); await p4.evaluate(() => ukladani);
  }
  for (const t of ['▶ První den', '▶ Dnes']) {
    await p4.getByRole('button', { name: t }).click(); await p4.waitForFunction(() => zvuk.currentTime > 0.1);
  }
  if (snimky) await p4.screenshot({ path: `${snimky}/8-lekce24.png`, fullPage: true });

  // Každá lekce je úplná a rozbor má před sebou nahrávku
  const vadne = await p4.evaluate(() => LEKCE.filter(l => !l.nazev || !l.tip || !l.ukol || !l.ticho || !l.kratce
    || l.kroky.some((k, j) => !k.text || ((k.rozbor || k.porovnani) && !(l.kroky[j - 1] || {}).rec))).map(l => l.nazev));
  assert.deepEqual(vadne, []);

  // Odmítnutý mikrofon lekci nezablokuje
  const p3 = await (await b.newContext(okno)).newPage();
  await p3.addInitScript(() => { navigator.mediaDevices.getUserMedia = () => Promise.reject(new Error('ne')); });
  await p3.goto(url + '#lekce/0/nahlas');
  await p3.locator('.rec').click(); await p3.getByText('Mikrofon není povolený').waitFor();
  await p3.getByRole('button', { name: 'Lekce hotová' }).click(); await p3.getByText('den 2 ze 6').waitFor();
  await p3.getByRole('button', { name: 'Doplnit nahrávku' }).click(); await p3.getByText('Co mě baví a proč').waitFor();

  assert.deepEqual(chyby, []);
  await b.close(); srv.close();
  console.log('OK');
})().catch(e => { console.error(e); process.exit(1); });
