// Quarterly reminder to check car prices by hand. It only reads the committed public
// catalog and opens one GitHub issue; it never changes prices or the database.
import { readFile } from 'node:fs/promises';
import { pathToFileURL } from 'node:url';
import { priceCheckedMonth, priceVerificationDate } from '../src/price-evidence.js';

const STALE_DAYS = 90;

export function priceReviewReport(records, today = new Date().toISOString().slice(0, 10)) {
  const name = row => `${row.brand} ${row.model} ${row.variant_name}`.trim();
  const ageDays = date => Math.floor((Date.parse(today) - Date.parse(date.slice(0, 10))) / 86400000);
  const missing = [], stale = [], endedOffers = [];
  for (const row of records) {
    if (row.price_sek == null) { missing.push(name(row)); continue; }
    const checked = priceVerificationDate(row);
    if (!checked || ageDays(checked) > STALE_DAYS) stale.push(`${name(row)} (kontrollerat ${priceCheckedMonth(checked) || 'okänt'})`);
    if (['campaign_price', 'dealer_offer'].includes(row.price_type) && row.price_valid_until && row.price_valid_until < today)
      endedOffers.push(`${name(row)} (angavs gälla till ${row.price_valid_until})`);
  }
  const brands = [...new Set(records.map(row => row.brand))].sort((a, b) => a.localeCompare(b, 'sv'));
  const list = (title, items) => items.length ? `### ${title} (${items.length})\n\n${items.sort((a, b) => a.localeCompare(b, 'sv')).map(item => `- ${item}`).join('\n')}\n` : `### ${title}\n\nInga.\n`;
  const body = [
    `Kvartalsvis prisgenomgång ${today}. Jämför priserna mot tillverkarnas svenska prislistor och uppdatera det som ändrats.`,
    'Priser visas på sajten som "Cirkapris, kontrollerat <månad år>" och tas aldrig bort när ett datum passeras.',
    list('Saknar pris', missing),
    list(`Pris kontrollerat för mer än ${STALE_DAYS} dagar sedan`, stale),
    list('Kampanj eller erbjudande vars angivna slutdatum har passerat', endedOffers),
    `### Märken att gå igenom\n\n${brands.map(brand => `- [ ] ${brand}`).join('\n')}\n`,
  ].join('\n\n');
  return { title: `Prisgenomgång ${today.slice(0, 7)}`, body, counts: { missing: missing.length, stale: stale.length, endedOffers: endedOffers.length } };
}

async function main() {
  const catalog = JSON.parse(await readFile(new URL('../public/data/public_ev_variants.json', import.meta.url), 'utf8'));
  const report = priceReviewReport(catalog.records);
  if (process.argv.includes('--dry-run') || !process.env.GITHUB_TOKEN) {
    console.log(report.title + '\n\n' + report.body);
    return;
  }
  const repo = process.env.GITHUB_REPOSITORY;
  const response = await fetch(`https://api.github.com/repos/${repo}/issues`, {
    method: 'POST',
    headers: { authorization: `Bearer ${process.env.GITHUB_TOKEN}`, accept: 'application/vnd.github+json', 'content-type': 'application/json' },
    body: JSON.stringify({ title: report.title, body: report.body }),
  });
  if (!response.ok) throw new Error(`GitHub issue could not be created: HTTP ${response.status}`);
  console.log(JSON.stringify({ issue: (await response.json()).html_url, ...report.counts }));
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) await main();
