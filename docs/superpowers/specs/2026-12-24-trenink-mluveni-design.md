# Návrh: trénink mluvení, první verze

Pracovní název: **Nahlas**. Podklady: [rešerše](../../../reports/Trénink%20mluvení%20pro%20aplikaci.md), [dlouhý program](2026-12-24-program-charisma-24-tydnu.md). Stav: čeká na schválení.

## Proč

Pro dospělého, který ví, co chce říct, ale při mluvení se zasekává a působí nejistě. Aplikace ho každý den přiměje mluvit nahlas a postupně ho dovede od telefonu ke skutečným lidem.

**Úspěch po 4 týdnech:** aspoň 16 z 24 cvičení hotových, aspoň 8 úkolů splněných mezi lidmi a poslední nahrávka zní uživateli jasněji než první.

**Co by bylo selhání:** uživatel jen čte rady, honí se za nulou „ééé“, nebo má z aplikace pocit, že je k ničemu.

## Co první verze umí

1. **Dnes:** jedna lekce na 10 minut, 6 dní v týdnu. Vynechaný den nic nemaže, pokračuje se další lekcí.
2. **Lekce:** tip (1 min) → první pokus nahlas (2–3 min) → poslech a jedna věc ke zlepšení (2 min) → druhý pokus (2–3 min) → úkol mezi lidmi (1 min).
3. **Poslech:** nejdřív odhad, jak to dopadlo, pak přehrání. Uživatel zapíše dvě věci, které se povedly, a jednu ke změně.
4. **Deník úkolů:** před rozhovorem odhad, po něm skutečnost.
5. **Pokrok:** splněné lekce a úkoly, první a poslední nahrávka vedle sebe. Žádné skóre charismatu ani počitadlo chyb.
6. **Kdy vyhledat odborníka:** stránka s odkazem na logopeda, lékaře a psychologa.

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
│                              │
│ Mezi lidmi: polož jednu      │
│ navazující otázku            │
└──────────────────────────────┘
  Dnes      Pokrok      Pomoc
```

## Plán lekcí

| Týden | Lekce (6 × 10 min) | Mezi lidmi |
|---|---|---|
| 1 Rozmluvit se | výchozí nahrávka · popis dne · pauza místo vaty · popis místa · názor na lehké téma · otázky navazující na odpověď | jedna navazující otázka denně |
| 2 Mluvit jasně | myšlenka–příklad–návrat · vysvětli dítěti · zkrať na polovinu · názor třemi větami · krátký příběh · opakování | říct příběh jednomu člověku |
| 3 Znít jistě | hlasitost · důraz · konec věty · prosba bez omlouvání · klidné „ne“ · opakování | krátký hovor nebo prosba |
| 4 Zaujmout | kontrast · výčet · otázka · přirovnání · příběh · téma z prvního dne znovu | názor před 2–3 lidmi |

## Přístupy

- **A) Webová aplikace přidaná na plochu telefonu, bez AI. Vybráno.** Funguje na Androidu i iPhonu bez obchodu, bez účtu a bez provozních nákladů. Nevýhoda: radu si dává uživatel sám.
- **B) Totéž a AI hodnotí nahrávku.** Konkrétnější rady, ale stojí peníze, řeč odchází z telefonu a spolehlivost v češtině není ověřená. Možný další krok.
- **C) AI hraje druhou stranu.** Nejblíž rozhovoru, nejsložitější. Až po B.

## Pravidla a omezení

- Nahrávky neopouštějí telefon. Jde je smazat jednotlivě i všechny.
- Ukládá se první a poslední pokus každé lekce, ostatní se zahodí.
- Telefon může data webové aplikace smazat, hlavně iPhone. Aplikace proto požádá o trvalé uložení a nabídne zálohu do souboru a obnovu z něj.
- Bez povoleného mikrofonu jde lekce projít i splnit, jen bez poslechu.
- Funguje bez internetu.
- Lekce jsou psané vlastními slovy a mají odkaz na zdroj. Nic se nepřekládá ani nekopíruje z cizích učebnic.
- Texty jsou v samostatném souboru, takže dlouhý program půjde přidat bez přepisování aplikace.

## Co v první verzi není

AI, účty, synchronizace, video, platby, sdílení a připomínky. Připomínky by potřebovaly server; stačí budík nebo DueWatch.

## Volby autora návrhu, které lze změnit

- Pracovní název Nahlas a oslovení tykáním.
- Obyčejné HTML, CSS a JavaScript bez knihoven.
- Vlastní repozitář. Do `renomate-ceny` aplikace nepatří, ten slouží jako ceník.

## Ověření

- Automatický test postupu lekcemi, zálohy a obnovy.
- Nahrání, přehrání a znovuotevření na skutečném Androidu a iPhonu.
- Po 4 týdnech vlastní používání proti cílům výše. Teprve pak rozhodnout o B a dlouhém programu.
