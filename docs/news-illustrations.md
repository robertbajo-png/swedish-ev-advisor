# Illustrationer till nya nyheter

Den privata bildkön utgår från Elbilsagentens publicerade nyhetsfil från och med 12 december 2026 UTC. Äldre artiklar behåller sina bildval. Den ordinarie nyhetsmotorn kan fortsätta publicera under tiden. Ingen bild laddas upp automatiskt.

1. Kör `node scripts/news_illustrations.mjs list`. Behandla endast new. Vid review krävs en ny sakgranskning. Vid ready finns bilden redan.
2. Kör `node scripts/news_illustrations.mjs claim NYCKEL` innan bilden skapas. Dubbel reservation stoppas. Vid avbrott, kontrollera föregående körning, original och lokal reservation under data/local/news-illustrations innan något nytt försök. Återanvänd befintlig bild.
3. Använd inbyggd bildgenerering inom befintligt abonnemang. Välj ett unikt, ämnesnära redaktionellt motiv i bredformat, utan text, logotyper eller påhittad dokumentation. Granska resultatet visuellt.
4. Kör `node scripts/news_illustrations.mjs add NYCKEL PNG-FIL ALTERNATIVTEXT BILDTEXT` med separata argument. Märkningen AI-genererad illustration läggs till automatiskt. Originalet sparas privat. WebP och register ligger på den lokala grenen.
5. Kör `node --test tests/news-editorial-images.test.mjs tests/news-illustrations.test.mjs` och `node scripts/check_news_illustration_ui.mjs ARTIKELSLUGG`. Läs skärmbilderna i data/local/news-illustrations/NYCKEL. Vid fel ska leveransen hållas tillbaka.
6. Före publicering krävs ordinarie granskning, byggkontroller med aktuell nyhetsfil och ägarens godkännande. Publicera aldrig original, lokala kvitton eller privata skärmbilder.
