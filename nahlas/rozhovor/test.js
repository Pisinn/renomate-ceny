// Spuštění: node rozhovor/test.js (stránka s náhradním Claudem místo skutečného)
const { chromium } = require('playwright');
const assert = require('assert'), fs = require('fs'), path = require('path');
const snimky = process.argv[2];
const soubor = n => fs.readFileSync(path.join(__dirname, n === 'index.html' ? n : '../assets/' + n), 'utf8');

const nahrada = () => {
  const db = JSON.parse(localStorage.getItem('db') || '{}');
  window.volani = []; window.receno = []; window.selzi = null;
  const sample = async (vstup, o) => {
    volani.push(vstup);
    await new Promise(r => setTimeout(r, 60));
    if (selzi) { const e = selzi; selzi = null; throw { code: e }; }
    return { text: Array.isArray(vstup) ? 'Ale, ta porada. <b id=zlo>Dvě hodiny</b> a nic.' : 'A co s tím teď bude?' };
  };
  sample.json = async v => {
    volani.push(v);
    await new Promise(r => setTimeout(r, 60));
    if (selzi) { const e = selzi; selzi = null; throw { code: e }; }
    return /Připrav situaci/.test(v)
      ? { nazev: 'Výtah s kolegyní', kde: 'Jedeš výtahem s Janou a je ticho.', postava: 'neznámá', jmeno: 'Jana', kdo: 'kolegyně', povaha: 'Je milá.', ukol: 'Dvakrát se doptej', zacni: 'To je zase den, viď?' }
      : { splneno: true, povedlo: 'Doptal ses.', rekl: window.citace || 'Co ti dalo zabrat?', lepe: 'Co ti dneska dalo nejvíc zabrat?', priste: 'Nech druhého domluvit', navazoval: 4, jasne: 9, jiste: 'x' };
  };
  const p = {};
  window.rec = p;
  const dictation = { start: async () => { p.bezi = true; if (window.zakaz) throw { code: 'not_granted' }; }, stop: async () => { p.final({ text: 'Co ti dalo zabrat?' }); p.state({ state: 'idle', reason: 'stopped' }); }, onPartial: f => { p.partial = f; }, onFinal: f => { p.final = f; }, onState: f => { p.state = f; } };
  const kolekce = cesta => ({ doc: id => ({ set: async x => { db[cesta + '/' + id] = x; if (selzi) { const e = selzi; selzi = null; throw { code: e }; } localStorage.setItem('db', JSON.stringify(db)); }, delete: async () => { delete db[cesta + '/' + id]; localStorage.setItem('db', JSON.stringify(db)); } }), orderBy: () => ({ limit: () => ({ get: async () => ({ docs: Object.keys(db).filter(k => k.slice(0, k.lastIndexOf('/')) === cesta).map(k => db[k]).sort((a, b) => b.ts - a.ts).map(x => ({ data: () => x })) }) }) }) });
  const vse = { sample, dictation, tts: { speak: async (t, o) => { receno.push([t, o.language]); }, stop() {} }, db: { collection: kolekce }, user: { id: async () => 'u1' } };
  // telefon: 'cs' mluví česky, 'en' češtinu nemá, 'nic' se neozve
  window.rekl = [];
  const t = window.telefonUmi || 'en';
  Object.defineProperty(window, 'speechSynthesis', { value: { getVoices: () => t === 'nic' ? [] : [{ lang: t === 'cs' ? 'cs-CZ' : 'en-US' }], cancel() {}, speak: u => { rekl.push(u.text); if (t === 'cs') setTimeout(() => u.onstart(), 20); } } });
  window.SpeechSynthesisUtterance = function (text) { this.text = text; };
  window.claude = { use: async n => (window.bez || []).includes(n) ? null : vse[n] };
};

(async () => {
  const b = await chromium.launch();
  const c = await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, locale: 'cs-CZ' });
  await c.route('https://x.test/**', r => { const n = new URL(r.request().url()).pathname.slice(1) || 'index.html'; r.fulfill({ body: soubor(n), contentType: n.endsWith('.js') ? 'text/javascript' : 'text/html' }); });
  const chyby = [];
  const otevri = async (hash = '', pred) => { const p = await c.newPage(); p.on('pageerror', e => chyby.push(String(e))); await p.addInitScript(nahrada); if (pred) await p.addInitScript(pred); await p.goto('https://x.test/' + hash); return p; };
  const foto = (p, n) => snimky && p.screenshot({ path: `${snimky}/${n}.png` });

  const p = await otevri();
  const klik = t => p.getByRole('button', { name: t, exact: true }).click();
  await p.getByText('S kým si dnes promluvíš?').waitFor(); await foto(p, 'c1');
  await klik('Překvap mě');
  await p.getByRole('heading', { name: 'Jana, kolegyně' }).waitFor(); await foto(p, 'c2'); // neznámá podoba spadne na Janu
  await klik('Začít mluvit');
  await p.locator('.mik').waitFor();
  assert.deepEqual(await p.evaluate(() => receno), [['To je zase den, viď?', 'cs']]);

  // Mluvení: průběžný text, dlouhé ticho nic neodešle, klepnutí odešle
  await p.locator('.mik').click();
  await p.evaluate(() => rec.partial({ text: 'Co ti' }));
  assert.equal(await p.locator('#odpoved').inputValue(), 'Co ti'); await foto(p, 'c3');
  await p.waitForTimeout(300); assert.equal(await p.locator('.ja').count(), 0);
  await p.locator('.mik').click();
  await p.getByText('Ale, ta porada.').waitFor();
  assert.equal(await p.locator('#zlo').count(), 0);
  assert.equal(await p.locator('.ja').innerText(), 'Co ti dalo zabrat?');
  assert.equal(await p.evaluate(() => receno.length), 2);
  // Claude dostal celý rozhovor a poslední slovo má uživatel
  const role = await p.evaluate(() => volani.filter(Array.isArray).pop().map(x => x.role));
  assert.deepEqual(role, ['user', 'assistant', 'user']);

  await klik('Zasekl jsem se'); await p.getByText('„A co s tím teď bude?“').waitFor(); await foto(p, 'c4');

  // Výpadek: zpráva se neztratí a jde zkusit znovu, bez zdvojení
  await p.evaluate(() => { selzi = 'rate_limited'; });
  await p.locator('#odpoved').fill('A jak to dopadlo?'); await klik('Odeslat');
  await p.getByText('vyčerpaný limit').waitFor(); await klik('Zkusit znovu');
  await p.waitForFunction(() => document.querySelectorAll('.oni').length === 3);
  assert.equal(await p.locator('.ja').count(), 2);

  // Hodnocení, i s čísly mimo rozsah
  await klik('Ukončit a zhodnotit'); await p.getByText('Úkol splněn!').waitFor();
  assert(await p.getByText('Řekl jsi: „Co ti dalo zabrat?“').isVisible());
  assert(await p.getByText('Jasné věty: 5 z 5').isVisible()); assert(await p.getByText('Jistá slova: 1 z 5').isVisible());
  await foto(p, 'c5');
  // Uložení: výpadek se ohlásí, podruhé projde
  await p.evaluate(() => { selzi = 'unavailable'; });
  await klik('Uložit tenhle rozhovor'); await p.getByText('nepodařilo uložit').waitFor();
  await klik('Uložit tenhle rozhovor'); await p.getByText('Rozhovor je uložený').waitFor();
  assert.equal(await p.getByRole('button', { name: 'Uložit tenhle rozhovor' }).count(), 0);
  // Vymyšlená citace se neukáže
  await klik('Zkusit znovu totéž'); await p.evaluate(() => { citace = 'Tohle jsem neřekl'; });
  await p.locator('#odpoved').fill('Hm.'); await klik('Odeslat'); await p.getByText('Ale, ta porada.').waitFor();
  await klik('Ukončit a zhodnotit'); await p.getByText('Úkol splněn!').waitFor();
  assert.equal(await p.getByText('Tohle jsem neřekl').count(), 0);

  // Historie přežije a ovlivní další situaci
  const p2 = await otevri(); await p2.getByText('Nech druhého domluvit').waitFor(); await foto(p2, 'c6');
  await p2.getByRole('button', { name: 'Práce', exact: true }).click(); await p2.getByText('Začít mluvit').waitFor();
  assert(/vymysli jinou: Výtah s kolegyní.*\n.*Nech druhého domluvit/.test(await p2.evaluate(() => volani[0])));

  // Uložený rozhovor jde po znovuotevření přečíst a na druhé klepnutí smazat
  const p7 = await otevri(); await p7.getByRole('button', { name: /^Výtah s kolegyní,/ }).click();
  await p7.getByText('A jak to dopadlo?').waitFor(); assert.equal(await p7.locator('#zlo').count(), 0); await foto(p7, 'c7');
  await p7.getByRole('button', { name: 'Smazat', exact: true }).click(); await p7.getByRole('button', { name: /Opravdu smazat/ }).click();
  await p7.getByText('S kým si dnes promluvíš?').waitFor(); assert.equal(await p7.getByText('Uložené rozhovory').count(), 0);
  assert(await p7.getByText('Nech druhého domluvit').isVisible()); // historie zůstala
  await p7.close();
  // Odkaz z lekce
  const p3 = await otevri('#lekce-6'); await p3.getByText('Lekce: doptávat se').waitFor();
  await p3.getByRole('button', { name: 'Začít situaci k lekci' }).click(); await p3.getByText('Začít mluvit').waitFor();
  assert(/klíč jana/.test(await p3.evaluate(() => volani[0])));

  // Bez mikrofonu a hlasu jde psát; zakázaný mikrofon také
  const p4 = await otevri('', () => { window.bez = ['dictation', 'tts', 'db']; });
  await p4.getByRole('button', { name: 'Překvap mě' }).click(); await p4.getByRole('button', { name: 'Začít mluvit' }).click();
  await p4.getByText('mikrofon na klávesnici').waitFor(); assert.equal(await p4.locator('.mik').count(), 0);
  const p5 = await otevri('', () => { window.zakaz = true; });
  await p5.getByRole('button', { name: 'Překvap mě' }).click(); await p5.getByRole('button', { name: 'Začít mluvit' }).click();
  await p5.locator('.mik').click(); await p5.getByText('Mikrofon není povolený').waitFor(); assert.equal(await p5.locator('.mik').count(), 0);
  // Hlas telefonu má přednost, Claude zaskočí jen když telefon mlčí
  for (const [umi, telefon, claude] of [['cs', 1, 0], ['nic', 1, 1]]) {
    const q = await c.newPage(); q.on('pageerror', e => chyby.push(String(e)));
    await q.addInitScript(u => { window.telefonUmi = u; }, umi); await q.addInitScript(nahrada); await q.goto('https://x.test/');
    await q.getByRole('button', { name: 'Překvap mě' }).click(); await q.getByRole('button', { name: 'Začít mluvit' }).click();
    await q.waitForTimeout(3300);
    assert.deepEqual(await q.evaluate(() => [rekl.length, receno.length]), [telefon, claude], umi);
  }
  // Bez Clauda se ukáže proč
  const p6 = await otevri('', () => { window.bez = ['sample']; });
  await p6.getByRole('button', { name: 'Překvap mě' }).click(); await p6.getByText('Claude tu není k dispozici').waitFor();

  await p2.setViewportSize({ width: 320, height: 640 });
  assert(await p2.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  assert.deepEqual(chyby, []);
  await b.close(); console.log('OK');
})().catch(e => { console.error(e); process.exit(1); });
