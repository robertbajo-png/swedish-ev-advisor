# Studio: test av ny startsidedesign (11 december 2026)

Status: **test, inte godkänd för publicering.** Enligt `sandsten.md` ska en större designändring granskas här och godkännas separat.

## Hur testet slås på
- Byggflagga: `VITE_DESIGN=studio`. Utan flaggan renderas Sandsten exakt som tidigare (header, sidfot och startsida oförändrade).
- Lokalt: `VITE_DESIGN=studio bun run dev`.

## Vad som ingår
- `src/studio-home.jsx`, `src/studio.css`: topbar, hero med frågefält och svarskort, .01 Katalogen, .02 Jämför, .03 Så funkar det, .04 Nyheter och sidfot.
- `src/home.jsx`: ny valfri prop `question`, som ersätter frågerutan. Hela det befintliga svaret (källor, alternativ, följdfrågor, mätvärden) renderas oförändrat under hero.
- Archivo variabelt typsnitt (OFL 1.1) lokalt i `public/fonts/`.

## Data
- Ingen data är hårdkodad. Nyckeltal, katalogkort, jämförelsetabell och nyheter räknas från samma validerade katalog (`public_ev_variants`) och publika nyhetsdata som resten av sajten. Svarskortet använder rådgivarens befintliga transport (`runAdvisor`).
- Frånpris = lägsta aktuella pris bland modellens versioner. Kampanjpriser vars giltighetstid har passerat räknas inte. Kronor per km = frånpris delat med instegsversionens WLTP-räckvidd.

## Öppna beslut
1. Bildmaterial. Katalogbilderna har olika bakgrund och vinkel. Gråskala hjälper, men studioidén kräver enhetliga studiobilder. Hero använder det redan granskade Inster-fotot (CC BY-SA, kreditering i bild). Pressbilder med förbud mot reklam används inte som hero.
2. Mobilmeny. Menyknappen togs bort 7 december (#167). Testet använder därför ingen hamburgermeny: länkarna ligger i en andra rad.
3. Svarskort i hero och fullständigt svar under hero. Detta visar delvis samma uppgifter två gånger.
4. Rubrikerna i det befintliga svaret, katalogen (/bilar), /jamfor och bilsidorna har ännu inte fått den nya designen.

## Kontroller gjorda
- 1440 px och 390 px utan horisontell scroll.
- `verify:static-content` passerar efter `build` + `prerender` i standardläge.
- `verify:public-content-ui` och `verify:kombination-d` fallerar likadant med och utan ändringen i testmiljön. Det beror på webbläsarversion och saknat lokalt API, så de bör köras i CI.
