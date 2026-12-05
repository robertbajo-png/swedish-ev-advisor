import { ASK_OPTIONS } from './advisor-ask.js';
import { comparableRange, currentPrice, isPublicVariant, matchAdvisorVariants, normalizeRequirements, ruleRequirements, REQUIREMENT_FIELDS } from './advisor-matching.js';

// Follow-up questions and counter-questions. The AI only picks an adjustment or a question kind;
// every threshold comes from the previous answer's canonical cars, and every question and option is fixed text.
export const ADJUSTMENTS = ['none', 'cheaper', 'longer_range', 'bigger_boot', 'more_tow', 'faster_charging'];
export const ASK_KINDS = ['none', ...Object.keys(ASK_OPTIONS)];
export { ASK_OPTIONS };
const ADJUSTMENT_TEXT = {
  cheaper: 'billigare än förra förslagen', longer_range: 'längre räckvidd än förra förslagen', bigger_boot: 'större bagage än förra förslagen',
  more_tow: 'högre dragvikt än förra förslagen', faster_charging: 'snabbare DC-laddning än förra förslagen',
};

const folded = (value) => String(value || '').normalize('NFKD').replace(/\p{Diacritic}/gu, '').toLowerCase().replace(/[  ]/g, ' ').trim();
const number = (value) => value === null || value === undefined || value === '' ? null : Number.isFinite(Number(value)) ? Number(value) : null;

export function normalizePrevious(raw) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  try {
    const requirements = normalizeRequirements(Object.fromEntries(Object.entries(raw.requirements || {}).filter(([key]) => REQUIREMENT_FIELDS.includes(key))));
    const shortlist = Array.isArray(raw.shortlist) ? raw.shortlist.filter((id) => typeof id === 'string' && id.length <= 200).slice(0, 3) : [];
    return { requirements, shortlist };
  } catch { return null; }
}

// Thresholds that make the next answer differ from the previous one, from the same canonical rows.
export function applyAdjustment(requirements, adjustment, previousRows, asOf = new Date().toISOString().slice(0, 10)) {
  const values = (pick) => previousRows.map(pick).filter((value) => value !== null && value > 0);
  const r = { ...requirements };
  if (adjustment === 'cheaper') {
    const prices = values((row) => currentPrice(row, asOf));
    if (!prices.length) return { requirements: r, applied: false };
    // A round amount just below the cheapest previous suggestion.
    r.budget_sek = Math.max(0, Math.floor((Math.min(...prices) - 1) / 1000) * 1000);
  } else if (adjustment === 'longer_range') {
    const ranges = values(comparableRange);
    if (!ranges.length) return { requirements: r, applied: false };
    r.min_wltp_range_km = Math.min(1200, Math.max(...ranges) + 1);
  } else if (adjustment === 'bigger_boot') {
    const boots = values((row) => number(row.boot_liters));
    if (!boots.length) return { requirements: r, applied: false };
    r.min_boot_liters = Math.min(2000, Math.max(...boots) + 1);
  } else if (adjustment === 'more_tow') {
    const tows = values((row) => number(row.tow_kg));
    if (!tows.length) return { requirements: r, applied: false };
    r.min_tow_kg = Math.min(4000, Math.max(...tows) + 1);
  } else if (adjustment === 'faster_charging') {
    const dc = values((row) => number(row.dc_charge_kw));
    if (!dc.length) return { requirements: r, applied: false };
    r.min_dc_charge_kw = Math.min(600, Math.max(...dc) + 1);
  } else return { requirements: r, applied: false };
  return { requirements: r, applied: true };
}

const FOLLOW_UP_START = /^(men|och|aven|ocksa|utan|ta bort|hellre|helst|samma|fast|om vi|vad sager du om|nagon|nagot|annars)\b/;
const ADJUSTMENT_WORDS = [
  ['cheaper', /billigare|lagre pris|mindre pengar|sankt budget/],
  ['longer_range', /langre rackvidd|langre|kommer langre|nar langre/],
  ['bigger_boot', /storre bagage|mer bagage|storre bagageutrymme|mer plats|storre/],
  ['more_tow', /drar mer|tyngre slap|hogre dragvikt|mer dragvikt/],
  ['faster_charging', /snabbare ladd|laddar snabbare/],
];

export function ruleFollowUp(prompt, variants = []) {
  const text = folded(prompt).replace(/[?!.]+$/, '');
  const adjustment = ADJUSTMENT_WORDS.find(([, pattern]) => pattern.test(text))?.[0] || 'none';
  const exclude = [];
  const removal = text.match(/(?:ta bort|utom|inte|ingen|utan)\s+(.{2,40})$/)?.[1] || '';
  if (removal) {
    for (const row of variants) {
      for (const name of [row.brand, `${row.brand} ${row.model.split(' ')[0]}`, row.model.split(' ')[0]]) {
        const wanted = folded(name);
        if (wanted.length >= 2 && new RegExp(`(^|[^a-z0-9])${wanted.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}($|[^a-z0-9])`).test(removal) && !exclude.includes(name)) exclude.push(name);
      }
    }
  }
  const continues = FOLLOW_UP_START.test(text) || Boolean((adjustment !== 'none' || exclude.length) && text.length <= 60);
  return { continues, adjustment, exclude: [...new Set(exclude)].slice(0, 5) };
}

// One counter-question when an important number is missing. Fixed questions only.
export function ruleAsk(requirements, prompt) {
  const text = folded(prompt);
  if (requirements.min_tow_kg === 1) return 'tow_weight';
  if (requirements.budget_sek === null && !requirements.brand && !requirements.model && text.length > 0) return 'budget';
  if (requirements.min_seats === null && /(tre|fyra|fem|3|4|5) barn|stor familj|barnstolar|sju|7 sits/.test(text)) return 'seats';
  return 'none';
}

const mergeRequirements = (previous, current) => {
  const merged = { ...previous };
  for (const key of ['budget_sek', 'min_wltp_range_km', 'min_tow_kg', 'min_seats', 'min_boot_liters', 'min_dc_charge_kw', 'brand', 'model']) if (current[key] !== null && current[key] !== undefined) merged[key] = current[key];
  if (current.awd_required) merged.awd_required = true;
  if (current.body_types?.length) merged.body_types = current.body_types;
  merged.exclude = [...new Set([...(previous.exclude || []), ...(current.exclude || [])])].slice(0, 5);
  if (current.need !== 'allround') merged.need = current.need;
  if (current.priority !== 'balanced') merged.priority = current.priority;
  merged.unsupported = current.unsupported || [];
  return merged;
};

// Shared by the AI route and the rule fallback: settle follow-up context, adjustment and question, then match.
export const variantKeyOf = (row) => row.variant_key || `${row.brand}|${row.model}|${row.variant_name}`;

// complete: the AI returns the whole updated requirement set for a follow-up; rules only return what the new text says.
export function conversationAdvice(variants, request, interpreted, { continues, adjustment = 'none', ask = 'none', complete = false, mode, interpretation, asOf = new Date().toISOString().slice(0, 10) }) {
  const previous = normalizePrevious(request.previous);
  const followUp = Boolean(previous && continues);
  let requirements = followUp && !complete ? mergeRequirements(previous.requirements, interpreted) : interpreted;
  let adjusted = null;
  if (followUp && adjustment !== 'none') {
    const rows = variants.filter((row) => isPublicVariant(row) && previous.shortlist.includes(variantKeyOf(row)));
    const result = applyAdjustment(requirements, adjustment, rows, asOf);
    requirements = result.requirements;
    adjusted = result.applied ? adjustment : null;
  }
  requirements = normalizeRequirements(Object.fromEntries(REQUIREMENT_FIELDS.map((key) => [key, requirements[key] ?? (key === 'body_types' || key === 'exclude' || key === 'unsupported' ? [] : key === 'awd_required' ? false : null)])), request);
  const result = matchAdvisorVariants(variants, requirements, { mode, interpretation, asOf });
  const settledAsk = ASK_KINDS.includes(ask) && ask !== 'none' && !(ask === 'tow_weight' && requirements.min_tow_kg > 1) && !(ask === 'budget' && requirements.budget_sek !== null)
    && !(ask === 'seats' && requirements.min_seats !== null) && !(ask === 'trip_range' && requirements.min_wltp_range_km !== null) ? ask : 'none';
  return { ...result, follow_up: followUp, adjustment: adjusted, adjustment_text: adjusted ? ADJUSTMENT_TEXT[adjusted] : null, ask: settledAsk };
}

export function ruleConversationAdvice(variants, request = {}, { mode = 'deterministic_fallback' } = {}) {
  const prompt = String(request.prompt || '');
  try {
    const interpreted = ruleRequirements(request);
    const follow = ruleFollowUp(prompt, variants.filter(isPublicVariant));
    interpreted.exclude = follow.exclude;
    return conversationAdvice(variants, request, interpreted, { continues: follow.continues, adjustment: follow.adjustment, ask: ruleAsk(interpreted, prompt),
      mode, interpretation: prompt.trim() ? 'rules' : 'form' });
  } catch {
    const result = matchAdvisorVariants([], ruleRequirements({ budget: request.budget, range: request.range, need: request.need }), { mode, interpretation: 'unresolved' });
    return { ...result, follow_up: false, adjustment: null, ask: 'none', summary: 'Dina krav kunde inte tolkas säkert. Förtydliga belopp och enheter eller använd reglagen. Inga bilförslag visas innan kraven kan kontrolleras.' };
  }
}
