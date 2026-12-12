# Polestar / Studio (12 december 2026)

## Bygge

Studio är standard i Vite, både för klienten och vid förrendering. `scripts/build_release.mjs` väljer uttryckligen `VITE_DESIGN=studio` för hela releasebygget. För lokal jämförelse med Sandsten, ange `VITE_DESIGN=classic` före start eller bygge. Använd samma val för klient och server.

## Gränssnitt

- `src/studio-home.jsx` och `src/studio.css` innehåller huvudmeny, frågefält, katalog, jämförelse, förklaring, nyheter och sidfot. Länkarna ligger på en andra rad på mobil. Archivo laddas lokalt.
- Rådgivarens svar i `src/home.jsx` börjar med förslaget. Alternativ, följdfrågor, krav och källor ligger i samma flöde, utan ett andra svar i sidhuvudet.
- Katalogen visar sex modeller per urval och länkar till alla bilar. Bild, pris, fakta, länk och jämförelse avser samma version. Vid ett aktivt filter används den billigaste versionen som uppfyller filtret. Utgångna kampanjpriser används inte.
- Bilbilderna visas i färg direkt. Modellillustrationerna i `src/generated-car-images.json` märks med "AI-genererad illustration". Nyheterna använder sitt eget granskade bildregister.

## Katalog och kontroller

- ID.3 Neo Trend: kör `scripts/volkswagen_id3_specs_intake.py --output <privat katalog>` och använd `scripts/refresh_volkswagen_id3_specs.mjs` med samma katalog och befintlig TLS-anslutning. Den förberedda planen kräver ny hämtning och identiskt underlag före uppdatering. Prisbeviset behålls separat. På kortet visas DC-laddning när dragvikt saknas men laddningen är verifierad.
- CI bygger först den klassiska versionen för befintliga regressionstester och sedan standardversionen för kontroll av statiska sidor, nyhetsbilder, mobil, dator, tillgänglighet och storleksbudget. `scripts/verify_studio_ui.mjs` använder en lokal förhandsvisning och gör inga betalda anrop.
