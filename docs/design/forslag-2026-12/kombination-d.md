# Riktning D Kombination (december 2026)

**Status:** vald riktning. Ägaren beslutade 4 dec 2026. Inget är implementerat än.

Riktning D bygger på den oberoende granskarens rekommendation och ersätter A. Avsnitten om audit, datakrav, SEO, tillgänglighet och tillstånd i `designaudit-och-overlamning.md` gäller fortfarande. Det här dokumentet ersätter bara token-uppsättningen och de komponentdelar som anges nedan.

| Designelement | Utgår från | Hur det syns i D |
|---|---|---|
| Visuell identitet och färger | C | Kallt papper, nattblått och lingonrött. Små hörnradier (4 px). |
| Typografi och bildspråk | C | Newsreader i rubriker och frågan, Manrope i brödtext. Stora pressbilder. |
| Rådgivarens funktion | A | Frågan står som sidans största text. Svaret är källbelagt med fotnoter. |
| Källhänvisningar | A | Källspalt på desktop och ihopfällbar lista på mobil. |
| Interaktiva kravchips | A | Tolkade krav som chips. Ett klick öppnar en redigering av just det kravet. |
| Diagram och biljämförelse | B | Staplar mot kravlinjer, med marginalen i siffror. |
| Nyhetssektion | C, med foton | Tre kolumner med foto, bildtext och fotokredit. |

**Visuella referenser:**
- `bilder/D-Kombination-desktop.jpg` (1440 px)
- `bilder/D-Kombination-mobil.jpg` (390 px, dubbel upplösning)
- Designytan, sidan "D · Kombination"

## Design tokens (ersätter riktning A:s tokens)

Kontrasterna är beräknade med WCAG-formeln.

| Token | Värde | Användning | Kontrast |
|---|---|---|---|
| `--color-ground` | #F6F7F9 | Sidbakgrund | – |
| `--color-surface` | #FFFFFF | Sidhuvud, frågesektion, källspalt, kravsektion | – |
| `--color-ink` | #13233A | Rubriker, text, primärknapp, staplar, sidfot | 15,8:1 på vit, 14,7:1 på ground |
| `--color-ink-soft` | #2B3A4E | Ingress i serif | 11,6:1 på vit |
| `--color-muted` | #4E5B6B | Metatext, bildtext, "Rapporterat:"-prefix | 6,9:1 på vit, 6,5:1 på ground |
| `--color-accent` | #9E1F37 (lingon) | Länkar, fotnoter, kravlinje, aktiv meny, snäv marginal | 7,8:1 på vit, 7,2:1 på ground |
| `--color-accent-strong` | #6F1426 | Länk i hover | – |
| `--color-accent-tint` | #F4E4E7 | Fotnotsbricka | accent på tint 6,3:1 |
| `--color-positive` | #1F6B45 | Marginal som klarar kravet med god råge | 6,5:1 på vit |
| `--color-line` | #CDD3DB | Avdelare, kortkanter (dekor) | – |
| `--color-control-border` | #7D8896 | Ram på chips och fält | 3,6:1 på vit, 3,4:1 på ground |
| `--color-track` | #E6EAEF | Stapelns bakgrund | ink på track 13,1:1 |
| `--color-image-ground` | #E3E7EC | Bildyta och neutralt bildläge | – |

### Typografi

Både Newsreader och Manrope finns redan självhostade i repot.

| Token | Typsnitt, storlek och radhöjd | Användning |
|---|---|---|
| `--type-question` | Newsreader 400, clamp(34px, 4.2vw, 56px) / 1.1, spärrning −0.015em | Frågefältet. 30 px på mobil. |
| `--type-answer` | Newsreader 400, clamp(34px, 3.4vw, 48px) / 1.08 | Svarsrubrik. 31 px på mobil. |
| `--type-h2` | Newsreader 400, 36px / 1.1 | Sektionsrubriker. 27 px på mobil. |
| `--type-h3` | Newsreader 500, 22–36px | Bilnamn och mätrubriker |
| `--type-lead` | Newsreader 400, 21px / 1.55, max 60ch | Svarets sammanfattning med fotnoter |
| `--type-body` | Manrope 400, 16px / 1.6 | Brödtext |
| `--type-small` | Manrope 500–600, 14px | Chips, etiketter, metatext |
| `--type-micro` | Manrope 400, 13px | Pristyp, kontrolldatum. Inget under 12 px, och 12 px bara i bildtext. |

- Siffror i pris och specifikationer har `font-variant-numeric: tabular-nums lining-nums`.
- Inga versala etiketter.
- Fotnoter är 0.58em i Manrope 700 i accentfärg.

### Form

- Hörnradie 4 px på kort, knappar, chips och fält. Inga helt rundade pills.
- Avstånden följer A:s skala: 4, 8, 12, 16, 24, 32, 48 och 72 px.
- Innehållsbredden är 1 240 px med 40 px sidmarginal, och 20 px under 760 px.
- Bara frågekortet i C hade skugga. D har inga skuggor.
- Fokusringen är 3 px solid ink med 3 px offset. Träffytor är minst 44 px.

## Komponenter som skiljer sig från A

1. **Sidhuvud.** Ordmärket står i Newsreader 30 px. Menyn har ordningen Rådgivaren, Alla elbilar, Jämför och Nyheter. Den aktiva punkten är understruken i lingon. På mobil finns en nedre meny med fyra länkar och en 3 px lingonlinje över den aktiva punkten.
2. **Frågefält.**
   - `<h1>` i Manrope 17 px muted.
   - Textarea i `--type-question` utan ram, med 2 px ink-linje under.
   - Kravchips: 44 px höga, radie 4, ram `--color-control-border`. Värdet står i muted.
   - En öppen chip får `aria-expanded="true"` och en ink-ram. Under raden visas redigeringen av just det kravet, med reglage, värde och texten om vad kravet tolkades från.
   - "Visa råd" är en primärknapp i ink.
3. **Svar.**
   - Huvudvalet får stor bild (16:8) med bildtext. Därefter följer namnet med fotnot, priset högerställt med pristyp och giltighet, och fyra mått.
   - Raden "Det ni ger upp:" visar rådgivarens kompromiss.
   - Två alternativ visas mindre, med bild 16:9.
   - Källspalten är 320 px bred och klistrar sig vid scroll (sticky). På mobil blir den en `<details>`.
4. **Kravmätning (från B).**
   - En grupp per krav. Krav finns för pris, räckvidd och dragvikt. Bagage och DC-laddning visas utan kravlinje.
   - Stapeln är ink på track. Kravlinjen är 3 px lingon med 2 px vit kant, så att den syns även ovanpå en mörk stapel.
   - Marginalen skrivs i text, till exempel "+500 kg" eller "500 kr under". En snäv marginal visas i lingon, annars i positive. Gränserna beslutades av ägaren 4 dec 2026: under 0,5 % av budgeten för pris, under 5 % av kravet för räckvidd och under 10 % av kravet för dragvikt. En marginal på exakt gränsvärdet räknas inte som snäv. Färgen är aldrig enda signalen, eftersom siffran alltid står där.
   - Pris jämförs bara mot budgeten. Kampanjpris och listpris rangordnas inte mot varandra.
   - Varje grupp har `role="group"` och `aria-label`. Varje värde finns som text, så att stapeln aldrig är den enda bäraren av informationen.
5. **Nyheter (C med foto).**
   - Tre kolumner på desktop och en på mobil.
   - Varje post har foto i 3:2, bildtext och fotokredit med licens från `news-editorial-images.json`, metarad, rubrik i Newsreader och källa.
   - "Rapporterat:" står kvar i rubriktexten och sätts i muted.
   - Saknas en godkänd bild visas `--color-image-ground` utan foto, aldrig en annan bild.

## Tillägg till acceptanskriterierna för D

Dessa gäller utöver kriterierna i `designaudit-och-overlamning.md`.

- Tokens i tabellen ovan finns i `design-system.css`, och inga andra hexfärger används.
- Newsreader och Manrope laddas självhostade. Inga typsnitt hämtas från Google Fonts.
- Kravmätningen visar varje värde och varje marginal som text. Skärmläsare ska kunna läsa hela jämförelsen utan staplarna.
- Kravlinjen syns både på mörk stapel och på ljust spår. Den har en kontrast på minst 3:1 mot båda, med hjälp av den vita kanten.
- Kravchipsen är knappar med `aria-expanded`. Att ändra ett krav markerar svaret som inaktuellt tills användaren väljer Visa råd igen.
- Nyhetsfoton visas bara med bildtext och fotokredit eller licens från `news-editorial-images.json`. Saknas en godkänd bild visas den neutrala bildytan.
- Den nedre menyn på mobil är fast och täcker inte innehåll eller fokus. Sidan har motsvarande nedre marginal.
- Skärmbilderna i `bilder/D-Kombination-*.jpg` stämmer i layout och hierarki i 1440×1000 och 390×844.

## Underlag och förbehåll

- Bilarna och siffrorna är desamma som i A–C, ur `public_ev_variants.json` (27 nov 2026).
- Nyheterna i prototypen är tre riktiga publicerade artiklar från live 4 dec 2026: Renault 5 och Elroq (24 nov), andel elbilar 2035 (20 nov) och motorlaboratoriet i Dresden (16 nov). Jag valde dem eftersom deras foton finns i repot. Bilderna till de tre senaste nyheterna på live (Opel Eisenach, Xiaomi och bilproduktion) finns inte i GitHub.
- Svaret är exempeltext, inte ett genererat svar.
