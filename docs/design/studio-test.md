# Studio: test av ny startsidedesign (11 december 2026)

Status: **färdig för granskning, inte godkänd för publicering.** Enligt `sandsten.md` ska en större designändring granskas här och godkännas separat.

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

## Beslut (12 december 2026)
1. Bildmaterial: löst med ägarens AI-illustrationer (Nano Banana), en per katalogmodell, i `src/generated-car-images.json`. I studioläget ersätter de fotona överallt (startsida, /bilar, /jamfor, bilsidor och rådgivarens svar) och märks alltid "AI-genererad illustration". Hero använder en illustration av Polestar 3 med märkning i stället för Inster-fotot.
2. Mobilmeny: ingen hamburgermeny, i linje med #167. Länkarna ligger i en andra rad.
3. Dubbel visning av svaret: svarskortet i hero är nu en kort sammanfattning (bil, version, första skälet, närmaste alternativ). Skäl, kompromisser, nyckeltal och källor visas bara i det fullständiga svaret under hero.
4. /bilar, /jamfor, bilsidor och svaret har fått studiostilen genom att de gamla färgvariablerna pekas om i `studio.css`: monokromt, Archivo med lätta rubriker, raka hörn, guld bara som liten accent. Katalogkorten är svartvita tills man pekar på dem.

Startsidans katalog visar 12 modeller i tre kolumner (två på surfplatta, en på mobil) och en knapp som visar alla modeller på plats.

## Kontroller gjorda
- 1440 px och 390 px utan horisontell scroll.
- `verify:static-content` passerar efter `build` + `prerender` i standardläge.
- `verify:public-content-ui` och `verify:kombination-d` fallerar likadant med och utan ändringen i testmiljön. Det beror på webbläsarversion och saknat lokalt API, så de bör köras i CI.
