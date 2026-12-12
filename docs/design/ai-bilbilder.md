# AI-genererade bilbilder (ägarbeslut 11 december 2026)

## Standardprompt (Nano Banana)
Byt bara ut `[MÄRKE MODELL, GENERATION/ÅR]`. Allt annat ska vara exakt lika för varje bil.

> Photorealistic studio product photograph of a [MÄRKE MODELL, GENERATION/ÅR], current European specification, base trim with standard wheels. Exterior paint: solid light silver-grey. Three-quarter front view from the driver's side front corner, camera at headlight height, 35 degrees off the front axis, whole car visible with even margins. Seamless studio background, flat colour #E7E7E3, soft diffuse lighting, subtle contact shadow only, no reflections of surroundings. No people, no road, no text, no logos other than the car's own badge, no licence plate text. 16:10 aspect ratio, 2048 × 1280 px.

## Arbetsgång per modell
1. Generera bilden med prompten ovan. Använd inte en pressbild som förlaga.
2. Spara bilden som `public/media/generated/<märke>-<modell>.webp`.
3. Lägg till en rad i `src/generated-car-images.json` med nyckel `märke|modell` (gemener).
4. Etiketten "AI-genererad illustration" visas automatiskt på kortet.

Ingen kontroll mot tillverkarens bild krävs (ägarbeslut 12 december 2026). Märkningen nedan är skyddet.

## Märkning
"AI-genererad illustration av [modell]. Färg och utrustning kan skilja sig från verkliga versioner." Etiketten ska synas vid bilden, inte bara i sidfoten.
