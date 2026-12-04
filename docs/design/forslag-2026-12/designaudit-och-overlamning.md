# Elbilsagenten – designaudit, riktningar och överlämning

2026-12-04 · Robert

> **Beslut 4 dec 2026:** ägaren har valt riktning **D Kombination**, se [kombination-d.md](kombination-d.md). Audit, benchmark, datakrav, tillstånd och acceptanskriterier i det här dokumentet gäller fortfarande. Tokens och typografi för A ersätts av D:s, och där kriterierna nämner A:s komponenter gäller D:s motsvarigheter.

## Sammanfattning

Jag rekommenderar riktning **A Klarsyn**: rådgivaren blir sidans första och största element, och svaret visas som ett källbelagt dokument med fotnoter till tillverkarens svenska sida. Det gör den verifierade datan, produktens verkliga styrka, synlig i varje svar.

De viktigaste fynden, avstämda mot live-sajten 4 dec 2026:

- **Rådgivaren står först men är fortfarande liten.** Live-startsidan börjar med "Vilken elbil passar dig?" (62 px). Själva frågefältet är 56 px högt i ett vitt kort, bredvid en lika stor landskapsbild. Svaret börjar med rubriken "Dina rekommendationer" i samma storlek som sajtens övriga sektionsrubriker.
- **Utseendet följer ett vanligt AI-genererat mönster:** mörkgrön bas (#152F2B) med en enda klar limegrön accent (#D9EF92), versala etiketter och numrerade steg 01–03. Det känns mer som en teknikstartup än som en nordisk premiumtjänst.
- **Systemet under ytan är splittrat.** Live-CSS:en har 182 olika hexfärger, 95 font-size-värden, 22 border-radius och 19 brytpunkter. Den innehåller fortfarande regler för den gamla Sandsten-startsidan.
- **Förtroendesignalerna finns men syns inte.** Källor och kontrolldatum står i 13 px längst ned på korten. Ett utgånget pris märks "Tidigare pris" men beloppet visas lika stort som ett aktuellt.

Tre prototyper finns på designytan [Elbilsagenten – tre designriktningar](https://claude.ai/artifact/Wq7ufw7SyMZpG7Dtbt9kyu), var och en i desktop och mobil.

**Det här kunde jag inte verifiera:** live-sajten på mobil. Chrome-fönstret gick inte att göra smalare än cirka 1 370 px, och sajten tillåter inte att den visas i en iframe. Mobilfynden bygger därför på repots main-gren, som skiljer sig från live (se nästa avsnitt).

## Underlag och begränsningar

Granskningen bygger på tre källor. Ingen kod i repot har ändrats.

| Underlag | Vad det gav | Begränsning |
|---|---|---|
| Live-sajten elbilsagenten.se, 4 dec 2026 | Skärmbilder i 1440 px bredd av startsida, rådgivarsvar, Alla elbilar, Cupra Born VZ, Jämför och Nyheter. Uppmätta stilar (typsnitt, storlekar, färger) och den publicerade CSS-filen. En riktig fråga till rådgivaren. | Mobil kunde inte visas, se ovan. |
| Repot, main-grenen (commit 9e54f9b, 28 nov 2026) | AGENTS.md, docs/ui-redesign-plan.md, CSS och komponenter. Lokal körning med skärmbilder i 1440×900 och 390×844. | Main har en äldre startsida (Sandsten, kräm och rost) än live. Mobilfynden kommer härifrån. |
| Benchmark-sajter | Polestar Sverige, Volvo Cars Sverige, Carwow och Yr, hämtade som text 4 dec 2026. | Bara struktur och copy, inte typografi eller färg. |

**Live-sajten är nyare än GitHub.** Live har mörkgrönt sidhuvud, rubriken "Vilken elbil passar dig?" och knappen "Visa råd". Ingen av dessa texter finns i någon gren på GitHub. Den publika dataexporten är däremot densamma (genererad 27 nov 2026, 109 versioner). Codex bör utgå från den kod som faktiskt är i produktion.

## Audit: helheten

Live-sajten har ett enhetligt skal, men inget gemensamt designsystem under det. Utseendet är generiskt snarare än nordiskt och premium.

| Område | Fynd på live | Allvar |
|---|---|---|
| Designsystem | 182 hexfärger, 95 font-size-värden, 22 border-radius och 19 olika brytpunkter (360 till 1150 px) i en CSS-fil. Regler för Sandsten och `.radgivaren` ligger kvar. Repot har tre parallella token-uppsättningar (`--ui-*`, `--bil-*` och Sandstens `--bil-*`). | Hög |
| Navigation | Samma mörkgröna sidhuvud och samma fyra länkar på alla sidor: Start, Alla elbilar, Jämför, Nyheter. Bra. Men rådgivaren, produktens kärna, heter "Start" i menyn. | Medel |
| Typografi | Bara Manrope. h1 62 px vikt 780 med -3,7 px spärrning, sektionsrubriker 69 px vikt 450. Två mycket olika vikter i display-storlek. Versala etiketter med spärrning ("ELBILSRÅDGIVAREN", "DRIVLINA"). Tal utan tabellsiffror. | Medel |
| Hierarki | Hero delas lika mellan frågefältet och en landskapsbild. Under heron kommer tre katalogkort och sex behovsrutor innan nyheterna, så rådgivaren konkurrerar med allt annat. | Medel |
| Varumärke | Ordmärket "Elbilsagenten" med fet första del är tydligt. Accentfärgen lime används bara på tre ställen men bär hela identiteten. Hero-bilden är Atlanterhavsveien i Norge (CC BY 2.0) och säger inget om elbilar eller Sverige. | Medel |
| Användbarhet | Skip-länk, synligt fokus, 44 px träffytor i menyn och på exempelknapparna. Bara två exempel ("Vilken drar tyngst släp?", "Vilken når längst?"). | Låg |

Tillgänglighetsarbetet från fas 5 (axe-tester, rubriknivåer, fokus vid routebyte) är gediget och ska behållas.

## Audit: rådgivaren, katalogen, jämförelsen och nyheterna

Innehållet och datadisciplinen är starkare än presentationen. Det mesta som behövs för förtroende finns redan i datan och komponenterna, men det syns för lite.

### Rådgivaren

- **Bra och ska behållas:** svaret upprepar frågan ("Din fråga"), visar tolkade krav som chips ("Budget: 600 000 kr", "Dragvikt: minst 1500 kg"), säger "Dina önskemål är tolkade. Förslagen bygger på verifierade biluppgifter." och ger "Varför den passar" och "Att tänka på" per bil.
- Testfrågan "Familjebil för högst 600 000 kr. Vi drar en husvagn på 1 500 kg och vill klara 52 mil." gav "16 varianter uppfyller de krav som kan kontrolleras" och förslagen Mercedes-Benz CLA 250+, Skoda Enyaq och Skoda Elroq.
- Frågefältet är 56 px högt och ser ut som ett sökfält. Budget och räckvidd ligger bakom "Anpassa".
- Svaret säger inte vilken källa varje påstående kommer från. Källan finns bara på bildetaljsidan.
- Sammanfattningen och statusraderna står i liten grå eller färgad text mellan rubriken och korten och läses lätt förbi.

### Bilkatalogen

- 46 modeller och 109 versioner med filter i sidopanel fungerar väl. Alla 46 kort har bild på live.
- Standardsorteringen heter "Smart matchning", ett begrepp som inte förklaras.
- Versionsväljaren ligger inne i kortet, så korten får olika höjd och priset hoppar nedåt.
- "Dragvikt 0 kg" för Cupra Born står som en vanlig siffra på kortet och i bildetaljens nyckeltal. Förklaringen att bilen inte är godkänd för släp finns längre ned. Visa "Ej godkänd för släp" där siffran står.
- Kia EV6 visar "596 400 kr" i full storlek med raden "Tidigare pris · gällde till 2026-11-30" under. Beloppet bör tonas ned så att det inte läses som aktuellt.

### Bildetaljsidan

- Heron är mörkgrön som sidhuvudet och har knapparna "Lägg till i jämförelse", "Fråga om bilen" och "Ägandekostnad". Bildnotisen ligger direkt mot heron utan luft.
- Specifikationsgrupperna har versala etiketter ("DRIVLINA", "RÄCKVIDD OCH LADDNING") plus en egen rubrik under, till exempel "Grunden i bilen". Etiketten och rubriken säger samma sak.
- Kvalificeringstexterna (till exempel att 631 km är övre gräns för Cupra Born VZ) är föredlömliga och ska ligga nära siffran de gäller.

### Jämförelsen

- Tomt läge består av en streckad ruta med en rullgardin över 109 versioner och länken "Fråga om ditt bilval". Inga förslag på bilar att börja med.
- Regeln att listpris och kampanjpris inte rangordnas mot varandra är rätt och ska synas för användaren.

### Nyheterna

- 11 publicerade nyheter med arkivbilder och bildtexter. Rubrikerna är Manrope i stor storlek.
- 7 av 11 rubriker börjar med "Rapporterat:". Prefixet är ett krav i AGENTS.md och ska stanna i rubriktexten, men det kan sättas typografiskt lättare så att samma ord inte dominerar listan.

### Datakvalitet som syns i UI:t

Live-exporten (27 nov 2026) har 25 Kia-versioner vars pris gick ut 30 nov 2026. UI:t märker dem "Tidigare pris", vilket är rätt, men visar beloppet lika stort som ett aktuellt pris. Uppdatera priserna eller tona ned beloppet.

## Generiska AI-mönster och visuellt brus

Live-startsidan följer flera mönster som i dag känns igen som mallgenererad design. Repots äldre Sandsten-startsida hade ett annat vanligt mönster: krämvit bas, rostorange accent och kontrastrik serif. Var för sig är de inte fel, men tillsammans gör de att Elbilsagenten ser ut som vilken AI-byggd sajt som helst.

| Mönster | Var det finns på live | Förslag |
|---|---|---|
| Mörk bas med en enda klar limegrön accent | Sidhuvud och hero (#152F2B, #D9EF92), aktiv menypunkt, Visa råd | Ljus nordisk bas och en accent som bara betyder länk och handling |
| Versal etikett med spärrning ovanför rubriken | "ELBILSRÅDGIVAREN", "ELBILSAGENTEN JOURNAL", "DRIVLINA" | Ta bort. Rubriken räcker. |
| Numrerade steg 01, 02, 03 | "Ett enklare sätt att välja elbil" | Ta bort sektionen. Rådgivaren visar själv hur det fungerar. |
| Rader av likadana kort | Tre katalogkort och sex behovsrutor på startsidan | Låt rådgivarens svar vara det enda kortflödet på startsidan |
| Pil efter länktext | "Alla nyheter →", "Visa detaljer ↗", "Ägandekostnad →" | Pil bara på externa länkar till källan |
| Stor landskapsbild utan funktion | Atlanterhavsveien, halva heron | Ersätt med rådgivarens svar och exakta pressbilder |
| Rubrik med punkt | "Senaste nytt." | Rubrik utan punkt |

Brus att ta bort: "Biluppgifter kontrollerade" och "Pris kontrollerat" som två rader med samma datum, ikoner framför varje mätvärde på korten.

## Benchmark

Ingen av de granskade startsidorna har en rådgivare som svarar på en fritextbeskrivning med källbelagda bilval. Det är Elbilsagentens tydligaste lucka att fylla. Sidorna hämtades som text 4 dec 2026, så jämförelsen gäller struktur, ordval och förtroendesignaler, inte typografi eller färg.

| Tjänst | Vad den gör bra | Lärdom för Elbilsagenten |
|---|---|---|
| [Polestar Sverige](https://www.polestar.com/se/) | Menyn är modellnamn plus Köpa och Mer. Varje månadspris har en upphöjd fotnot (¹–⁵) som förklarar villkoren, till exempel 36 månader och 1 500 mil per år. Ingen jämförelse på startsidan. | Fotnoter fungerar som förtroendesignal i premiumsammanhang. Riktning A använder samma grepp för källor. |
| [Volvo Cars Sverige](https://www.volvocars.com/se/) | Snabblänkar direkt under hero: Aktuella erbjudanden, Boka provkörning, Designa din Volvo. Modellkarusell med drivlinan som etikett ("Eldriven \| SUV") och länken "Jämför modeller". Ingen guidad väljare. | Kort och konsekvent etikett per bil. Jämförelsen är en tydlig nästa handling, inte ett eget mål. |
| [Carwow](https://www.carwow.co.uk/) | Hero är ett sökfält med flikar (Find a car, Sell my car, Read reviews) och snabbfilter som "EVs" och "Below £30k". Förtroende byggs med Trustpilot-betyg och en sida om hur de testar bilar. | Ett verktyg som hero fungerar. En egen sida om metod ("Om våra uppgifter") bör länkas från varje svar. |
| [Yr](https://www.yr.no/en) | Nordisk tjänst med ett enda verktyg i fokus: sök plats. Avsändaren står i sidhuvudet: ett samarbete mellan NRK och Meteorologisk institutt. | Ett verktyg, ett tydligt ursprung för datan. Det är den känsla Elbilsagenten bör ha. |

Jag jämförde inte mot svenska motortidningar eller Blocket, eftersom jag inte hämtade dem.

## Tre designriktningar och rekommendation

Alla tre visar samma scenario med riktig data ur repots export: en familj med högst 600 000 kr, husvagn på 1 500 kg och minst 52 mil WLTP. 18 av 109 versioner klarar kraven. Prototyperna visar tre av dem: Skoda Enyaq Solid Edition 85, Hyundai Ioniq 5 84 kWh RWD Essential och Ford Explorer Premium Edition RWD 79 kWh. Rådgivarens formuleringar är exempeltext, inte ett genererat svar. Antalet 18 kommer från en enkel filtrering av exporten på pris, dragvikt och räckvidd. Live-rådgivaren svarade 16 på samma fråga och valde andra bilar, så siffran och urvalet i prototypen ska inte läsas som rådgivarens svar.

| Riktning | Idé | Typsnitt och färg | Styrka | Risk |
|---|---|---|---|---|
| [A Klarsyn](https://claude.ai/artifact/Wq7ufw7SyMZpG7Dtbt9kyu#page-a) | Användarens fråga skrivs stort som sidans rubrik. Svaret är ett källbelagt dokument med fotnoter och en källspalt. | Schibsted Grotesk. Dimgrå #EEF1F0, vit, bläck #16212B, fjordblå #1F5E8C. | Rådgivaren och källorna är huvudsaken. Fungerar lika bra på mobil. Enkel att bygga på befintliga komponenter. | Lugn och ljus, kan uppfattas som sval om bilderna saknas. |
| [B Instrument](https://claude.ai/artifact/Wq7ufw7SyMZpG7Dtbt9kyu#page-b) | Dina krav blir gula mätlinjer. Varje bil visas som staplar mot linjen. | Archivo i bred och smal bredd. Betong #E4E5E1, grafit #1E2328, signalgul #F2C230. | Tydligast för jämförelse. Marginalen mot kravet syns direkt. | Teknisk och tät. Mindre premium och mindre redaktionell. |
| [C Redaktion](https://claude.ai/artifact/Wq7ufw7SyMZpG7Dtbt9kyu#page-c) | Rådgivaren skriver en bedömning som en motorjournalist: ett huvudval stort, två alternativ mindre. | Newsreader och Manrope (redan självhostade). Kallt papper #F6F7F9, nattblå #13233A, lingon #9E1F37. | Mest premium och känslomässig. Passar nyheterna. | Kräver bra bilder för varje bil. Ett tydligt huvudval kan läsas som köpråd. |

**Rekommendation: A Klarsyn**, med B:s mätlinjer som komponent i jämförelsen.

1. Det är den enda riktningen där rådgivaren är sidans rubrik bokstavligen. Det uppfyller kravet att rådgivaren ska vara den centrala funktionen.
2. Fotnoterna gör AGENTS.md-kravet på synliga käll- och verifieringssignaler till en del av designen i stället för liten text längst ned.
3. Den bär bäst när en bild saknas, vilket regeln om exakt bild eller neutralt tillstånd gör vanligt.
4. Den ger Codex minst risk: samma datamodell och samma komponentuppdelning som i dag, ny token-uppsättning och nya kort.

C är ett bra val för nyhetssidorna om du vill ha mer redaktionell ton där. B:s stapeldiagram passar som jämförelsevy i A.

## Överlämning till Codex: design tokens (riktning A)

En enda token-uppsättning ersätter `--ui-*`, `--bil-*` och sandsten-varianten. Lägg den i `src/design-system.css` och låt övriga CSS-filer bara referera till den. Kontrasterna är beräknade med WCAG-formeln.

### Färg

| Token | Värde | Användning | Kontrast |
|---|---|---|---|
| `--color-ground` | #EEF1F0 | Sidbakgrund | – |
| `--color-surface` | #FFFFFF | Kort, sidhuvud, frågesektion | – |
| `--color-ink` | #16212B | All brödtext och rubriker | 16,3:1 på vit, 14,4:1 på ground |
| `--color-muted` | #56626D | Etiketter, datum, sekundär text | 6,2:1 på vit, 5,5:1 på ground |
| `--color-accent` | #1F5E8C | Länkar, primärknapp, fotnoter, fokusring | 6,9:1 på vit, vit text på accent 6,9:1 |
| `--color-accent-strong` | #153F5E | Hover, aktiv menypunkt | 9,3:1 på accent-tint |
| `--color-accent-tint` | #E3EDF4 | Aktiv menypunkt, fotnotsbricka | – |
| `--color-line` | #D5DBDD | Avdelare och kortkanter (dekor) | 1,4:1, bara dekor |
| `--color-control-border` | #808C95 | Ram på knappar, chips och fält | 3,4:1 på vit, 3,0:1 på ground |

Prototypen använder #C9D2D6 som chipram. Den klarar inte 3:1 för kontrollgränser, så bygg med `--color-control-border`.

### Typografi

Typsnitt: Schibsted Grotesk (SIL Open Font License 1.1, Bakken & Bæck och Henrik Kongsvoll, [Fontsource](https://fontsource.org/fonts/schibsted-grotesk/about)), självhostad som variabel woff2 vikt 400–700, ersätter Manrope. Newsreader kan behållas för långa nyhetsartiklar. Alla tal använder `font-variant-numeric: tabular-nums lining-nums`.

| Token | Storlek / radhöjd | Vikt | Användning |
|---|---|---|---|
| `--type-question` | clamp(28px, 3.6vw, 46px) / 1.15, spärrning -0.02em | 500 | Frågefältet |
| `--type-h2` | clamp(28px, 3vw, 36px) / 1.15 | 600 | Svarsrubrik, sidrubriker |
| `--type-h3` | 22px / 1.3 | 600 | Bilnamn, sektionsrubriker |
| `--type-lead` | 18px / 1.6 | 400 | Svarets sammanfattning, max 62 tecken per rad |
| `--type-body` | 16px / 1.55 | 400 | Brödtext |
| `--type-small` | 14px / 1.45 | 400–500 | Etiketter, källor |
| `--type-micro` | 13px / 1.4 | 400 | Prisets typ, kontrolldatum. Inget under 13 px. |

Inga versala etiketter och ingen spärrning på små texter.

### Form och rytm

| Token | Värde |
|---|---|
| `--space-1` … `--space-8` | 4, 8, 12, 16, 24, 32, 48, 72 px |
| `--radius-card` | 16px |
| `--radius-pill` | 999px (knappar och chips) |
| `--radius-control` | 8px (textfält, select) |
| `--content-width` | 1200px plus 32px sidmarginal, 20px under 760px |
| `--shadow` | inga skuggor, kort skiljs med `--color-line` |
| `--focus` | 3px solid `--color-accent`, offset 3px |
| `--target-min` | 44px |

## Komponentspecifikationer

Visuell referens för alla komponenter: artboarden [A Klarsyn desktop](https://claude.ai/artifact/Wq7ufw7SyMZpG7Dtbt9kyu#artboard-Main) och [A Klarsyn mobil](https://claude.ai/artifact/Wq7ufw7SyMZpG7Dtbt9kyu#artboard-A-Mobil). Befintliga filer att ändra står inom parentes.

### 1. Sidhuvud (`main.jsx`, `design-system.css`)

- Samma sidhuvud på alla sidor, som live redan har. Ta bort de kvarvarande Sandsten- och `.radgivaren`-reglerna ur CSS:en.
- Logotyp: symbol 22 px plus ordet Elbilsagenten, 20 px vikt 700.
- Meny i denna ordning: Rådgivaren, Alla elbilar, Jämför, Nyheter. "Start" och "Katalog" utgår. Rådgivaren är startsidan (`/`); `/radgivare` blir en permanent omdirigering dit.
- Aktiv punkt: pill med `--color-accent-tint` och `aria-current="page"`.
- Mobil (under 760 px): logotyp plus menyknapp överst och en fast nedre meny med fyra länkar. Jämför visar antal valda bilar.

### 2. Frågefält (`home.jsx`)

- `<h1>`: "Vilken elbil passar dig? Beskriv din vardag." i `--type-small`-färg muted, 18 px vikt 600.
- Textarea utan ram, med 2 px underlinje i ink, `--type-question`. Etiketten finns kvar för skärmläsare.
- Under: tolkade krav som chips (pill, 44 px, `--color-control-border`). Ett klick öppnar en redigering av just det kravet (budget, räckvidd, dragvikt, platser). "Lägg till krav" öppnar listan. Ersätter knappen "Anpassa".
- Primärknapp "Visa råd" (pill, 48 px, accent). Samma ord i laddningsläge: "Visar råd…".
- Exempel: "Prova:" plus fyra textknappar i accent, 44 px träffyta, 14 px. Klick fyller fältet och flyttar fokus dit.

### 3. Svarsdokument (`home.jsx`)

- Rad 1, `--type-small` muted: underlag (antal versioner) och tillstånd. När AI-tjänsten inte svarar står det här, i samma stil: "Svar ur katalogen utan AI-tolkning".
- Rubrik `--type-h2`: antal versioner som klarar kraven och hur många som visas. Ingen "Dina rekommendationer".
- Sammanfattning `--type-lead`, max 62ch, med fotnoter.
- Fotnot: upphöjd siffra, 0.62em, vikt 600, accent, länk till `#k<n>` i källspalten. Fotnoter numreras per källa, inte per mening.
- Länken "Visa alla N" går till katalogen med kraven som filter i URL:en.

### 4. Rekommendationsrad (`vehicle-ui.jsx`, ny variant av `VehicleCard`)

- Liggande på desktop: bild 260 px bred och 220 px hög till vänster, innehåll till höger. Stående på mobil, bild 190 px hög.
- Rubrikrad: bilnamn `--type-h3` med fotnot, version under i muted. Pris högerställt, 22 px vikt 600, prisets typ under i `--type-micro` med giltighetsdatum.
- Fyra mått i en `<dl>`: Räckvidd WLTP, Dragvikt, Bagage, Snabbladdning. Inga ikoner. Okänt värde: "Uppgift saknas". Explicit noll för dragvikt: "Ej godkänd för släp".
- "Att väga in:" en mening ur rådgivarens kompromisser.
- Fot: bock plus ett kontrolldatum (slå ihop bil- och prisdatum när de är lika), och två sekundärknappar: "Lägg till i jämförelse" och "Visa bilen".
- Saknad bild: ytan i `--color-ground` med texten "Ingen godkänd bild av exakt den här versionen" i muted. Aldrig en annan bil.

### 5. Källspalt (ny)

- Vitt kort, 280–360 px, till höger om svaret på desktop. På mobil en `<details>` "Källor i svaret (N)" under korten.
- Varje källa: nummerbricka 24 px (accent-tint), länk med källans namn och domän, rad med vad den styrker och kontrolldatum.
- Avslutas med en mening om WLTP och länken "Så kontrollerar vi uppgifterna".
- Bara källor som faktiskt finns i den publika vyn (`source_url`, `source_name`, `verified_at`).

### 6. Jämförelsetabell (`vehicle-ui.jsx`, jämförelsesidan)

- Riktig `<table>` med `<th scope>`, i en `overflow-x: auto`-låda, min-bredd 640 px.
- Bästa värdet per rad i fet stil plus ordet "högst", "störst" eller "lägst" i muted. Markera bara när minst två värden är kända och jämförbara.
- Pris markeras bara mellan priser av samma typ. Fast text under tabellen förklarar det.
- Tillval från riktning B: mätlinjevy, en stapel per bil och en gul linje för användarens krav.

### 7. Nyhetslista (`news.jsx`)

- Tre kolumner på desktop, en på mobil. Varje post: 2 px linje i ink ovanför, metarad (kategori, datum, "Rapporterat"), rubrik 19 px vikt 500, källa.
- Rubriktexten behålls exakt som publicerad, inklusive "Rapporterat:". Metaraden får visa "Rapporterat" som extra markering, aldrig ersätta rubrikens prefix.
- Dölj kategoriflikar som saknar artiklar.

### 8. Tillstånd som måste ritas

| Tillstånd | Beteende |
|---|---|
| Laddar | Frågan ligger kvar, knappen visar "Visar råd…", tre skelettrader i radformat |
| AI-tjänsten svarar inte | Svaret byggs ur katalogen, första raden säger det. Ingen varningsfärg. |
| Inga träffar | "Ingen version klarar alla krav." plus vilket krav som stoppar flest och en knapp som lättar på det |
| Ändrad fråga efter svar | Svaret dimmas till 60 % och en rad säger "Frågan har ändrats. Välj Visa råd för att uppdatera." |
| Pris som gått ut | Behåll live-etiketten "Tidigare pris · gällde till 2026-11-30", men visa beloppet i muted och 16 px, aldrig i prisstorlek. Rangordna det inte mot aktuella priser. |
| Bilen kan inte hämtas | "Biluppgifterna kunde inte hämtas just nu." plus "Försök igen", aldrig "Återställ filter" |

## Acceptanskriterier

Codex äger implementationen. Arbetet är klart när alla punkter nedan är uppfyllda och visade med skärmbilder i 1440×1000, 820×1180, 390×844 och 320×740 (samma storlekar som i `docs/ui-redesign-plan.md`).

### Utseende och struktur

- En token-uppsättning i `design-system.css`. Inga hårdkodade hexfärger utanför den, och inga kvarvarande `--bil-*` eller sandsten-tokens.
- Samma sidhuvud och meny på alla sidor, i ordningen Rådgivaren, Alla elbilar, Jämför, Nyheter.
- Frågefältet är det första interaktiva elementet efter menyn och syns utan scroll på 390×844.
- Inga versala etiketter, inga numrerade 01–03-steg, ingen stockbild på startsidan.
- All text är minst 13 px. Alla tal i pris- och specifikationsfält har tabellsiffror.

### Rådgivaren

- Svaret anger hur många versioner som klarar kraven och hur många som visas.
- Varje bil i svaret har en fotnot som leder till källspalten, och varje källa visar namn, länk och kontrolldatum från den publika vyn.
- Tolkade krav visas som redigerbara chips. En ändring markerar svaret som inaktuellt tills användaren väljer "Visa råd" igen.
- Alla tillstånd i tabellen ovan finns och testas med de befintliga transportfixturerna, utan betald AI-förfrågan.

### Data och förtroende (får inte ändras)

- UI:t läser bara `public_ev_models` och `public_ev_variants`, eller den validerade statiska exporten.
- Listpris, kampanjpris, återförsäljarerbjudande och frånpris har var sin etikett och rangordnas inte mot varandra.
- Okänt värde visas som "Uppgift saknas". Explicit noll skiljs från null. Dragvikt 0 visas som "Ej godkänd för släp".
- Ett pris vars giltighet har gått ut visas aldrig som aktuellt.
- Bilder: bara exakt verifierad modellbild eller neutralt tillstånd. Bildkrediter och licenslänkar finns kvar.
- Marknadsflaggorna `market_seen`, `available_confirmed`, `discontinued_candidate` och `coming_or_low_volume` visas och skiljs åt.

### SEO och tillgänglighet (får inte försämras)

- Varje sida i sitemap.xml levererar synligt innehåll, rubriker och riktiga länkar i första HTML-svaret. `npm run verify:static-content` och `npm run verify:public-content-ui` går igenom.
- Exakt en `<h1>` per sida. Inga hoppade rubriknivåer.
- Kanoniska URL:er, metadata och strukturerad data för bilar och artiklar är oförändrade. `/radgivare` omdirigeras permanent till `/`.
- Nyhetsrubriker visas exakt som publicerade, inklusive "Rapporterat:".
- `npm run verify:site-qa` (axe) utan nya fel. Kontrast minst 4,5:1 för text och 3:1 för kontrollgränser. Synlig fokusring, skip-länk och reduced motion finns kvar. Träffytor minst 44 px.
- `npm run build`, `verify:home-ui`, `verify:vehicle-ui`, `verify:news-ui`, `verify:journal-ui`, `verify:advisor`, `verify:advisor-data`, `verify:images` och `verify:tco` går igenom.

### Innan Codex börjar

Pusha den kod som körs i produktion till GitHub, så att Codex utgår från samma kod som live-sajten. Jag har inte ändrat något i repot.
