# Avstämning av live-sajten mot riktning D (5 dec 2026)

Granskat på https://elbilsagenten.se/ den 5 december 2026 kl. 14.45 svensk tid, efter att riktning D publicerats. Underlaget är `kombination-d.md` och acceptanskriterierna i `designaudit-och-overlamning.md`. Inga ändringar i koden.

## Hur granskningen gjordes

- **Desktop:** Chrome, men fönstret gick bara att visa i 923 × 413 px. Bredden 1440 px har inte granskats.
- **Mobil:** startsidans HTML från live visades i en ram på 390 px. Det var en statisk vy utan interaktion.
- **Rådgivaren:** en riktig fråga ställdes. Frågan var: "Familjebil för högst 600 000 kr. Vi drar en husvagn på 1 500 kg och vill klara 52 mil."
- **CSS:** filen `assets/index-DQgU0Xhq.css` lästes direkt.

## Det som stämmer med D

- **Tokens.** CSS:en definierar exakt D:s 13 färgtoken, från `--color-ground` till `--color-image-ground`. Lime (#D9EF92), Schibsted Grotesk, Sandsten-regler och `.radgivaren` finns inte längre.
- **Antal värden i CSS:en, 4 dec jämfört med 5 dec:**
  - hexfärger: 182 → 122
  - font-size-värden: 95 → 88
  - border-radius: 22 → 21
  - brytpunkter: 19 → 19
- **Typsnitt.** Newsreader och Manrope är självhostade, och inget hämtas från Google Fonts. Inga synliga versala etiketter finns.
- **Sidhuvud.** Menyn har ordningen Rådgivaren, Alla elbilar, Jämför, Nyheter, och den aktiva punkten är understruken i lingon.
- **Frågefält.**
  - `<h1>` är "Vilken elbil passar er? Beskriv vardagen.", 17 px.
  - Frågan står i Newsreader.
  - Kravchips tolkas medan man skriver: Budget 600 000 kr, Räckvidd 520 km, Dragvikt 1 500 kg.
  - Ett klick på ett chip öppnar ett reglage för just det kravet.
- **Svar.** Rubriken står i Newsreader 48 px. Huvudvalet visas med stor bild och två alternativ under, och "Det ni ger upp" finns.
- **Kravmätning.** Staplar med kravlinje i lingon och marginalen i text. Gränserna för snäv marginal stämmer exakt med beslutet:

  | Värde | Andel av kravet | Färg |
  |---|---|---|
  | 1 000 kr under | 0,17 % | röd |
  | 5 100 kr under | 0,85 % | grön |
  | +5 km | 1 % | röd |
  | +50 km | 9,6 % | grön |
  | +0 kg | 0 % | röd |
  | +100 kg | 6,7 % | röd |

  Texten "Listpris och kampanjpris jämförs inte med varandra" visas.
- **Källor.** Den ihopfällbara listan "Källor i svaret (5)" visas under 1000 px. Från 1000 px döljs dess rubrik (`@media (width>=1000px){.dSources summary{display:none}}`).
- **Nyheter.**
  - Varje nyhet har foto, bildtext, fotograf och licenslänk.
  - "Rapporterat:" står kvar i rubriken och sätts i muted.
- **Mobil, 390 px.** Inget innehåll går utanför sidbredden. Den nedre menyn är fast, och frågefältet är 30 px.

## Det som återstår, viktigast först

1. **Katalogen (`/bilar`) har D:s färger och typsnitt men gammal logik.**
   - Kia EV6 visar "596 400 kr" i samma storlek (22 px) som aktuella priser, med "Tidigare pris · gällde till 2026-11-30". Totalt 6 modellkort har utgångna priser. Enligt D ska beloppet visas i muted, 16 px, och inte rangordnas.
   - Cupra Born visar "Dragvikt 0 kg". Kriteriet är "Ej godkänd för släp".
   - Det finns ikoner framför måtten (WLTP, DC-laddning, Dragvikt, Bagage). Kriteriet är inga ikoner.
   - Sorteringen "Smart matchning" är kvar utan förklaring.
   - Versionsväljaren ligger i kortet.
2. **Fotnoterna saknas i svarets sammanfattning.** Ingressen ("Mercedes-Benz CLA har 1 500 kg verifierad dragvikt.") har inga upphöjda fotnoter. Källorna visas bara som "1 Bilfakta / 2 Pris" under varje kort. Rubriken "16 versioner klarar kraven. Visar 3 modeller." säger inte varför huvudvalet valdes, som D:s rubrik gör.
3. **Talformatet är inkonsekvent.** Det står "Verifierad dragvikt: 1500 kg" i svaret och "1800 kg" och "1500 kg" i katalogen, men "1 500 kg" på andra ställen. Alla tal ska ha tusentalsavgränsning.
4. **Bildhöjderna är ojämna.** Bilderna till alternativen är 420 × 236 och 420 × 280 px, så kolumnerna linjerar inte. Nyhetsbilderna är 268 × 96, 268 × 134 och 268 × 179 px. Enligt D ska de beskäras till samma format (16:9 för alternativen och 3:2 för nyheterna).
5. **Rådgivarens urval.** Huvudvalet blev Mercedes-Benz CLA, som klarar dragkravet med exakt 0 kg marginal. Xpeng G6 har också +0 kg och +5 km räckvidd. Det bör ses över om huvudvalet ska vara en bil med så snäva marginaler.

Mindre avvikelser:
- Alternativens bilnamn och kravrubrikerna står i Manrope i stället för Newsreader.
- "Alla nyheter" har en pil (→) trots att länken är intern.
- CSS:en har kvar äldre regler med radie 22–24 px (`.filterSidebar`, `.compareBar`) och 19 brytpunkter.

## Ej granskat

- Desktop i 1440 px. Fönstret gick inte att ändra.
- Mobil med interaktion: meny, chips och svar.
- Jämför-sidan, bildetaljsidorna och nyhetssidan.

## Bra att veta

- `main` (32c1b76, 5 dec) innehåller nu D:s tokens. Live och GitHub verkar alltså synkade igen.
- `/elbilar/`, som inte är en riktig väg, svarar 200 och visar startsidan med canonical till `/`. Det skadar inte, men det är en mjuk 404.
