import { ASK_OPTIONS } from '../../src/advisor-ask.js';
import { shortModelName } from '../../src/vehicle-names.js';

// The AI may only phrase what the catalog already says about the chosen cars.
export const ANSWER_SCHEMA = {
  type: 'object', additionalProperties: false, required: ['answer'],
  properties: { answer: { type: 'string', maxLength: 600 } },
};

const PRICE_TYPES = { list_price: 'listpris', campaign_price: 'kampanjpris', dealer_offer: 'återförsäljarerbjudande', manufacturer_from: 'frånpris' };

export function answerFacts(advice, variants, request) {
  const byId = new Map(variants.map((row) => [row.id, row]));
  const requirements = Object.fromEntries(Object.entries(advice.interpreted_requirements || {})
    .filter(([key, value]) => key !== 'notes' && value !== null && value !== false && !(Array.isArray(value) && !value.length)));
  return {
    question: String(request.prompt || '').trim().slice(0, 600),
    follow_up: Boolean(advice.follow_up),
    adjustment: advice.adjustment_text || null,
    requirements,
    counter_question: ASK_OPTIONS[advice.ask]?.question || null,
    matching_count: advice.matching_count,
    cars: advice.shortlist.slice(0, 3).map((item) => {
      const row = byId.get(item.id) || {};
      return {
        name: `${item.brand} ${shortModelName(item.brand, item.model, item.variant_name)}`, variant: item.variant_name, body_type: row.body_type ?? null,
        price_sek: row.price_sek ?? null, price_type: PRICE_TYPES[row.price_type] || null,
        wltp_range_km: row.wltp_range_km ?? null, tow_kg: row.tow_kg ?? null, boot_liters: row.boot_liters ?? null,
        dc_charge_kw: row.dc_charge_kw ?? null, seats: row.seats ?? null, drivetrain: row.drivetrain ?? null,
        why: item.reasons || [], gives_up: item.tradeoffs || [],
      };
    }),
  };
}

export function answerPrompt(facts) {
  return [
    { role: 'system', content: 'Du är Elbilsagentens rådgivare. Skriv 2–3 korta meningar (högst 60 ord) på svenska, direkt till användaren, som svar på frågan utifrån bilarna i underlaget. Det första förslaget är cars[0]. Skriv bilnamn exakt som i name. Förklara kort varför det passar användarens egna behov och vad alternativen gör bättre eller sämre. Använd bara uppgifter i underlaget och skriv siffror exakt som där (mellanslag som tusentalsavgränsare går bra). Nämn inga andra bilar eller märken. Hitta inte på något om vinterräckvidd, laddtid, utrustning, leverans, tillgänglighet eller rabatter. Saknas en uppgift som användaren frågar om, säg kort att den inte kan kontrolleras här. Är det en följdfråga, börja med vad som ändrats. Finns counter_question, upprepa den inte; avsluta gärna med att svaret blir bättre om användaren svarar på frågan nedan. Ingen markdown, inga länkar.' },
    { role: 'user', content: JSON.stringify(facts) },
  ];
}

// Brands the AI might name from its own knowledge; a brand outside the shown cars is never allowed.
// Brands that are also Swedish words (smart, nio, mini) are left out to avoid rejecting ordinary sentences.
const OTHER_BRANDS = ['tesla', 'volvo', 'polestar', 'kia', 'hyundai', 'volkswagen', 'vw', 'skoda', 'audi', 'bmw', 'mercedes', 'toyota', 'lexus', 'ford', 'cupra',
  'renault', 'peugeot', 'citroen', 'opel', 'nissan', 'mg', 'byd', 'xpeng', 'zeekr', 'porsche', 'mazda', 'subaru', 'honda',
  'jaguar', 'fiat', 'dacia', 'jeep', 'lynk', 'leapmotor', 'xiaomi', 'genesis', 'alfa romeo', 'lucid', 'rivian'];
const NUMBER = /\d{1,3}(?:[   ]\d{3})+(?:,\d+)?|\d+(?:[.,]\d+)?/g;
const toNumber = (token) => Number(token.replace(/[   ]/g, '').replace(',', '.'));
const numbersIn = (text) => (String(text).match(NUMBER) || []).map(toNumber);
const folded = (value) => String(value || '').normalize('NFKD').replace(/\p{Diacritic}/gu, '').toLowerCase();
const escape = (value) => value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

function allowedNumbers(value, into = new Set()) {
  if (typeof value === 'number') into.add(value);
  else if (typeof value === 'string') numbersIn(value).forEach((n) => into.add(n));
  else if (Array.isArray(value)) value.forEach((item) => allowedNumbers(item, into));
  else if (value && typeof value === 'object') Object.values(value).forEach((item) => allowedNumbers(item, into));
  return into;
}

// Returns the text only if every number and every named car comes from the facts or the user's own question.
export function checkedAnswer(answer, facts, variants) {
  const text = String(answer || '').replace(/\s+/g, ' ').trim();
  if (text.length < 20 || text.length > 600 || /https?:|www\.|[*#`]/i.test(text)) return null;
  const shown = new Set(facts.cars.map((car) => folded(car.name)));
  const asked = folded(facts.question);
  const names = [...new Set(variants.flatMap((row) => [`${row.brand} ${row.model}`, row.variant_name]).filter(Boolean))]
    .sort((a, b) => b.length - a.length);
  let rest = folded(text);
  for (const name of names) {
    const pattern = new RegExp(`(^|[^\\p{L}\\d])${escape(folded(name))}(?=$|[^\\p{L}\\d])`, 'gu');
    if (!pattern.test(rest)) continue;
    const isCar = variants.some((row) => folded(`${row.brand} ${row.model}`) === folded(name));
    if (isCar && !shown.has(folded(name)) && !asked.includes(folded(name))) return null;
    rest = rest.replace(pattern, '$1 ');
  }
  const brands = [...new Set([...variants.map((row) => folded(row.brand)), ...OTHER_BRANDS])];
  for (const brand of brands) {
    if (new RegExp(`(^|[^\\p{L}])${escape(brand)}(?=$|[^\\p{L}])`, 'u').test(rest) && ![...shown].some((name) => name.startsWith(brand) || (brand === 'vw' && name.startsWith('volkswagen'))) && !asked.includes(brand)) return null;
  }
  const allowed = allowedNumbers(facts);
  return numbersIn(rest).every((n) => allowed.has(n)) ? text : null;
}
