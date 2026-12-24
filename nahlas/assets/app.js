'use strict';

// ---------- data ----------
const stav = Object.assign({
  hotovo: [],   // { l, ts, rezim: 'nahlas' | 'ticho' | 'kratce' }
  denik: [],    // { id, co, body: [], pred, po, ukol }
  poznamky: {}, // 'lekce-pole' -> text
  vety: ['Moment, srovnám si myšlenku.', 'Řeknu to jinak.', 'Ztratil jsem nit. Kde jsem skončil?'],
  koncept: {},
  pripominka: '',
  rozdelano: null, // { l, rezim, k } rozdělaná lekce
}, JSON.parse(localStorage.getItem('nahlas') || '{}'));
const uloz = () => localStorage.setItem('nahlas', JSON.stringify(stav));

const dbReady = new Promise((ok, chyba) => {
  const r = indexedDB.open('nahlas', 1);
  r.onupgradeneeded = () => r.result.createObjectStore('nahravky', { keyPath: 'id', autoIncrement: true });
  r.onsuccess = () => ok(r.result);
  r.onerror = () => chyba(r.error);
});
async function db(rezim, akce) {
  const t = (await dbReady).transaction('nahravky', rezim);
  const r = akce(t.objectStore('nahravky'));
  return new Promise((ok, chyba) => {
    t.oncomplete = () => ok(r.result);
    t.onerror = t.onabort = () => chyba(t.error);
  });
}
const nahravky = () => db('readonly', s => s.getAll());

// Z každé lekce zůstává první a poslední nahrávka.
async function ulozNahravku(n) {
  const stare = (await nahravky()).filter(x => x.l === n.l).slice(1);
  await db('readwrite', s => { stare.forEach(x => s.delete(x.id)); return s.add(n); });
}

// ---------- drobnosti ----------
function h(znacka, vlastnosti, ...deti) {
  const e = Object.assign(document.createElement(znacka), vlastnosti);
  e.append(...deti.flat().filter(x => x != null && x !== false));
  return e;
}
const karta = (...deti) => h('section', { className: 'card stack' }, ...deti);
const cas = s => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
const datum = ts => new Date(ts).toLocaleDateString('cs-CZ');
const jeDnes = ts => new Date(ts).toDateString() === new Date().toDateString();
const jdi = kam => location.replace('#' + kam);

function pole(popis, objekt, klic, dlouhe) {
  return h('label', {}, popis, h(dlouhe ? 'textarea' : 'input', {
    value: objekt[klic] || '', rows: 2,
    oninput: e => { objekt[klic] = e.target.value; uloz(); },
  }));
}

function hodnoceni(otazka, vybrano) {
  const tlacitka = [1, 2, 3, 4, 5].map(n => {
    const b = h('button', { textContent: n, onclick: () => {
      tlacitka.forEach(x => x.setAttribute('aria-pressed', x === b));
      vybrano(n);
    } });
    b.setAttribute('aria-pressed', false);
    return b;
  });
  const skupina = h('div', { className: 'volby' }, tlacitka);
  skupina.setAttribute('role', 'group');
  skupina.setAttribute('aria-label', otazka);
  return h('div', {}, h('p', {}, otazka, h('span', { className: 'mute stupnice' }, '1 špatně, 5 skvěle')), skupina);
}

// ---------- zvuk ----------
const zvuk = new Audio();
let hraje = null;
function stopZvuk() {
  zvuk.pause();
  if (hraje) hraje.textContent = hraje.popis;
  hraje = null;
}
zvuk.onended = stopZvuk;

function prehrat(popis, najdi) {
  const b = h('button', { textContent: popis, popis, onclick: async () => {
    if (hraje === b) return stopZvuk();
    stopZvuk();
    const n = await najdi();
    if (!n) { b.textContent = 'Nahrávka tu není. Nejdřív něco nahraj.'; return; }
    URL.revokeObjectURL(zvuk.src);
    zvuk.src = URL.createObjectURL(n.blob);
    hraje = b;
    b.textContent = '■ Zastavit';
    zvuk.play().catch(() => { stopZvuk(); b.textContent = 'Nahrávku nejde přehrát.'; });
  } });
  return b;
}
const posledni = l => async () => { await ukladani; return (await nahravky()).filter(x => x.l === l).pop(); };

// Úpravy pro telefonování jen zatěžují procesor a mění hlas, který si má člověk poslechnout.
const BEZ_UPRAV = { echoCancellation: false, noiseSuppression: false, autoGainControl: false };
let nahrava = null; // běžící MediaRecorder
let ukladani = Promise.resolve(); // Pokrok čeká, až se poslední nahrávka uloží
function stopNahravani() {
  if (!nahrava || nahrava.state !== 'recording') return;
  nahrava.konec = Date.now(); // stop() může chvíli trvat, délka se počítá odsud
  nahrava.stop();
}

function rekorder(l, nazev, limit, poUlozeni) {
  const zprava = h('p', { className: 'mute' });
  zprava.setAttribute('role', 'status');
  const popis = `● Nahrát, nejvýš ${cas(limit)}`;
  const vysledek = h('div', { className: 'stack' });
  const b = h('button', { className: 'rec', textContent: popis, onclick: async () => {
    if (nahrava) return stopNahravani();
    stopZvuk();
    b.disabled = true;
    let proud;
    try {
      proud = await navigator.mediaDevices.getUserMedia({ audio: BEZ_UPRAV });
    } catch (e) {
      zprava.textContent = 'Mikrofon není povolený. Nevadí, řekni to nahlas a pokračuj. Povolíš ho v nastavení telefonu u aplikace Nahlas.';
      return;
    } finally {
      b.disabled = false;
    }
    if (!b.isConnected || document.hidden) return proud.getTracks().forEach(t => t.stop());

    const casti = [], start = Date.now(), r = nahrava = new MediaRecorder(proud);
    const delka = () => Math.min(limit, Math.round(((r.konec || Date.now()) - start) / 1000));
    const tik = setInterval(() => {
      b.textContent = `■ Hotovo, zbývá ${cas(limit - delka())}`;
      if (delka() >= limit) stopNahravani();
    }, 250);
    r.ondataavailable = e => casti.push(e.data);
    let ulozeno;
    ukladani = new Promise(ok => { ulozeno = ok; });
    r.onstop = async () => {
      clearInterval(tik);
      nahrava = null;
      proud.getTracks().forEach(t => t.stop());
      b.classList.remove('on');
      b.textContent = '● Nahrát znovu';
      try {
        await ulozNahravku({ l, nazev, ts: start, delka: delka(), blob: new Blob(casti, { type: r.mimeType }) });
        zprava.textContent = 'Uloženo v telefonu.';
        vysledek.textContent = '';
        vysledek.append(poUlozeni());
      } catch (e) {
        zprava.textContent = 'Nahrávku se nepodařilo uložit. Možná je v telefonu málo místa.';
      } finally {
        ulozeno();
      }
    };
    r.start();
    zprava.textContent = '';
    b.classList.add('on');
    b.textContent = `■ Hotovo, zbývá ${cas(limit)}`;
  } });
  return h('div', { className: 'stack' }, b, zprava, vysledek);
}

// ---------- postavy ----------
const VLASY = {
  jana: ['#3a2320', 'M50 104c-9-68 108-70 100 0 4 32 2 50-4 60H54c-6-10-8-30-4-60z', 'M64 94c8-36 54-44 74-4-22 2-40-6-48-16-4 10-14 18-26 20z', '#7cc4ff', '#33407d'],
  petr: ['#8d93a8', 'M60 106c-10-62 90-62 80 0z', 'M65 94c0-44 70-44 70 0-2-12-8-18-16-20-14-4-26 2-38 0-8 2-14 8-16 20z', '#f3f1ff', '#4a3560'],
  eva: ['#d98a3d', 'M80 44a21 21 0 1 0 40 0zM60 98c-6-54 86-54 80 0z', 'M64 94c6-32 64-34 72 0-20-12-50-12-72 0z', '#6fd6a8', '#1f4d4a'],
  tomas: ['#1d1a26', 'M60 96c-10-58 94-60 80 0z', 'M62 96c2-22 20-20 26-32 10 14 40 6 50 32-10-10-60-12-76 0z', '#ffd166', '#2f4a80'],
  marie: ['#d9dcec', 'M54 104c-16-66 108-66 92 0 4 16-4 28-12 30H66c-8-2-16-14-12-30z', 'M65 98c2-46 68-46 70 0-6-14-18-22-35-22s-29 8-35 22z', '#c79bff', '#5a3150'],
  ema: ['#f0b429', 'M58 98c-6-52 90-52 84 0zM36 96a15 20 0 1 0 28 8zM164 96a15 20 0 1 1-28 8z', 'M64 90c12-26 60-26 72 0z', '#ff7a52', '#2a5a78'],
};
function postava(kdo, velikost) {
  const [barva, vzadu, vpredu, triko, pozadi] = VLASY[kdo];
  const e = h('div', { className: 'postava' });
  e.style.width = `${velikost}px`;
  e.innerHTML = `<svg viewBox="0 0 200 200" aria-hidden="true"><clipPath id="kruh"><circle cx="100" cy="100" r="100"/></clipPath><g clip-path="url(#kruh)"><path d="M0 0h200v200H0z" fill="${pozadi}"/><path d="${vzadu}" fill="${barva}"/><path d="M36 204c4-38 30-50 64-50s60 12 64 50z" fill="${triko}"/><path d="M85 130h30v26c-6 11-24 11-30 0z" fill="#d99a78"/><ellipse cx="100" cy="102" rx="35" ry="41" fill="#efb793"/><path d="${vpredu}" fill="${barva}"/><circle cx="87" cy="104" r="4" fill="#2a1712"/><circle cx="113" cy="104" r="4" fill="#2a1712"/>${kdo === 'petr' || kdo === 'marie' ? '<path d="M76 104a11 11 0 1 0 22 0 11 11 0 1 0-22 0M102 104a11 11 0 1 0 22 0 11 11 0 1 0-22 0M98 104h4" fill="none" stroke="#2a1712" stroke-width="2.5"/>' : ''}<path d="M88 122q12 10 24 0" stroke="#8d3f34" stroke-width="4" fill="none" stroke-linecap="round"/></g></svg>`;
  return e;
}

// ---------- Gemini ----------
const zadani = (role, cvik, zacni) => `Zahraj si se mnou rozhovor v češtině. ${role}
Trénuju: ${cvik}.
${zacni ? `Začni větou: „${zacni}“` : 'Začni krátkým pozdravem.'}
Mluv krátce, nejvýš dvě věty, a pak počkej na mě.
Když se zaseknu, dej mi čas a nepospíchej.
Neopravuj mě během rozhovoru.
Až řeknu „konec“, přestaň hrát a řekni mi:
1. co se mi povedlo,
2. jednu moji větu a jak ji říct líp.`;

function gemini(text, popis) {
  const zprava = h('p', { className: 'mute' });
  zprava.setAttribute('role', 'status');
  return h('div', { className: 'stack' },
    h('button', { className: 'main', onclick: async () => {
      stopNahravani();
      const t = text();
      if (window.Android) Android.gemini(t);
      else await navigator.clipboard.writeText(t).catch(() => {});
      zprava.textContent = 'Zadání je zkopírované. Kdyby se Gemini neotevřelo, otevři ho ručně.';
    } }, popis),
    zprava,
    h('ol', {}, h('li', {}, 'Podrž prst v políčku Gemini, vlož zadání a odešli ho.'), h('li', {}, 'Ve stejném chatu klepni na ikonu Live a mluv.'), h('li', {}, 'Na závěr řekni „konec“ a poslechni si, co zlepšit.')));
}

// ---------- obrazovky ----------
const REZIMY = { nahlas: 'Nahlas', ticho: 'Mezi lidmi', kratce: 'Jen 2 minuty' };
const TYDNY = ['Rozmluv se', 'Mluv jasně', 'Zni jistě', 'Zaujmi'];
const TYDEN = 6; // lekcí v týdnu
const jeHotova = i => stav.hotovo.some(x => x.l === i);
const dalsi = () => LEKCE.findIndex((_, i) => !jeHotova(i));

// Dny s lekcí za sebou. Jeden den volna tempo nezruší, program má šest lekcí týdně.
function tempo() {
  const den = ts => { const d = new Date(ts); return Math.round(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 864e5); };
  let ocekavany = den(Date.now()), pocet = 0;
  for (const d of [...new Set(stav.hotovo.map(x => den(x.ts)))].sort((a, b) => b - a)) {
    if (ocekavany - d > (pocet ? 1 : 2)) break;
    pocet++;
    ocekavany = d - 1;
  }
  return pocet;
}
const dnu = n => `${n} ${n === 1 ? 'den' : n < 5 ? 'dny' : 'dní'}`;

function cekajici(z) {
  return karta(
    h('p', { className: 'stitek' }, z.ukol ? 'Úkol v reálu' : 'Čeká tě rozhovor'),
    h('p', {}, z.co),
    z.body.map(t => h('p', { className: 'mute' }, t)),
    hodnoceni('Jak to dopadlo?', n => { z.po = n; uloz(); kresli(); }),
    h('button', { className: 'text', onclick: () => { stav.denik = stav.denik.filter(x => x !== z); uloz(); kresli(); } }, 'Nedošlo na to, smazat'),
  );
}

function uzel(i, ted) {
  const hotova = jeHotova(i), vpravo = i % 2 === 1, posledniVTydnu = i % TYDEN === TYDEN - 1;
  const b = h('button', { className: `uzel${vpravo ? ' vpravo' : ''}${hotova ? ' hotovy' : i === ted ? ' ted' : ''}`, disabled: !hotova && i !== ted, onclick: () => { location.hash = `lekce/${i}/nahlas`; } },
    h('span', { className: 'kolo' }, hotova ? '✓' : posledniVTydnu ? '★' : i % TYDEN + 1),
    h('span', {}, h('b', {}, LEKCE[i].nazev), i === ted && h('small', {}, `${POSTAVY[SITUACE[i].kdo].jmeno}, ${POSTAVY[SITUACE[i].kdo].kdo}`)));
  const radek = h('li');
  // spojnice k dalšímu uzlu, na konci týdne není
  if (!posledniVTydnu) radek.innerHTML = `<svg viewBox="0 0 100 112" preserveAspectRatio="none" aria-hidden="true"><path d="${vpravo ? 'M90 36C90 100 10 80 10 148' : 'M10 36C10 100 90 80 90 148'}" fill="none" stroke="#2f3868" stroke-width="5" stroke-dasharray="1 13" stroke-linecap="round" vector-effect="non-scaling-stroke"/></svg>`;
  radek.append(b);
  return radek;
}

async function dnes() {
  const i = dalsi(), tyden = i < 0 ? 3 : Math.floor(i / TYDEN);
  const cekaji = stav.denik.filter(z => z.po == null);
  const chybiPrvni = i > 0 && i < TYDEN && !(await nahravky()).some(x => x.l === 0);
  const r = stav.rozdelano && stav.rozdelano.l === i ? stav.rozdelano : null;
  const n = tempo();
  return [
    h('header', { className: 'hlava' },
      h('div', {}, h('p', { className: 'mute' }, i < 0 ? 'Celý program je hotový' : `Týden ${tyden + 1}, den ${i % TYDEN + 1} ze ${TYDEN}`), h('h1', {}, i < 0 ? 'Zvládl jsi to celé' : TYDNY[tyden])),
      n > 0 && h('p', { className: 'tempo' }, h('b', {}, dnu(n)), ' v tempu')),
    cekaji.length > 0 && cekajici(cekaji[cekaji.length - 1]),
    chybiPrvni && karta(h('h2', {}, 'Chybí ti první nahrávka'), h('p', {}, 'Na konci 4. týdne ji porovnáš s poslední. Stačí dvě minuty.'),
      h('button', { onclick: () => { location.hash = 'lekce/0/nahlas/3'; } }, 'Doplnit nahrávku')),
    TYDNY.map((t, w) => h('section', {},
      h('h2', { className: 'tyden' }, `${w + 1}. týden: ${t}`),
      h('ol', { className: 'cesta' }, LEKCE.slice(w * TYDEN, (w + 1) * TYDEN).map((_, j) => uzel(w * TYDEN + j, i))))),
    i >= 0 && h('footer', { className: 'dole nadnav' },
      stav.hotovo.some(x => jeDnes(x.ts)) && h('p', { className: 'mute' }, 'Dnes máš splněno. Další klidně nech na zítra.'),
      h('button', { className: 'main', onclick: () => { location.hash = r ? `lekce/${i}/${r.rezim}/${r.k}` : `lekce/${i}/nahlas`; } }, r ? 'Pokračovat v lekci' : 'Začít lekci'),
      h('div', { className: 'dva' }, ['ticho', 'kratce'].map(x => h('button', { onclick: () => { location.hash = `lekce/${i}/${x}`; } }, REZIMY[x])))),
  ];
}

const seznamVet = () => stav.vety.filter(Boolean).map(v => h('p', {}, `„${v}“`));
const zaseknuti = () => h('details', { className: 'card' }, h('summary', {}, 'Zasekl ses?'), seznamVet());

function krokTip(l) {
  return [h('p', { className: 'stitek' }, 'Dnešní myšlenka'), h('h1', {}, l.nazev), h('p', { className: 'velke' }, l.tip)];
}

function krokSituace(s, povol) {
  const reakce = h('div', { className: 'reakce' });
  reakce.setAttribute('role', 'status');
  const tlacitka = s.moznosti.map(([text, proc, dobra]) => {
    const b = h('button', { className: 'moznost', textContent: text, onclick: () => {
      tlacitka.forEach(x => x.classList.remove('dobre', 'jinak'));
      b.classList.add(dobra ? 'dobre' : 'jinak');
      reakce.className = `reakce card ${dobra ? 'dobre' : 'jinak'}`;
      reakce.textContent = '';
      reakce.append(h('b', {}, dobra ? 'Přesně tak' : 'Zkus ještě jinou'), h('p', {}, proc));
      if (dobra) povol();
    } });
    return b;
  });
  return [h('p', { className: 'mute' }, s.kde), h('h1', { className: 'otazka' }, s.otazka), postava(s.kdo, 132), h('div', { className: 'stack' }, tlacitka), reakce];
}

function krokCviceni(k, cislo, l, i) {
  const klic = `${i}-${cislo}`;
  const dalsiKrok = l.kroky[cislo] || {};
  return [
    h('p', { className: 'stitek' }, k.rec ? 'Řekni to nahlas' : k.rozbor || k.porovnani ? 'Poslechni si to' : k.pole ? 'Zapiš si' : 'Vyzkoušej'),
    k.pole ? h('div', { className: 'otazka' }, pole(k.text, stav.poznamky, klic, true)) : h('h1', { className: 'otazka' }, k.text),
    k.vety && h('div', { className: 'stack' }, stav.vety.map((_, j) => pole(`Věta ${j + 1}`, stav.vety, j))),
    k.rec && rekorder(i, l.nazev, k.rec, () =>
      k.skryt && i === 0 ? h('p', {}, 'Zatím ji neposlouchej. Je to tvůj začátek a vrátíš se k ní na konci 4. týdne.')
        : k.skryt || dalsiKrok.rozbor ? h('p', {}, 'Pustíš si ji v dalším kroku.')
          : prehrat('▶ Přehrát', posledni(i))),
    k.rec && zaseknuti(),
    k.rozbor && rozbor(k, klic, i),
    k.porovnani && h('div', { className: 'dva' }, prehrat('▶ První den', async () => (await nahravky()).find(x => x.l === 0)), prehrat('▶ Dnes', posledni(i))),
  ];
}

function rozbor(k, klic, i) {
  const zbytek = h('div', { className: 'stack', hidden: true },
    h('p', {}, 'Teď si ji pusť, jako by mluvil někdo cizí.'),
    prehrat('▶ Přehrát', posledni(i)),
    pole('Co se povedlo?', stav.poznamky, klic + 'a'),
    pole('A ještě jedna věc, která se povedla:', stav.poznamky, klic + 'b'),
    pole(k.rozbor, stav.poznamky, klic + 'c'));
  return h('div', { className: 'stack' }, hodnoceni('Odhadni předem, jak nahrávka zní.', () => { zbytek.hidden = false; }), zbytek);
}

function krokGemini(s) {
  const p = POSTAVY[s.kdo], text = zadani(p.hraj, s.cvik, s.zacni);
  return [
    h('p', { className: 'stitek' }, 'Teď naostro'),
    h('div', { className: 'osoba' }, postava(s.kdo, 76), h('div', {}, h('h1', { className: 'otazka' }, `${p.jmeno}, ${p.kdo}`), h('p', { className: 'mute' }, `Trénink: ${s.cvik}.`))),
    h('p', { className: 'bublina' }, s.zacni),
    gemini(() => text, 'Mluvit v Gemini'),
    h('details', { className: 'card' }, h('summary', {}, 'Co se do Gemini zkopíruje'), h('p', { className: 'zadani' }, text)),
    h('p', { className: 'mute' }, 'Nepovinné. Gemini je služba Googlu, tak neříkej skutečná jména ani citlivé věci.'),
  ];
}

let odhad = null; // odhad dnešního úkolu, platí do dokončení lekce

function lekce(i, rezim, k) {
  const l = LEKCE[i], s = SITUACE[i];
  if (!l || !REZIMY[rezim]) return dnes();
  const dal = h('button', { className: 'main' });
  const kroky = [
    () => krokTip(l),
    () => { dal.disabled = true; return krokSituace(s, () => { dal.disabled = false; }); },
    ...(rezim === 'nahlas' ? [...l.kroky.map((x, j) => () => krokCviceni(x, j + 1, l, i)), () => krokGemini(s)]
      : [() => [h('p', { className: 'stitek' }, REZIMY[rezim]), h('h1', { className: 'otazka' }, l[rezim]), i === 0 && h('div', { className: 'stack' }, stav.vety.map((_, j) => pole(`Věta ${j + 1}`, stav.vety, j))), i > 0 && zaseknuti()]]),
    () => [h('p', { className: 'stitek' }, 'Dnes v reálu'), h('h1', { className: 'otazka' }, l.ukol), hodnoceni('Jak čekáš, že to dopadne?', n => { odhad = n; })],
  ];
  k = Math.min(Math.max(k || 0, 0), kroky.length - 1);
  if (k === 0) odhad = null;
  if (i === dalsi()) { stav.rozdelano = { l: i, rezim, k }; uloz(); }
  const naKrok = x => jdi(`lekce/${i}/${rezim}/${x}`);
  const posledniKrok = k === kroky.length - 1;
  if (rezim === 'nahlas' && k === kroky.length - 2) dal.className = ''; // hlavní tlačítko tu otevírá Gemini
  dal.textContent = posledniKrok ? 'Dokončit lekci' : 'Pokračovat';
  dal.onclick = () => {
    if (!posledniKrok) return naKrok(k + 1);
    stav.hotovo.push({ l: i, ts: Date.now(), rezim });
    stav.denik.push({ id: Date.now(), co: l.ukol, body: [], pred: odhad, po: null, ukol: true });
    if (stav.rozdelano && stav.rozdelano.l === i) stav.rozdelano = null;
    uloz();
    jdi(`hotovo/${i}`);
  };
  const obsah = kroky[k]();
  const pruh = h('div', { className: 'pruh' }, kroky.map((_, j) => h('i', { className: j <= k ? 'on' : '' })));
  pruh.setAttribute('role', 'img');
  pruh.setAttribute('aria-label', `Krok ${k + 1} z ${kroky.length}`);
  const zavrit = h('button', { className: 'ikona', textContent: '✕', onclick: () => jdi('dnes') });
  zavrit.setAttribute('aria-label', 'Zavřít lekci');
  const zpet = h('button', { className: 'ikona', textContent: '‹', disabled: k === 0, onclick: () => naKrok(k - 1) });
  zpet.setAttribute('aria-label', 'Předchozí krok');
  return [
    h('header', { className: 'postup' }, zpet, pruh, zavrit),
    h('div', { className: 'krok' }, obsah.flat().filter(Boolean)),
    h('footer', { className: 'dole' }, dal),
  ];
}

function hotovo(i) {
  const l = LEKCE[i];
  if (!l || !jeHotova(i)) return dnes();
  const n = new Set(stav.hotovo.map(x => x.l)).size;
  return [
    h('div', { className: 'krok hotovo' },
      postava(SITUACE[i].kdo, 150),
      h('h1', {}, n === LEKCE.length ? 'Celý program je za tebou!' : i % TYDEN === TYDEN - 1 ? 'Celý týden je hotový!' : 'Lekce hotová!'),
      h('p', { className: 'velke' }, `Hotovo ${n} z ${LEKCE.length}. ${dnu(tempo())} v tempu.`),
      karta(h('p', { className: 'stitek' }, 'Dnes v reálu'), h('p', {}, l.ukol), h('p', { className: 'mute' }, 'Pak se vrať a řekni, jak to dopadlo.'))),
    h('footer', { className: 'dole' }, h('button', { className: 'main', onclick: () => jdi('dnes') }, 'Zpět na cestu')),
  ];
}

function rozhovor() {
  const k = stav.koncept;
  const chyba = h('p', { className: 'chyba' });
  chyba.setAttribute('role', 'alert');
  const chybiChci = () => {
    chyba.textContent = (k.chci || '').trim() ? '' : 'Napiš nahoře aspoň, co chceš.';
    return !!chyba.textContent;
  };
  const muj = () => zadani(`Hraj člověka, se kterým mě čeká skutečný rozhovor${k.kdo ? `: ${k.kdo}` : ''}. Buď realistický, ale ne zlý.`,
    [`chci ${k.chci || '(doplním na začátku)'}`, k.proc && `protože ${k.proc}`, k.zadam && `žádám o ${k.zadam}`].filter(Boolean).join(', '), '');
  return [
    h('h1', {}, 'Čeká mě rozhovor'),
    karta(
      pole('S kým? Stačí role, třeba šéf', k, 'kdo'),
      pole('Co chci?', k, 'chci'),
      pole('Proč?', k, 'proc'),
      pole('O co přesně žádám?', k, 'zadam'),
      pole('Moje první věta', k, 'veta', true)),
    karta(h('h2', {}, 'Zkus to jednou nahlas'), rekorder('rozhovor', 'Příprava na rozhovor', 60, () => prehrat('▶ Přehrát', posledni('rozhovor')))),
    karta(h('h2', {}, 'Zahraj si to předem'), h('p', { className: 'mute' }, 'Zadání z políček nahoře se zkopíruje do Gemini. Nepiš skutečná jména ani citlivé věci.'), gemini(muj, 'Zahrát si to v Gemini')),
    zaseknuti(),
    karta(hodnoceni('Jak čekáš, že to dopadne?', n => { k.pred = n; uloz(); })),
    h('button', { className: 'main', onclick: () => {
      if (chybiChci()) return;
      const body = [['S kým: ', k.kdo], ['Protože: ', k.proc], ['Žádám o: ', k.zadam], ['Začnu: ', k.veta]].filter(x => x[1]).map(x => x.join(''));
      stav.denik.push({ id: Date.now(), co: k.chci, body, pred: k.pred || null, po: null, ukol: false });
      stav.koncept = {};
      uloz();
      jdi('dnes');
    } }, 'Jsem připravený'),
    chyba,
  ];
}

async function pokrok() {
  await ukladani;
  const vse = await nahravky(), zLekci = vse.filter(n => n.l !== 'rozhovor');
  const tyden = Date.now() - 7 * 864e5;
  const nahlas = stav.hotovo.filter(x => x.ts > tyden && x.rezim !== 'ticho').length;
  const zapsane = stav.denik.filter(z => z.po != null);
  const odhady = zapsane.filter(z => z.pred != null);
  const prumer = klic => (odhady.reduce((a, z) => a + z[klic], 0) / odhady.length).toLocaleString('cs-CZ', { maximumFractionDigits: 1 });
  const lepsi = odhady.filter(z => z.po > z.pred).length;
  const cislo = (n, t) => h('div', {}, h('b', {}, n), h('span', { className: 'mute' }, t));
  const smaz = async (otazka, ids) => {
    if (!confirm(otazka)) return;
    stopZvuk();
    await db('readwrite', s => { ids.forEach(id => s.delete(id)); return {}; });
    kresli();
  };
  return [
    h('h1', {}, 'Pokrok'),
    h('section', { className: 'card cisla' },
      cislo(`${new Set(stav.hotovo.map(x => x.l)).size}/${LEKCE.length}`, 'lekcí'),
      cislo(`${nahlas}/3`, 'nahlas za 7 dní'),
      cislo(zapsane.length, 'mezi lidmi')),
    odhady.length > 0 && karta(h('h2', {}, 'Odhad a skutečnost'),
      h('p', {}, `V průměru čekáš ${prumer('pred')} a dopadne to na ${prumer('po')}.`),
      h('p', { className: 'mute' }, `Lépe, než čekáš, to dopadlo ${lepsi}× z ${odhady.length}.`)),
    zLekci.length > 1 && karta(h('h2', {}, 'Začátek a teď'),
      h('p', { className: 'mute' }, 'První nahrávku si nech radši na konec 4. týdne.'),
      h('div', { className: 'dva' }, prehrat('▶ První', async () => zLekci[0]), prehrat('▶ Poslední', async () => zLekci[zLekci.length - 1]))),
    h('section', { className: 'card' }, h('h2', {}, 'Nahrávky'),
      vse.length ? vse.map(n => h('div', { className: 'nahr' },
        h('p', {}, n.nazev, h('span', { className: 'mute' }, `  ${datum(n.ts)}, ${cas(n.delka)}`)),
        h('div', { className: 'dva' }, prehrat('▶ Přehrát', async () => n), h('button', { onclick: () => smaz('Smazat tuto nahrávku?', [n.id]) }, 'Smazat'))))
        : h('p', { className: 'mute' }, 'Zatím žádné. První vznikne v lekci 1.'),
      vse.length > 0 && h('button', { className: 'text', onclick: () => smaz('Smazat všechny nahrávky? Nejde to vrátit.', vse.map(n => n.id)) }, 'Smazat všechny nahrávky')),
    zapsane.length > 0 && h('section', { className: 'card' }, h('h2', {}, 'Deník'),
      zapsane.slice().reverse().map(z => h('div', { className: 'nahr' }, h('p', {}, z.co),
        h('p', { className: 'mute' }, `${datum(z.id)}, ${z.pred != null ? `odhad ${z.pred}, ` : ''}skutečnost ${z.po}`)))),
  ];
}

function pomoc() {
  const odkaz = (text, href) => h('a', { href, target: '_self' }, text);
  return [
    h('h1', {}, 'Pomoc'),
    karta(h('h2', {}, 'Moje záchranné věty'), stav.vety.map((_, j) => pole(`Věta ${j + 1}`, stav.vety, j))),
    window.Android && karta(h('h2', {}, 'Denní připomínka'),
      h('label', {}, 'Čas (vymazáním ji vypneš)', h('input', { type: 'time', value: stav.pripominka, onchange: e => {
        stav.pripominka = e.target.value;
        uloz();
        Android.pripominka(stav.pripominka);
      } })),
      h('p', { className: 'mute' }, 'Přijde přibližně v tenhle čas.')),
    karta(h('h2', {}, 'Kdy zajít za odborníkem'),
      h('p', {}, 'Opakuješ hlásky nebo slabiky, natahuješ je, nebo tě při řeči chytá křeč? Pomůže ', odkaz('klinický logoped', 'https://www.klinickalogopedie.cz/index.php?pg=verejnost--adresar-logopedickych-pracovist'), '.'),
      h('p', {}, 'Omezuje ti strach z mluvení práci nebo vztahy? Promluv si s praktickým lékařem nebo psychologem.'),
      h('p', {}, 'Zhoršila se ti řeč nově až v dospělosti? Zajdi k lékaři. Když přijde porucha řeči náhle, volej 155.')),
    karta(h('h2', {}, 'Soukromí'), h('p', {}, 'Nahlas nemá přístup k internetu. Nahrávky i zápisky jsou jen v tomto telefonu a odinstalováním aplikace se smažou. Do Gemini se dostane jen to, co tam sám vložíš nebo řekneš.')),
    h('p', { className: 'mute' }, 'Cvičení jsou vlastní, vycházejí ze studií o mluvení. Jako celek nejsou ověřená a nenahrazují odbornou péči.'),
  ];
}

// ---------- navigace ----------
let kresleni = 0;
async function kresli() {
  stopNahravani();
  stopZvuk();
  const ja = ++kresleni;
  const [kam, a, b, c] = location.hash.slice(1).split('/');
  const obrazovka = kam === 'lekce' ? lekce(+a, b, +c) : kam === 'hotovo' ? hotovo(+a) : ({ rozhovor, pokrok, pomoc }[kam] || dnes)();
  const obsah = await obrazovka;
  if (ja !== kresleni) return; // mezitím se přešlo jinam
  const app = document.getElementById('app');
  app.textContent = '';
  app.append(...obsah.flat(2).filter(Boolean));
  const aktivni = { rozhovor: 1, pokrok: 1, pomoc: 1 }[kam] ? kam : 'dnes';
  document.querySelectorAll('nav a').forEach(x => x.hash === '#' + aktivni ? x.setAttribute('aria-current', 'page') : x.removeAttribute('aria-current'));
  document.body.classList.toggle('vlekci', kam === 'lekce' || kam === 'hotovo');
  const ted = app.querySelector('.ted');
  const ceka = stav.denik.some(z => z.po == null); // otázka na úkol má zůstat vidět
  if (ted && !ceka && ted.getBoundingClientRect().bottom > innerHeight - 240) ted.scrollIntoView({ block: 'center' });
  else scrollTo(0, 0);
}
addEventListener('hashchange', kresli);
document.addEventListener('visibilitychange', () => { if (document.hidden) { stopNahravani(); stopZvuk(); } });
kresli();
