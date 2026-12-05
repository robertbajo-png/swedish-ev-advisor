import { MANUFACTURER_FROM_PRICE } from './price-evidence.js';
import { advisorVariantMatches, BODY_TYPES, isNarrowMargin, MARGIN_THRESHOLDS, NEEDS, normalizeRequirements, REQUIREMENT_FIELDS } from './advisor-matching.js';
import { vehiclePriceLabel } from './vehicle-catalog.js';

const number = new Intl.NumberFormat('sv-SE');
export const ADVISOR_CONTROL_KEYS = ['budget','range','tow','seats','boot','awd','body'];
export const advisorControls = advisor => Object.fromEntries(ADVISOR_CONTROL_KEYS.map(key => [key,Object.hasOwn(advisor,key)]));
export const metricText = (value, unit) => Number.isFinite(value) ? `${number.format(value)} ${unit}` : 'Uppgift saknas';
export const towText = value => value === 0 ? 'Ej godkänd för släp' : metricText(value, 'kg');
export const expiredPrice = (car, today = new Date().toISOString().slice(0, 10)) =>
  Boolean(car.priceValidUntil && car.priceValidUntil < today);

export function advisorCatalogPath(requirements) {
  const raw = Object.fromEntries(REQUIREMENT_FIELDS.map(key => [key, requirements?.[key]]));
  try { return '/bilar?' + new URLSearchParams({ krav: JSON.stringify(normalizeRequirements(raw)) }); }
  catch { return '/bilar'; }
}

export function advisorCatalogRequirements(search) {
  const raw = new URLSearchParams(search).get('krav');
  if (!raw || raw.length > 900) return null;
  try { return normalizeRequirements(JSON.parse(raw)); }
  catch { return null; }
}

export function mostRestrictiveRequirement(cars, requirements, today) {
  const controls = [
    {key:'budget', field:'budget_sek', label:'Budget', candidates:cars.map(car => !expiredPrice(car,today) && car.priceType !== MANUFACTURER_FROM_PRICE ? car.price : null)},
    {key:'range', field:'min_wltp_range_km', label:'Räckvidd', candidates:cars.map(car => car.rangeIsTarget ? null : car.rangeMinimum ?? car.rangeVerified)},
    {key:'tow', field:'min_tow_kg', label:'Dragvikt', candidates:cars.map(car => car.towingVerified)},
    {key:'seats', field:'min_seats', label:'Sittplatser', candidates:cars.map(car => car.seatsVerified)},
    {key:'boot', field:'min_boot_liters', label:'Bagage', candidates:cars.map(car => car.cargoVerified)},
  ];
  return controls.flatMap(({key,field,label,candidates}) => {
    if (!(requirements[field] > 0)) return [];
    const compliant = (value) => cars.filter(car => advisorVariantMatches(car.publicVariant, { ...requirements, [field]: value }, today)).length;
    const count = compliant(null);
    if (!count) return [];
    const order = [...new Set(candidates.filter(value => Number.isFinite(value) && (key === 'budget' ? value > requirements[field] : value < requirements[field])))];
    order.sort((a,b) => key === 'budget' ? a-b : b-a);
    const value = order.find(value => compliant(value) > 0);
    return value == null ? [] : [{key,label,count,value}];
  }).sort((a,b) => b.count - a.count)[0] || null;
}

export function collectAdvisorSources(recommendations) {
  const sources = new Map();
  const add = (value, name, date, fact) => {
    let url;
    try { url = new URL(value); } catch { return null; }
    if (url.protocol !== 'https:' || url.username || url.password) return null;
    const publisher = name && !/\b(?:candidate|seed|staging)\b/i.test(name) ? name : url.hostname;
    if (!sources.has(url.href)) sources.set(url.href, { id: sources.size + 1, url: url.href,
      name: publisher, domain: url.hostname, descriptions: new Set(), dates: new Set() });
    const source = sources.get(url.href);
    source.descriptions.add(fact);
    if (/^\d{4}-\d{2}-\d{2}$/.test(date ?? '')) source.dates.add(date);
    return source.id;
  };
  const entries = recommendations.map(({ car, recommendation }) => {
    const name = `${car.brand} ${car.model}`;
    return { car, recommendation,
      specRef: add(car.source, car.sourceName, car.verifiedAt, `${name}: tekniska uppgifter`),
      priceRef: car.price != null && car.priceSourceHash
        ? add(car.priceSource, car.priceSourceName, car.priceVerifiedAt, `${name}: pris och villkor`) : null };
  });
  return { entries, sources: [...sources.values()] };
}


export function requirementMargin(key, value, target) {
  if (!Number.isFinite(value) || !Number.isFinite(target) || target <= 0 || !Object.hasOwn(MARGIN_THRESHOLDS, key)) return null;
  const delta = key === 'price' ? target - value : value - target;
  const unit = { price: 'kr', range: 'km', tow: 'kg' }[key];
  const narrow = isNarrowMargin(key, delta, target);
  const text = key === 'price' ? `${metricText(Math.abs(delta), unit)} ${delta >= 0 ? 'under' : 'över'}`
    : `${delta >= 0 ? '+' : '−'}${metricText(Math.abs(delta), unit)}`;
  return { text, tone: delta < 0 ? 'below' : narrow ? 'narrow' : 'positive' };
}

export function requirementMeasurements(cars, requirements, today) {
  const comparable = car => !expiredPrice(car, today) && car.priceType !== MANUFACTURER_FROM_PRICE;
  const rows = [
    { key: 'price', label: 'Pris', unit: 'kr', target: requirements?.budget_sek,
      value: car => comparable(car) ? car.price : null,
      text: car => expiredPrice(car, today) ? 'Tidigare pris' : car.priceType === MANUFACTURER_FROM_PRICE ? `${metricText(car.price, 'kr')} från` : metricText(car.price, 'kr') },
    { key: 'range', label: 'Räckvidd WLTP', unit: 'km', target: requirements?.min_wltp_range_km,
      value: car => car.rangeIsTarget || car.rangeInterval ? null : car.rangeVerified,
      text: car => car.rangeInterval || (car.rangeIsTarget ? `${metricText(car.rangeVerified, 'km')} (mål)` : metricText(car.rangeVerified, 'km')) },
    { key: 'tow', label: 'Dragvikt', unit: 'kg', target: requirements?.min_tow_kg, value: car => car.towingVerified, text: car => towText(car.towingVerified) },
    { key: 'boot', label: 'Bagage', unit: 'l', target: requirements?.min_boot_liters, value: car => car.cargoVerified },
    { key: 'dc', label: 'Snabbladdning DC', unit: 'kW', target: requirements?.min_dc_charge_kw, value: car => car.dcVerified },
  ];
  return rows.map(({ value, text, key, label, unit, target }) => {
    const scale = Math.max(1, target || 0, ...cars.map(car => value(car) || 0)) * 1.12;
    return { key, label, unit, target, targetPct: target > 0 ? target / scale * 100 : null,
      cars: cars.map(car => ({ car, value: text?.(car) ?? metricText(value(car), unit),
        kind: key === 'price' && Number.isFinite(car.price) ? vehiclePriceLabel(car,today) + (car.priceValidUntil && !expiredPrice(car,today) ? ' · gäller till ' + car.priceValidUntil : '') : null,
        pct: Number.isFinite(value(car)) ? value(car) / scale * 100 : null,
        margin: requirementMargin(key, value(car), target) })) };
  });
}

const foldedPrompt = value => String(value || '').normalize('NFKD').replace(/\p{Diacritic}/gu, '').toLowerCase();
// A trailing * marks a word stem; other words must stand alone ("are" is Åre, not "arena").
const NEED_SIGNALS = [
  { key: 'boot', field: 'min_boot_liters', label: 'Bagage', words: [['barnvagn*', 'barnvagn'], ['hund*', 'hund'], ['familj*', 'familj'], ['barn', 'barn'], ['barnen', 'barn'], ['packning*', 'packning'], ['bagage*', 'bagage'], ['skidor', 'skidor'], ['golfbag*', 'golfbag']],
    note: 'Inget bagagekrav är satt, så bilarna jämförs inte på lastutrymme.' },
  { key: 'awd', field: 'awd_required', label: 'Fyrhjulsdrift', words: [['vinter*', 'vinter'], ['fjall*', 'fjäll'], ['sno', 'snö'], ['snoig*', 'snö'], ['norrland*', 'Norrland'], ['jamtland*', 'Jämtland'], ['lappland*', 'Lappland'], ['are', 'Åre'], ['salen', 'Sälen'], ['grusvag*', 'grusväg']],
    note: 'Vinterkörning kräver inte fyrhjulsdrift, men det är inte valt som krav nu.' },
  { key: 'range', field: 'min_wltp_range_km', label: 'Räckvidd', words: [['langres*', 'långresor'], ['langa resor', 'långa resor'], ['semester*', 'semester'], ['pendl*', 'pendling'], ['fjall*', 'fjällresor'], ['are', 'Åre'], ['salen', 'Sälen']],
    note: 'Inget räckviddskrav är satt. Räckvidden blir kortare i kyla och på motorväg än WLTP-värdet.' },
];

// Needs that the question mentions but that no checked requirement covers. Deterministic, so that the
// answer can say what it did not check instead of silently ignoring part of the question.
export function uncoveredNeeds(prompt, requirements = {}) {
  const text = foldedPrompt(prompt);
  if (!text.trim()) return [];
  return NEED_SIGNALS.flatMap(({ key, field, label, words, note }) => {
    const covered = key === 'awd' ? requirements[field] === true : requirements[field] > 0;
    if (covered) return [];
    const found = [...new Set(words.filter(([word]) => new RegExp(`(^|[^a-z])${word.endsWith('*') ? word.slice(0, -1) : word + '(?![a-z])'}`).test(text)).map(([, shown]) => shown))];
    if (!found.length) return [];
    return [{ key, label, mentioned: found.slice(0, 3), note }];
  });
}

const SHARE_NUMBERS = { budget: [0, 3000000], range: [0, 1200], tow: [0, 4000], seats: [1, 9], boot: [0, 2000] };

// A shared link holds the question and the requirements the user set, so that the recipient gets the same answer.
export function advisorSharePath(advisor, requirements = null) {
  const params = new URLSearchParams();
  const prompt = String(advisor?.prompt || '').trim().slice(0, 2000);
  if (prompt) params.set('fraga', prompt);
  if (NEEDS.includes(advisor?.need) && advisor.need !== 'allround') params.set('behov', advisor.need);
  for (const key of Object.keys(SHARE_NUMBERS)) {
    if (!Object.hasOwn(advisor || {}, key)) continue;
    params.set(key, advisor[key] == null ? 'inget' : String(advisor[key]));
  }
  if (Object.hasOwn(advisor || {}, 'awd')) params.set('awd', advisor.awd === true ? 'ja' : 'nej');
  if (Object.hasOwn(advisor || {}, 'body')) params.set('kaross', (advisor.body || []).join(',') || 'alla');
  if (requirements) {
    try { params.set('krav', JSON.stringify(normalizeRequirements(Object.fromEntries(REQUIREMENT_FIELDS.map(key => [key, requirements[key] ?? (['body_types', 'exclude', 'unsupported'].includes(key) ? [] : key === 'awd_required' ? false : null)]))))); }
    catch { /* An invalid requirement set is not shared. */ }
  }
  const query = params.toString();
  return query ? '/?' + query : '/';
}

export function advisorFromSearch(search) {
  const params = new URLSearchParams(search);
  const prompt = (params.get('fraga') || '').trim().slice(0, 2000);
  const advisor = { prompt, need: NEEDS.includes(params.get('behov')) ? params.get('behov') : 'allround' };
  let controlled = false;
  for (const [key, [min, max]] of Object.entries(SHARE_NUMBERS)) {
    if (!params.has(key)) continue;
    const raw = params.get(key);
    const value = raw === 'inget' ? null : Number(raw);
    if (value !== null && (!Number.isInteger(value) || value < min || value > max)) continue;
    advisor[key] = value;
    controlled = true;
  }
  if (['ja', 'nej'].includes(params.get('awd'))) { advisor.awd = params.get('awd') === 'ja' ? true : null; controlled = true; }
  if (params.has('kaross')) {
    const bodies = params.get('kaross') === 'alla' ? [] : params.get('kaross').split(',');
    if (bodies.every(body => BODY_TYPES.includes(body))) { advisor.body = [...new Set(bodies)]; controlled = true; }
  }
  const requirements = advisorCatalogRequirements(search);
  if (requirements) return { ...advisor, requirements };
  return prompt || controlled ? advisor : null;
}

const EMPTY_REQUIREMENTS = { budget_sek: null, min_wltp_range_km: null, min_tow_kg: null, awd_required: false, min_seats: null,
  min_boot_liters: null, min_dc_charge_kw: null, body_types: [], brand: null, model: null, need: 'allround', priority: 'balanced', unsupported: [] };
const foldedName = value => String(value || '').normalize('NFKD').replace(/\p{Diacritic}/gu, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();

// "Varför inte X?": for each catalogue model named in the question but not among the suggestions, say which
// requirement stops it, using the version that comes closest. Only verified catalogue values are quoted.
export function namedModelExplanations(cars, requirements, prompt, shownModelKeys = [], today) {
  const text = ` ${foldedName(prompt)} `;
  if (!text.trim() || !requirements) return [];
  const models = new Map();
  for (const car of cars) {
    const key = `${car.brand}|${car.canonicalModel || car.model}`;
    const canonical = car.canonicalModel || car.model;
    const shown = car.model.toLowerCase().startsWith(canonical.toLowerCase()) ? car.model.slice(0, canonical.length) : canonical;
    if (!models.has(key)) models.set(key, { key, name: `${car.brand} ${shown}`, cars: [] });
    models.get(key).cars.push(car);
  }
  const named = [...models.values()].filter(({ cars: [first] }) => {
    const model = foldedName(first.canonicalModel || first.model);
    return model.length >= 2 && (text.includes(` ${foldedName(first.brand)} ${model} `) || (model.length >= 3 && /[a-z]/.test(model) && text.includes(` ${model} `)));
  });
  const base = { ...EMPTY_REQUIREMENTS, ...requirements, brand: null, model: null };
  const checks = [
    ['budget_sek', 'budget', (car, target) => {
      const price = car.priceValidUntil && car.priceValidUntil < today ? null : car.price;
      return price == null ? 'saknar aktuellt verifierat pris' : `kostar ${metricText(price, 'kr')}, över din budget på ${metricText(target, 'kr')}`; }],
    ['min_wltp_range_km', 'range', (car, target) => car.rangeVerified == null ? 'saknar verifierad räckvidd' : `når ${car.rangeInterval || metricText(car.rangeVerified, 'km')} WLTP, ditt krav är ${metricText(target, 'km')}`],
    ['min_tow_kg', 'tow', (car, target) => car.towingVerified == null ? 'saknar verifierad dragvikt' : `har ${towText(car.towingVerified).toLowerCase()} dragvikt, ditt krav är ${metricText(target, 'kg')}`],
    ['min_seats', 'seats', (car, target) => car.seatsVerified == null ? 'saknar verifierat antal säten' : `har ${car.seatsVerified} säten, ditt krav är ${target}`],
    ['min_boot_liters', 'boot', (car, target) => car.cargoVerified == null ? 'saknar verifierad bagagevolym' : `har ${metricText(car.cargoVerified, 'liter')} bagage, ditt krav är ${metricText(target, 'liter')}`],
    ['min_dc_charge_kw', 'dc', (car, target) => car.dcVerified == null ? 'saknar verifierad DC-laddeffekt' : `laddar med upp till ${metricText(car.dcVerified, 'kW')}, ditt krav är ${metricText(target, 'kW')}`],
    ['awd_required', 'awd', car => car.drivetrain === 'Ej verifierad' ? 'saknar verifierad drivlina' : 'har inte fyrhjulsdrift'],
    ['body_types', 'body', car => car.body === 'Elbil' ? 'saknar verifierad kaross' : `är en ${car.body.toLowerCase()}`],
  ].filter(([field]) => field === 'awd_required' ? base.awd_required === true : field === 'body_types' ? base.body_types.length > 0 : field === 'budget_sek' ? base.budget_sek !== null : base[field] > 0);
  return named.filter(model => !shownModelKeys.includes(model.key)).slice(0, 3).map(model => {
    const passing = model.cars.filter(car => advisorVariantMatches(car.publicVariant, base, today));
    if (passing.length) return { key: model.key, name: model.name, car: passing[0], fits: true, text: `${model.name} klarar dina krav men rankades lägre än förslagen.` };
    const blocked = model.cars.map(car => ({ car, reasons: checks.filter(([field]) => !advisorVariantMatches(car.publicVariant, { ...EMPTY_REQUIREMENTS, [field]: base[field] }, today))
      .map(([field, , describe]) => describe(car, base[field])) }))
      .sort((a, b) => a.reasons.length - b.reasons.length)[0];
    const version = model.cars.length > 1 ? ' Närmast kommer versionen ' + blocked.car.model + ', som' : ' Den';
    return { key: model.key, name: model.name, car: blocked.car, fits: false,
      text: blocked.reasons.length ? `${model.name} är inte med.${version} ${blocked.reasons.slice(0, 2).join(' och ')}.` : `${model.name} är inte med, eftersom kraven tillsammans inte kan bekräftas med uppgifterna som finns.` };
  });
}
