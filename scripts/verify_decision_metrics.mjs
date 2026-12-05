import assert from 'node:assert/strict';
import { decisionMetricsFor } from '../src/decision-metrics.js';
const now = new Date('2026-11-13T12:00:00Z');
const car = { price: 449500, priceType: 'campaign_price', priceValidUntil: '2026-12-15', rangeVerified: 444 };
for (const [priceType, name] of [['campaign_price', 'Kampanjpris'], ['list_price', 'Cirkapris'], ['dealer_offer', 'Återförsäljarerbjudande']]) {
  const metrics = decisionMetricsFor({ ...car, priceType }, [car, { rangeVerified: 556 }], now);
  assert.equal(metrics[0].value, '98,8 km');
  assert.equal(metrics[1].value, '1 012 kr/km');
  assert.equal(metrics[2].value, '-56 km');
  assert(metrics.slice(0, 2).every(metric => metric.note.startsWith(name + ', giltigt till 2026-12-15')));
  assert(metrics[1].note.endsWith('Inte körkostnad.'));
}
for (const patch of [{ price: null }, { price: 0 }, { price: NaN }, { priceType: null }, { rangeVerified: null }])
  assert(decisionMetricsFor({ ...car, ...patch }, [], now).slice(0, 2).every(metric => metric.value === 'Uppgift saknas'));
// A passed date keeps the metric and says when the offer was stated to end.
assert.notEqual(decisionMetricsFor({ ...car, priceValidUntil: '2026-11-12' }, [], now)[0].value, 'Uppgift saknas');
assert.match(decisionMetricsFor({ ...car, priceValidUntil: '2026-11-12' }, [], now)[0].note, /angavs gälla till 2026-11-12/);
assert.notEqual(decisionMetricsFor({ ...car, priceValidUntil: '2026-11-13' }, [], now)[0].value, 'Uppgift saknas');
const targetMetrics = decisionMetricsFor({ ...car, rangeIsTarget: true }, [car, { rangeVerified: 556 }, { rangeVerified: 1200, rangeIsTarget: true }], now);
assert(targetMetrics.slice(0, 2).every(metric => metric.note.includes('tillverkarens räckviddsmål')));
assert.equal(targetMetrics[2].value, 'Ej jämförbart');
assert.equal(decisionMetricsFor(car, [car, { rangeVerified: 556 }, { rangeVerified: 1200, rangeIsTarget: true }], now)[2].value, '-56 km');
console.log(JSON.stringify({ decision_metrics: 'passed', explicit_price_types: true, passed_date_kept: true, unknown_and_missing_guard: true, paid_calls: 0 }));
