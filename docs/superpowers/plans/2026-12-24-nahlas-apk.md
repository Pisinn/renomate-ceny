# Nahlas APK: postup stavby

**Cíl:** APK pro Android s lekcemi prvního týdne, nahráváním, deníkem, přípravou na rozhovor a připomínkou.

**Architektura:** Obrazovky jsou HTML/JS uložené v aplikaci, tenká vrstva v Javě je zobrazí, povolí mikrofon a posílá připomínky. Žádné knihovny.

**Návrh:** [../specs/2026-12-24-trenink-mluveni-design.md](../specs/2026-12-24-trenink-mluveni-design.md)

## Pevná pravidla

- Aplikace nemá povolení k internetu, takže nahrávky nemohou odejít z telefonu. Zálohování do cloudu je vypnuté.
- Android 8 a novější. Balíček `cz.nahlas.app`.
- Podpisový klíč nepatří do repozitáře. Bez stejného klíče nejde aplikaci aktualizovat.

## Co hlídat testem

1. Odmítnutý mikrofon: lekce jde dokončit.
2. Odchod z obrazovky během nahrávání: nahrávka se uloží a mikrofon se vypne.
3. Třetí nahrávka v lekci: zůstane první a poslední.
4. Text se značkami `<b>` v deníku: zobrazí se jako text.
5. Znovuotevření aplikace: postup, deník i nahrávky zůstanou.

## Kroky

- [x] **1. Obrazovky** v `nahlas/assets/`: `lekce.js` (texty), `app.js`, `index.html`; test `nahlas/test.js` v prohlížeči s falešným mikrofonem.
- [x] **2. Android** v `nahlas/java/cz/nahlas/app/`: `MainActivity`, `Pripominka`; sestavení `nahlas/sestav.sh` přímo nástroji z Android SDK, bez Gradle.
- [ ] **3. Ověření** v emulátoru: spuštění, nahrání, zavření a znovuotevření.
