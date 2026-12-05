import assert from 'node:assert/strict';
import test from 'node:test';
import { priceReviewReport } from '../scripts/price_review_reminder.mjs';
import { priceCheckedMonth } from '../src/price-evidence.js';

test('the quarterly reminder lists missing, old and ended prices without changing data', () => {
  const rows = [
    { brand: 'Tesla', model: 'Model Y', variant_name: 'RWD', price_sek: null, verified_at: '2026-11-01T00:00:00Z' },
    { brand: 'Kia', model: 'Ev3', variant_name: 'Air', price_sek: 400000, price_type: 'list_price', price_valid_until: '2026-11-30', verified_at: '2026-06-01T00:00:00Z' },
    { brand: 'Skoda', model: 'Elroq', variant_name: '85', price_sek: 450000, price_type: 'campaign_price', price_valid_until: '2026-12-15', verified_at: '2026-11-20T00:00:00Z' },
  ];
  const copy = structuredClone(rows);
  const report = priceReviewReport(rows, '2027-01-01');
  assert.deepEqual(report.counts, { missing: 1, stale: 1, endedOffers: 1 });
  assert.equal(report.title, 'Prisgenomgång 2027-01');
  assert.match(report.body, /Kia Ev3 Air \(kontrollerat juni 2026\)/);
  assert.match(report.body, /Skoda Elroq 85 \(angavs gälla till 2026-12-15\)/);
  assert.match(report.body, /- \[ \] Kia/);
  assert.deepEqual(rows, copy);
});

test('checked month is written in Swedish', () => {
  assert.equal(priceCheckedMonth('2026-11-27T21:59:41Z'), 'november 2026');
  assert.equal(priceCheckedMonth(null), null);
  assert.equal(priceCheckedMonth('2026-13-01'), null);
});
