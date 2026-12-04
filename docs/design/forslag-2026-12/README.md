# Designförslag: Elbilsagenten (december 2026)

**Status: förslag för oberoende granskning. Ska inte implementeras förrän förslaget är godkänt.**

Den här mappen innehåller bara dokumentation. Ingen produktionskod, CSS eller data har ändrats.

## Innehåll

- [designaudit-och-overlamning.md](designaudit-och-overlamning.md): visuell audit och UX-audit av elbilsagenten.se (4 dec 2026), benchmark, tre designriktningar, rekommendation, design tokens, komponentspecifikationer och acceptanskriterier.

## Visuella referenser

- Designyta med tre riktningar, desktop och mobil: https://claude.ai/artifact/Wq7ufw7SyMZpG7Dtbt9kyu
  - A Klarsyn (rekommenderad): fråga som rubrik, källbelagt svar med fotnoter
  - B Instrument: krav som mätlinjer, staplar per bil
  - C Redaktion: redaktionell bedömning med ett huvudval
- Samma dokument som Claude Doc (kan kommenteras): https://claude.ai/artifact/Y5AeRypLaEkue9d9iSbAn2

Länkarna kräver att ägaren delar dem med granskaren.

## Viktigt för granskaren

- Live-sajten deployas från kod som inte finns i någon gren på GitHub (texter som "Vilken elbil passar dig?" och "Visa råd" saknas i repot). Auditen bygger på live 4 dec 2026 och på `main` (commit 9e54f9b).
- Live-sajten på mobil kunde inte granskas. Mobilfynden kommer från `main` körd lokalt i 390 px.
- Fordonsdata i prototyperna kommer ur `public/data/public_ev_variants.json` (genererad 2026-11-27). Antalet "18 av 109" är en enkel filtrering (pris ≤ 600 000 kr, dragvikt ≥ 1 500 kg, WLTP ≥ 520 km). Live-rådgivaren gav 16 på samma fråga. Rådgivartexterna i prototyperna är exempeltext.
- Alla krav i AGENTS.md (kanoniska data, prisstyper, exakt bild eller neutralt tillstånd, marknadsflaggor, "Rapporterat:" och statisk SEO) ska gälla oförändrade.
