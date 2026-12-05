import { MANUFACTURER_FROM_PRICE } from './price-evidence.js';
import { advisorVariantMatches, normalizeRequirements, REQUIREMENT_FIELDS } from './advisor-matching.js';
import { vehiclePriceLabel } from './vehicle-catalog.js';

const number = new Intl.NumberFormat('sv-SE');
export const advisorControls = advisor => Object.fromEntries(['budget','range','tow','seats'].map(key => [key,Object.hasOwn(advisor,key)]));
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

export const marginThresholds = { price: 0.005, range: 0.05, tow: 0.10 };

export function requirementMargin(key, value, target) {
  if (!Number.isFinite(value) || !Number.isFinite(target) || target <= 0 || !Object.hasOwn(marginThresholds, key)) return null;
  const delta = key === 'price' ? target - value : value - target;
  const unit = { price: 'kr', range: 'km', tow: 'kg' }[key];
  const narrow = delta >= 0 && delta * 1000 < target * Math.round(marginThresholds[key] * 1000);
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
