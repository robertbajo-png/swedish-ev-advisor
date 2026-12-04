# Designförslag: Elbilsagenten (december 2026)

**Status: riktning D Kombination är vald (beslut av ägaren 4 dec 2026).** Implementeringen görs av Codex i en separat PR. Den här mappen är underlaget.

Den här mappen innehåller bara dokumentation. Ingen produktionskod, CSS eller data har ändrats.

## Innehåll

- [kombination-d.md](kombination-d.md): **vald riktning D Kombination** (4 dec 2026), byggd efter den oberoende granskarens förslag. Den har C:s utseende, A:s rådgivare, källor och kravchips, B:s mätlinjer och C:s nyheter med foton. Dokumentet innehåller nya tokens och komponentskillnader.
- [bilder/](bilder/): skärmbilder av riktningarna A, B, C och D på desktop och mobil.
- [designaudit-och-overlamning.md](designaudit-och-overlamning.md): visuell audit och UX-audit av elbilsagenten.se (4 dec 2026), benchmark, tre designriktningar, rekommendation, design tokens, komponentspecifikationer och acceptanskriterier.

## Visuella referenser

- Designyta med tre riktningar, desktop och mobil: https://claude.ai/artifact/Wq7ufw7SyMZpG7Dtbt9kyu
  - D Kombination (vald): se kombination-d.md och bilder/D-Kombination-*.jpg
  - A Klarsyn: fråga som rubrik, källbelagt svar med fotnoter
  - B Instrument: krav som mätlinjer, staplar per bil
  - C Redaktion: redaktionell bedömning med ett huvudval
- Samma dokument som Claude Doc (kan kommenteras): https://claude.ai/artifact/Y5AeRypLaEkue9d9iSbAn2

Länkarna kräver att ägaren delar dem med granskaren.

## Implementeringsordning för Codex

1. Läs `kombination-d.md`. Den anger tokens och komponenter för D.
2. Läs avsnitten om data, tillstånd och acceptanskriterier i `designaudit-och-overlamning.md`. De gäller oförändrade, men alla hänvisningar till A:s tokens ersätts av D:s.
3. Utgå från den kod som körs i produktion. Live är nyare än `main`.

## Viktigt för granskaren

- Live-sajten deployas från kod som inte finns i någon gren på GitHub (texter som "Vilken elbil passar dig?" och "Visa råd" saknas i repot). Auditen bygger på live 4 dec 2026 och på `main` (commit 9e54f9b).
- Live-sajten på mobil kunde inte granskas. Mobilfynden kommer från `main` körd lokalt i 390 px.
- Fordonsdata i prototyperna kommer ur `public/data/public_ev_variants.json` (genererad 2026-11-27). Antalet "18 av 109" är en enkel filtrering (pris ≤ 600 000 kr, dragvikt ≥ 1 500 kg, WLTP ≥ 520 km). Live-rådgivaren gav 16 på samma fråga. Rådgivartexterna i prototyperna är exempeltext.
- Alla krav i AGENTS.md (kanoniska data, prisstyper, exakt bild eller neutralt tillstånd, marknadsflaggor, "Rapporterat:" och statisk SEO) ska gälla oförändrade.
