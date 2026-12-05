const PUBLIC_STATUSES = new Set(['published', 'published_reviewed']);
export const NEEDS = ['allround', 'familj', 'pendling', 'langresa', 'vinter', 'dragkrok', 'budget'];
export const PRIORITIES = ['balanced', 'value', 'range', 'charging', 'practicality'];
export const UNSUPPORTED = ['body_type', 'equipment', 'real_world_range', 'charging_curve', 'leasing', 'availability', 'other'];
const UNSUPPORTED_LABELS = {
  body_type: 'karosstyp', equipment: 'utrustning och praktisk passform',
  real_world_range: 'verklig r\u00e4ckvidd i dina k\u00f6rf\u00f6rh\u00e5llanden',
  charging_curve: 'laddkurva och laddtid', leasing: 'leasingvillkor', availability: 'aktuell leveranstid', other: '\u00f6vriga s\u00e4rskilda \u00f6nskem\u00e5l',
};
export const BODY_TYPES = ['SUV', 'Crossover', 'Halvkombi', 'Kombi', 'Sedan', 'Fastback', 'Coupé', 'Minibuss'];
export const REQUIREMENT_FIELDS = ['budget_sek', 'min_wltp_range_km', 'min_tow_kg', 'awd_required', 'min_seats', 'min_boot_liters', 'min_dc_charge_kw', 'body_types', 'exclude', 'brand', 'model', 'need', 'priority', 'unsupported'];
// Added 2026-12-05; links and AI answers from before then have no body_types or exclude field.
const OPTIONAL_FIELDS = new Set(['body_types', 'exclude']);
const LIMITS = { budget_sek: 3000000, min_wltp_range_km: 1200, min_tow_kg: 4000, min_seats: 9, min_boot_liters: 2000, min_dc_charge_kw: 600 };
const folded = (value) => String(value || '').normalize('NFKD').replace(/\p{Diacritic}/gu, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
const number = (value) => value === null || value === undefined || value === '' || typeof value === 'boolean' ? null : Number.isFinite(Number(value)) ? Number(value) : null;
const text = (value, max) => String(value || '').replace(/\s+/g, ' ').trim().slice(0, max);
const grouped = (value) => new Intl.NumberFormat('sv-SE').format(value);
const money = (value) => grouped(value) + ' kr';
// Owner decision 2026-12-04: a margin is narrow below 0.5 % of the budget, 5 % of the range requirement or 10 % of the towing requirement.
// Per mille, so that the comparison stays exact: 5 = 0.5 %, 50 = 5 %, 100 = 10 %.
export const MARGIN_THRESHOLDS = { price: 5, range: 50, tow: 100 };
export const isNarrowMargin = (key, delta, target) => target > 0 && delta >= 0 && delta * 1000 < target * MARGIN_THRESHOLDS[key];

export function isPublicVariant(row) {
  if (!row || !PUBLIC_STATUSES.has(row.validation_status) || typeof row.source_hash !== 'string' || !row.source_hash.trim()) return false;
  if (![row.brand, row.model, row.variant_name].every((value) => typeof value === 'string' && value.trim())) return false;
  try {
    const source = new URL(row.source_url);
    return source.protocol === 'https:' && !source.username && !source.password;
  } catch { return false; }
}

export function normalizeRequirements(raw, request = {}) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw) || Object.keys(raw).some((key) => !REQUIREMENT_FIELDS.includes(key)) || REQUIREMENT_FIELDS.some((key) => !OPTIONAL_FIELDS.has(key) && !Object.hasOwn(raw, key))) throw new Error('Invalid requirements fields.');
  const bodies = raw.body_types ?? [];
  if (!Array.isArray(bodies) || bodies.length > BODY_TYPES.length || bodies.some((value) => !BODY_TYPES.includes(value))) throw new Error('Invalid body type requirement.');
  const exclude = raw.exclude ?? [];
  if (!Array.isArray(exclude) || exclude.length > 5 || exclude.some((value) => typeof value !== 'string' || !value.trim() || value.length > 40)) throw new Error('Invalid exclusion.');
  const requestBodies = request.explicit_controls?.body === true && Array.isArray(request.body) && request.body.length <= BODY_TYPES.length && request.body.every((value) => BODY_TYPES.includes(value)) ? request.body : null;
  for (const [key, max] of Object.entries(LIMITS)) {
    const value = raw[key];
    if (value !== null && (typeof value !== 'number' || !Number.isFinite(value) || value < 0 || value > max || (key === 'min_seats' && (!Number.isInteger(value) || value < 1)))) throw new Error('Invalid numeric requirement.');
  }
  if (typeof raw.awd_required !== 'boolean' || !NEEDS.includes(raw.need) || !PRIORITIES.includes(raw.priority)) throw new Error('Invalid requirement type.');
  if (!Array.isArray(raw.unsupported) || raw.unsupported.length > 3 || raw.unsupported.some((value) => !UNSUPPORTED.includes(value))) throw new Error('Invalid unsupported requirements.');
  for (const key of ['brand', 'model']) if (raw[key] !== null && (typeof raw[key] !== 'string' || !raw[key].trim() || raw[key].length > 80)) throw new Error('Invalid vehicle name requirement.');
  const formNumber = (key, interpreted, max) => {
    if (request.explicit_controls?.[key] !== true && interpreted !== null) return interpreted;
    const n = request.explicit_controls?.[key] === false ? null : number(request[key]);
    return n !== null && n >= 0 && n <= max ? n : null;
  };
  const optionalControl = (key, value, min, max) =>
    request.explicit_controls?.[key] === true && (value === null || (Number.isInteger(value) && value >= min && value <= max));
  return {
    ...raw,
    budget_sek: formNumber('budget', raw.budget_sek, LIMITS.budget_sek),
    min_wltp_range_km: formNumber('range', raw.min_wltp_range_km, LIMITS.min_wltp_range_km),
    min_tow_kg: optionalControl('tow', request.tow, 0, LIMITS.min_tow_kg) ? request.tow : raw.min_tow_kg,
    min_seats: optionalControl('seats', request.seats, 1, LIMITS.min_seats) ? request.seats : raw.min_seats,
    min_boot_liters: optionalControl('boot', request.boot, 0, LIMITS.min_boot_liters) ? request.boot : raw.min_boot_liters,
    awd_required: request.explicit_controls?.awd === true ? request.awd === true : raw.awd_required,
    body_types: [...new Set(requestBodies ?? bodies)],
    exclude: [...new Set(exclude.map((value) => text(value, 40)))],
    brand: raw.brand === null ? null : text(raw.brand, 80),
    model: raw.model === null ? null : text(raw.model, 80),
    unsupported: [...new Set(raw.unsupported)],
  };
}

export function ruleRequirements(request = {}) {
  const prompt = String(request.prompt || '').normalize('NFKD').replace(/\p{Diacritic}/gu, '').toLowerCase().replace(/[\u00a0\u202f]/g, ' ');
  const numeric = (match, multiplier = 1) => match ? Number(match[1].replace(/\s/g, '').replace(',', '.')) * multiplier : null;
  const budget = prompt.match(/(?<![-\d])(\d[\d ]*(?:[.,]\d+)?)\s*(?:(mkr|tkr)\b|(miljoner?|tusen|k)?\s*(?:kr\b|kronor\b|sek\b))/);
  const budgetUnit = budget?.[2] || budget?.[3] || '';
  const range = prompt.match(/(?:minst|minimum|minsta|klara|rackvidd(?: pa)?)[ :]*(\d[\d ]*(?:[.,]\d+)?)\s*(km|mil)\b/);
  const noTow = /(?:inte|ingen|inget|utan|ej)[^.!?]{0,25}(?:dragkrok|dragvikt|slap)/.test(prompt);
  const tow = !noTow && /drag|husvagn|slap/.test(prompt) ? prompt.match(/(\d[\d ]*(?:[.,]\d+)?)\s*(kg|ton)\b/) : null;
  const noAwd = /(?:inte|ingen|inget|utan|ej)[^.!?]{0,25}(?:fyrhjulsdrift|awd|4wd)|(?:fyrhjulsdrift|awd|4wd)[^.!?]{0,20}(?:inte|ej)[^.!?]{0,15}(?:krav|nodvandig)/.test(prompt);
  const need = /familj|barn/.test(prompt) ? 'familj' : /husvagn|dragkrok|slap/.test(prompt) && !noTow ? 'dragkrok' : /fjall|vinter/.test(prompt) ? 'vinter' : /langres/.test(prompt) ? 'langresa' : /budget|billig|prisvard/.test(prompt) ? 'budget' : NEEDS.includes(request.need) ? request.need : request.need === 'langresor' ? 'langresa' : 'allround';
  return normalizeRequirements({
    budget_sek: numeric(budget, /mkr|miljon/.test(budgetUnit) ? 1e6 : /tkr|tusen|k/.test(budgetUnit) ? 1000 : 1),
    min_wltp_range_km: numeric(range, range?.[2] === 'mil' ? 10 : 1), min_tow_kg: tow ? numeric(tow, tow[2] === 'ton' ? 1000 : 1) : !noTow && /dragkrok|dragvikt|husvagn|slap/.test(prompt) ? 1 : null,
    awd_required: !noAwd && /fyrhjulsdrift|\bawd\b|\b4wd\b/.test(prompt),
    min_seats: numeric(prompt.match(/(?:minst\s*)?(\d)\s*(?:sittplatser|saten|platser)\b/)),
    min_boot_liters: numeric(prompt.match(/(?:minst\s*)?(\d[\d ]*)\s*liter\b/)),
    min_dc_charge_kw: numeric(prompt.match(/(?:minst\s*)?(\d[\d ]*)\s*kw\b/)),
    body_types: ruleBodyTypes(prompt), exclude: [],
    brand: null, model: null, need,
    priority: /snabb.*ladd|dc.ladd/.test(prompt) ? 'charging' : /pengarna|prisvard|billig/.test(prompt) ? 'value' : /lang.*rackvidd/.test(prompt) ? 'range' : need === 'familj' ? 'practicality' : 'balanced',
    unsupported: [],
  }, request);
}

export function isAwdDrivetrain(value) {
  return awd({ drivetrain: value }) === true;
}

const BODY_WORDS = [['halvkombi', 'Halvkombi'], ['kombi', 'Kombi'], ['suv', 'SUV'], ['crossover', 'Crossover'], ['sedan', 'Sedan'], ['fastback', 'Fastback'], ['coupe', 'Coupé'], ['minibuss', 'Minibuss']];
function ruleBodyTypes(prompt) {
  return BODY_WORDS.flatMap(([word, body]) => {
    const match = new RegExp(`(^|[^a-z])${word}(?![a-z])`).exec(prompt);
    if (!match || /(?:inte|ingen|inget|utan|ej)\s+(?:en\s+|n[a]gon\s+)?$/.test(prompt.slice(Math.max(0, match.index - 20), match.index + match[1].length))) return [];
    return [body];
  });
}

function awd(row) {
  const value = folded(row.drivetrain);
  if (/\b(awd|4wd|4x4|quattro|4matic|xdrive)\b|fyrhjul/.test(value)) return true;
  if (/\b(rwd|fwd)\b|bakhjul|framhjul/.test(value)) return false;
  return null;
}

export function currentPrice(row, asOf) {
  if (['list_price', 'campaign_price', 'dealer_offer'].includes(row.price_type) && /^\d{4}-\d{2}-\d{2}$/.test(row.price_valid_until || '') && row.price_valid_until < asOf) return null;
  return number(row.price_sek);
}

function nameMatches(value, expected) {
  if (!expected) return true;
  const haystack = folded(value).replace(/ /g, '');
  return haystack.includes(folded(expected).replace(/ /g, ''));
}

function rangeNeedsConfiguration(row, target, qualifications = specQualifications(row)) {
  const maximum = number(row.wltp_range_km);
  const minimum = number(row.wltp_range_min_km ?? qualifications.rangeMinimum);
  return target > 0 && minimum !== null && maximum !== null && target > minimum && target <= maximum;
}

export function isExcluded(row, exclude = []) {
  const name = folded(`${row.brand} ${row.model}`).replace(/ /g, '');
  const brand = folded(row.brand).replace(/ /g, '');
  return exclude.some((value) => { const wanted = folded(value).replace(/ /g, ''); return wanted && (wanted === brand || name.includes(wanted)); });
}

function evaluate(row, r, asOf) {
  if (!nameMatches(row.brand, r.brand) || !nameMatches(row.model, r.model) || isExcluded(row, r.exclude)) return 'no';
  const qualifications = specQualifications(row);
  const wltpMax = number(row.wltp_range_km);
  const choiceDependent = rangeNeedsConfiguration(row, r.min_wltp_range_km, qualifications);
  const tests = [
    [r.budget_sek, currentPrice(row, asOf), (v, target) => v <= target],
    [r.min_wltp_range_km, row.wltp_range_is_target || qualifications.rangeIsTarget || choiceDependent ? null : wltpMax, (v, target) => v >= target],
    [r.min_tow_kg, number(row.tow_kg), (v, target) => v >= target],
    [r.min_seats, number(row.seats), (v, target) => v >= target],
    [r.min_boot_liters, number(row.boot_liters), (v, target) => v >= target],
    [r.min_dc_charge_kw, number(row.dc_charge_kw), (v, target) => v >= target],
  ].filter(([target], index) => target !== null && (index === 0 || target > 0));
  const bodyWanted = r.body_types?.length > 0;
  if (tests.some(([target, value, passes]) => value !== null && !passes(value, target)) || (r.awd_required && awd(row) === false) || (bodyWanted && row.body_type && !r.body_types.includes(row.body_type))) return 'no';
  if (r.budget_sek !== null && row.price_type === MANUFACTURER_FROM_PRICE) return 'unknown';
  if (tests.some(([, value]) => value === null) || (r.awd_required && awd(row) === null) || (bodyWanted && !row.body_type)) return 'unknown';
  return 'yes';
}

// A car that only just meets a requirement is a weak lead choice. Rank cars with fewer narrow margins first.
export function narrowMargins(row, r, asOf) {
  const price = row.price_type === MANUFACTURER_FROM_PRICE ? null : currentPrice(row, asOf);
  const range = row.wltp_range_is_target || specQualifications(row).rangeIsTarget ? null : number(row.wltp_range_km);
  const tow = number(row.tow_kg);
  return [['price', price, r.budget_sek], ['range', range, r.min_wltp_range_km], ['tow', tow, r.min_tow_kg]]
    .filter(([key, value, target]) => value !== null && isNarrowMargin(key, key === 'price' ? target - value : value - target, target)).length;
}

function score(row, r, asOf) {
  const range = number(row.wltp_range_km) ?? 0;
  const price = currentPrice(row, asOf);
  const dc = number(row.dc_charge_kw) ?? 0;
  const boot = number(row.boot_liters) ?? 0;
  let value = 50 + Math.min(20, range / Math.max(r.min_wltp_range_km || 450, 1) * 12);
  if (price > 0) value += Math.min(15, (r.budget_sek || 700000) / price * 8);
  if (r.priority === 'value') value += price > 0 ? Math.min(15, range / (price / 100000) / 10) : 0;
  else if (r.priority === 'range') value += Math.min(15, range / 50);
  else if (r.priority === 'charging') value += Math.min(15, dc / 20);
  else if (r.priority === 'practicality' || r.need === 'familj') value += Math.min(15, boot / 40);
  else value += Math.min(8, dc / 40) + Math.min(7, boot / 80);
  if (r.need === 'vinter' && awd(row) === true) value += 5;
  return Math.min(100, Math.max(0, Math.round(value)));
}

export function advisorVariantMatches(row, requirements, asOf = new Date().toISOString().slice(0, 10)) {
  return isPublicVariant(row) && evaluate(row, requirements, asOf) === 'yes';
}

export function distinctAdvisorModels(items, vehicle = item => item) {
  const models = new Set();
  return items.filter(item => {
    const { brand, model, canonicalModel } = vehicle(item);
    const key = (brand + '|' + (canonicalModel || model)).toLowerCase();
    if (models.size === 3 || models.has(key)) return false;
    models.add(key);
    return true;
  });
}

const carName = (row) => `${row.brand} ${row.model}`;
export const comparableRange = (row) => row.wltp_range_is_target || specQualifications(row).rangeIsTarget || specQualifications(row).rangeMinimum !== null ? null : number(row.wltp_range_km);

// What this car gives up against the other suggestions, in the verified figures that matter for the question.
// Prices are compared only between ordinary list prices; campaign and dealer prices are not like for like.
export function relativeTradeoffs(row, others, r, asOf) {
  const lines = [];
  const worst = (value, pick, minGap) => {
    if (value === null) return null;
    let best = null;
    for (const other of others) {
      const theirs = pick(other);
      if (theirs !== null && theirs - value >= minGap && (!best || theirs > best.value)) best = { other, value: theirs };
    }
    return best;
  };
  const range = worst(comparableRange(row), comparableRange, 30);
  if (range) lines.push(`${grouped(range.value - comparableRange(row))} km kortare WLTP-r\u00e4ckvidd \u00e4n ${carName(range.other)}.`);
  const listPrice = (item) => item.price_type === 'list_price' ? currentPrice(item, asOf) : null;
  const mine = listPrice(row);
  if (mine !== null) {
    const cheaper = others.map((other) => [other, listPrice(other)]).filter(([, value]) => value !== null && mine - value >= 10000).sort((a, b) => a[1] - b[1])[0];
    if (cheaper) lines.push(`${money(mine - cheaper[1])} dyrare i listpris \u00e4n ${carName(cheaper[0])}.`);
  }
  if (r.need === 'familj' || r.priority === 'practicality' || r.min_boot_liters > 0) {
    const boot = worst(number(row.boot_liters), (item) => number(item.boot_liters), 50);
    if (boot) lines.push(`${grouped(boot.value - number(row.boot_liters))} liter mindre bagage \u00e4n ${carName(boot.other)}.`);
  }
  if (r.min_tow_kg > 0 || r.need === 'dragkrok') {
    const tow = worst(number(row.tow_kg), (item) => number(item.tow_kg), 200);
    if (tow) lines.push(`${grouped(tow.value - number(row.tow_kg))} kg l\u00e4gre dragvikt \u00e4n ${carName(tow.other)}.`);
  }
  if (r.priority === 'charging' || r.need === 'langresa' || r.min_dc_charge_kw > 0) {
    const dc = worst(number(row.dc_charge_kw), (item) => number(item.dc_charge_kw), 20);
    if (dc) lines.push(`${grouped(dc.value - number(row.dc_charge_kw))} kW l\u00e4gre maximal DC-laddeffekt \u00e4n ${carName(dc.other)}.`);
  }
  return lines.slice(0, 2);
}

function recommendation(row, r, asOf, others = []) {
  const reasons = [];
  const tradeoffs = [];
  const price = currentPrice(row, asOf);
  if (price !== null) {
    const label = priceTypeLabel(row.price_type) || 'Prisuppgift';
    reasons.push(`${label}: ${money(price)}${r.budget_sek !== null ? ', inom din budget' : ''}.`);
  } else tradeoffs.push('Ett aktuellt svenskt pris kan inte verifieras.');
  const rangeText = row.wltp_range_interval || (specQualifications(row).rangeMinimum !== null && specQualifications(row).rangeInterval) || grouped(row.wltp_range_km) + ' km';
  if (number(row.wltp_range_km) !== null) reasons.push(`${rangeText} WLTP${r.min_wltp_range_km > 0 ? ` mot ditt krav p\u00e5 ${grouped(r.min_wltp_range_km)} km` : ''}.`);
  if (r.min_tow_kg > 0) reasons.push(`Verifierad dragvikt: ${grouped(row.tow_kg)} kg.`);
  if (r.min_boot_liters > 0 && number(row.boot_liters) !== null) reasons.push(`Bagage: ${grouped(row.boot_liters)} liter mot ditt krav p\u00e5 ${grouped(r.min_boot_liters)} liter.`);
  else if (r.awd_required) reasons.push('Fyrhjulsdrift anges i bilens verifierade uppgifter.');
  else if (r.priority === 'charging' && number(row.dc_charge_kw) !== null) reasons.push(`DC-laddning: upp till ${grouped(row.dc_charge_kw)} kW.`);
  else if (r.need === 'familj' && number(row.boot_liters) !== null) reasons.push(`Bagage: ${grouped(row.boot_liters)} liter. Kontrollera att barnvagnen f\u00e5r plats.`);
  tradeoffs.push(...relativeTradeoffs(row, others, r, asOf));
  if (r.body_types?.length && row.body_type) reasons.push(`Kaross: ${row.body_type}.`);
  if (r.need === 'familj' && number(row.boot_liters) === null) tradeoffs.push('Bagagevolym saknas i de verifierade uppgifterna.');
  if (r.priority === 'charging' && number(row.dc_charge_kw) === null) tradeoffs.push('DC-laddning saknas i de verifierade uppgifterna.');
  if (['campaign_price', 'dealer_offer'].includes(row.price_type)) tradeoffs.push(row.price_valid_until ? `Erbjudandet anges g\u00e4lla till ${row.price_valid_until}. Kontrollera villkoren.` : 'Kontrollera erbjudandets giltighet och villkor.');
  if (row.available_confirmed !== true) tradeoffs.push('Aktuell tillg\u00e4nglighet \u00e4r inte separat bekr\u00e4ftad.');
  if (!tradeoffs.length) tradeoffs.push('Kontrollera utrustning och aktuella villkor i originalk\u00e4llan.');
  return { id: row.id, brand: row.brand, model: row.model, variant_name: row.variant_name,
    match_score: score(row, r, asOf), reasons: reasons.slice(0, 3), tradeoffs: tradeoffs.slice(0, 3), source_url: row.source_url };
}

export function matchAdvisorVariants(variants, requirements, { mode = 'deterministic_fallback', interpretation = 'rules', asOf = new Date().toISOString().slice(0, 10) } = {}) {
  const r = normalizeRequirements(requirements);
  const eligible = [];
  let unknown = 0;
  let configurationUncertain = false;
  let fromPriceUncertain = false;
  for (const row of variants.filter(isPublicVariant)) {
    const match = evaluate(row, r, asOf);
    if (match === 'yes') eligible.push(row);
    else if (match === 'unknown') {
      unknown++;
      configurationUncertain ||= rangeNeedsConfiguration(row, r.min_wltp_range_km);
      fromPriceUncertain ||= r.budget_sek !== null && row.price_type === MANUFACTURER_FROM_PRICE;
    }
  }
  eligible.sort((a, b) => narrowMargins(a, r, asOf) - narrowMargins(b, r, asOf) || score(b, r, asOf) - score(a, r, asOf) || String(a.variant_key || a.id).localeCompare(String(b.variant_key || b.id), 'sv-SE'));
  const chosen = distinctAdvisorModels(eligible);
  const shortlist = chosen.map((row) => recommendation(row, r, asOf, chosen.filter((other) => other !== row)));
  const notes = [unknown ? 'Vissa bilar saknar verifierade uppgifter f\u00f6r dina krav och har inte tagits med.' : '',
    configurationUncertain ? 'F\u00f6r vissa bilar ligger ditt r\u00e4ckviddskrav inom WLTP-intervallet. Exakt konfiguration beh\u00f6ver kontrolleras.' : '',
    fromPriceUncertain ? 'Ett fr\u00e5npris bekr\u00e4ftar inte slutpriset.' : '',
    r.unsupported.length ? `Kan inte kontrolleras: ${r.unsupported.map((key) => UNSUPPORTED_LABELS[key]).join('; ')}.` : ''].filter(Boolean).join(' ').slice(0, 360);
  return {
    mode, interpretation_method: interpretation, recommendation_method: 'database_rules',
    interpreted_requirements: { ...r, notes },
    summary: shortlist.length ? `${eligible.length} varianter uppfyller de krav som kan kontrolleras. H\u00e4r \u00e4r ${shortlist.length === 1 ? 'f\u00f6rslaget' : 'f\u00f6rslagen'} utifr\u00e5n din prioritering.` : 'Ingen bil kan bekr\u00e4ftas uppfylla dina krav med uppgifterna som finns. Prova att justera budget eller andra krav.',
    matching_count: eligible.length, excluded_unknown_count: unknown, shortlist,
  };
}

export function ruleAdvice(variants, request = {}, { mode = 'deterministic_fallback' } = {}) {
  try {
    return matchAdvisorVariants(variants, ruleRequirements(request), { mode, interpretation: String(request.prompt || '').trim() ? 'rules' : 'form' });
  } catch {
    const result = matchAdvisorVariants([], ruleRequirements({ budget: request.budget, range: request.range, need: request.need }), { mode, interpretation: 'unresolved' });
    return { ...result, summary: 'Dina krav kunde inte tolkas s\u00e4kert. F\u00f6rtydliga belopp och enheter eller anv\u00e4nd reglagen. Inga bilf\u00f6rslag visas innan kraven kan kontrolleras.' };
  }
}
import { specQualifications } from './spec-qualifications.js';
import { MANUFACTURER_FROM_PRICE, priceTypeLabel } from './price-evidence.js';
