# Návrh: trénink mluvení, první verze

Pracovní název: **Nahlas**. Podklady: [rešerše](../../../reports/Trénink%20mluvení%20pro%20aplikaci.md), [dlouhý program](2026-12-24-program-charisma-24-tydnu.md). Stav: schváleno 24. 12. 2026 včetně pěti úprav. Texty: [lekce 1. týdne](../../tyden-1-lekce.md).

## Proč

Pro dospělého, který ví, co chce říct, ale při mluvení se zasekává a působí nejistě. Aplikace ho každý den přiměje mluvit nahlas a postupně ho dovede od telefonu ke skutečným lidem.

**Úspěch po 4 týdnech:** aspoň 16 z 24 cvičení hotových, aspoň 8 úkolů splněných mezi lidmi a poslední nahrávka zní uživateli jasněji než první.

**Co by bylo selhání:** uživatel jen čte rady, honí se za nulou „ééé“, nebo má z aplikace pocit, že je k ničemu.

## Co první verze umí

1. **Dnes:** jedna lekce na 10 minut, 6 dní v týdnu. Vynechaný den nic nemaže, pokračuje se další lekcí.
2. **Lekce:** tip (1 min) → první pokus nahlas (2–3 min) → jedna věc, kterou zkusit jinak → další pokus (zhruba 3–5 min) → úkol mezi lidmi (1 min).
3. **Rozbor nahrávky, jen dvakrát až třikrát týdně:** nejdřív odhad, jak to dopadlo, pak přehrání. Uživatel zapíše dvě věci, které se povedly, a jednu ke změně.
4. **Deník úkolů:** před rozhovorem odhad, po něm skutečnost.
5. **Pokrok:** splněné lekce a úkoly, první a poslední nahrávka vedle sebe. Žádné skóre charismatu ani počitadlo chyb.
6. **Čeká mě rozhovor:** co chci, proč, o co žádám, první věta a jeden pokus nahlas. Do dvou minut, kdykoli z hlavní obrazovky.
7. **Záchranné věty:** tři vlastní věty pro chvíli, kdy se uživatel zasekne. Vybere si je první den, aplikace je průběžně připomíná v lekcích.
8. **Jsem mezi lidmi:** tichá verze každé lekce. Počítá se jako splněná, aplikace ale ukazuje, zda jsou aspoň tři lekce týdně nahlas (naše číslo, ne výsledek studie).
9. **Špatný den:** dvouminutová verze každé lekce. Také se počítá.
10. **Kdy vyhledat odborníka:** stránka s odkazem na logopeda, lékaře a psychologa.

```
┌──────────────────────────────┐
│ Týden 1 · den 3              │
│ Pauza místo „ééé“            │
│                              │
│ Tip: hledáš slovo? Zavři     │
│ pusu a nadechni se.          │
│                              │
│ Úkol: popiš cestu do práce   │
│        ● Nahrát 1:00         │
│  Mezi lidmi    Špatný den    │
│                              │
│ Dnešní úkol: polož jednu     │
│ navazující otázku            │
└──────────────────────────────┘
  Dnes   Čeká mě rozhovor   Pokrok   Pomoc
```

## Verze 1.2: nový vzhled (schváleno 24. 12. 2026)

První podoba působila jako formulář. Inspirace strukturou RiseGuide, vlastní vzhled, postavy i texty. Nahrazuje náčrt výše.

- **Cesta** místo seznamu: hotové lekce, dnešní a zamčené další. Ukazuje tempo; jeden den volna ho nezruší.
- **Jeden krok na obrazovku.** Rozdělaná lekce pokračuje tam, kde skončila.
- **Situace s postavou** v každé lekci: tři odpovědi a okamžitá reakce.
- **Rozhovor s Claudem (1.3):** soukromá stránka na claude.ai (`nahlas/rozhovor`), kterou aplikace otevře v okně nad sebou. Claude vymyslí situaci, hraje postavu, odpovídá hlasem a nakonec zhodnotí. Běží přes předplatné uživatele, bez klíče a kopírování.
  - Proč ne přímo v aplikaci: Anthropic nedovoluje cizím aplikacím přihlášení ani limity předplatného. Šlo by to jen přes API klíč placený zvlášť.
  - Proč ne Gemini: zdarma jen s kopírováním zadání, bezplatné API je pro uživatele v EU omezené podmínkami.
  - Poslech nikdy nekončí sám kvůli tichu, odesílá se klepnutím.
- Aplikace dál nemá povolení k internetu. Průběh rozhovoru nezná; na co se zaměřit příště, si pamatuje stránka.

## Plán lekcí

| Týden | Lekce (6 × 10 min) | Mezi lidmi |
|---|---|---|
| 1 Rozmluvit se | výchozí nahrávka a záchranné věty · popis dne · pauza místo vaty · popis místa · názor na lehké téma · otázky navazující na odpověď | jedna navazující otázka denně |
| 2 Mluvit jasně | myšlenka–příklad–návrat · vysvětli dítěti · zkrať na polovinu · názor třemi větami · krátký příběh · opakování | říct příběh jednomu člověku |
| 3 Znít jistě | hlasitost · důraz · konec věty · prosba bez omlouvání · klidné „ne“ · opakování | krátký hovor nebo prosba |
| 4 Zaujmout | kontrast · výčet · otázka · přirovnání · příběh · téma z prvního dne znovu | názor před 2–3 lidmi |

## Přístupy

- **A) Aplikace pro Android (APK), bez AI. Vybráno.** Bez obchodu, účtu a provozních nákladů, nahrávky zůstávají v telefonu a připomínky fungují bez serveru. Nevýhody: neběží na iPhonu a radu si dává uživatel sám.
- **A2) Webová aplikace na ploše telefonu.** Původní volba. Zamítnuto: telefon může nahrávky smazat a připomínky potřebují server.
- **B) Totéž a AI hodnotí nahrávku.** Konkrétnější rady, ale stojí peníze, řeč odchází z telefonu a spolehlivost v češtině není ověřená. Možný další krok.
- **C) AI hraje druhou stranu.** Nejblíž rozhovoru, nejsložitější. Až po B.

## Pravidla a omezení

- Nahrávky neopouštějí telefon. Jde je smazat jednotlivě i všechny.
- Ukládá se první a poslední pokus každé lekce, ostatní se zahodí.
- Aplikace nemá povolení k internetu. Odinstalací se data smažou; záloha do souboru v první verzi není.
- Bez povoleného mikrofonu jde lekce projít i splnit, jen bez poslechu.
- Funguje bez internetu.
- Lekce jsou psané vlastními slovy a mají odkaz na zdroj. Nic se nepřekládá ani nekopíruje z cizích učebnic.
- Texty jsou v samostatném souboru, takže dlouhý program půjde přidat bez přepisování aplikace.

## Co v první verzi není

AI, účty, synchronizace, video, body a odznaky, platby, sdílení a záloha.

## Volby autora návrhu, které lze změnit

- Pracovní název Nahlas a oslovení tykáním.
- Obrazovky v HTML a JavaScriptu uvnitř aplikace, bez knihoven.
- Jedna denní připomínka v čase podle uživatele.
- Aplikace je zatím ve složce `nahlas/`. Později patří do vlastního repozitáře, `renomate-ceny` slouží jako ceník.

## Ověření

- Ještě před stavbou: pár dní zkoušet lekce 1. týdne jen s diktafonem a podle toho upravit texty.
- Automatický test postupu lekcemi, nahrávání a deníku.
- Nahrání, přehrání a znovuotevření na skutečném Androidu.
- Po 4 týdnech vlastní používání proti cílům výše. Teprve pak rozhodnout o B a dlouhém programu.
