import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { test } from 'node:test';
import { ADAPTER, buildSpecPlan } from '../scripts/volkswagen_id3_spec_sync.mjs';

const now = new Date('2026-12-12T12:00:00Z');
const html = `<title>ID.3 Neo | Volkswagen Sverige</title><svg><title>Volkswagen</title></svg>
<table><caption>Utsläpp och förbrukning</caption>
<tr><th>Power KW</th><th>125</th><th>125</th><th>170</th></tr>
<tr><th>Trim level</th><th>Life</th><th>Trend</th><th>Style</th></tr>
<tr><th>Räckvidd, stad</th><td>550 km</td><td>552 km</td><td>810 km</td></tr>
<tr><th>Räckvidd, blandad</th><td>415 km</td><td>417 km</td><td>627 km</td></tr>
<tr><th>Blandad bränsleförbrukning</th><td>14,0 kWh/100 km</td><td>14,0 kWh/100 km</td><td>13,9 kWh/100 km</td></tr></table>
<table><caption>Mått/Vikter Trend</caption><tr><th>Power KW</th><th>125</th></tr>
<tr><th>Trim level</th><th>Trend</th></tr><tr><th>Max laddeffekt DC</th><td>100 kW</td></tr>
<tr><th>Max Taklast</th><td>0 kg</td></tr></table>
<table><caption>Bagageutrymme</caption><tr><th>Volym med nedfällt baksäte</th><td>1 336 l</td></tr>
<tr><th>Volym</th><td>383 l</td></tr></table>`;

function extract(input) {
  const result = spawnSync(process.execPath, ['scripts/run_python.mjs', '-c', `
import sys,json
sys.path.insert(0, 'scripts')
from volkswagen_id3_specs_intake import URL,extract
source = dict(status='reachable', http_status=200, final_url=URL, content_hash='e'*64, fetched_at='${now.toISOString()}')
try:
    print(json.dumps(extract(sys.stdin.buffer.read().decode('utf-8'), source)))
except (KeyError, ValueError):
    print('null')
`], { encoding: 'utf8', input });
  assert.equal(result.status, 0, result.stderr);
  return JSON.parse(result.stdout);
}

const row = { id: 'one', brand: 'Volkswagen', model: 'Id.3', variant_name: 'ID.3 Neo Trend',
  validation_status: 'published', price_sek: 409900, price_source_url: 'https://www.volkswagen.se/',
  price_source_hash: 'a'.repeat(64), price_source_quote: 'Trend 409 900 kr', price_verified_at: now.toISOString() };
const plan = (draft, existing = row) => buildSpecPlan([existing], { adapter: ADAPTER, drafts: [draft], held: [] }, now);
test('Read only the exact Trend column and standard luggage volume, not roof load or city range', () => {
  const draft = extract(html);
  assert.deepEqual(draft.facts, { wltp_range_km: 417, wltp_consumption_kwh_100km: 14, dc_charge_kw: 100, boot_liters: 383 });
  assert.deepEqual(plan(draft).targets[0].expected, row);
  assert.throws(() => plan(draft, { ...row, variant_name: 'ID.3 Neo' }));
  assert.throws(() => plan(draft, { ...row, wltp_range_km: 628 }));
  assert.throws(() => plan({ ...draft, facts: { ...draft.facts, tow_kg: 0 } }));
  assert.throws(() => plan({ ...draft, facts: { ...draft.facts, wltp_range_km: 552 } }));
  assert.throws(() => plan({ ...draft, source: { ...draft.source, content_hash: 'd'.repeat(64) } }));
});
test('Reject other generations, ambiguous trims and broken column alignment', () => {
  for (const bad of [html.replace('ID.3', 'ID.4'), html.replace('Life', 'Trend'), html.replace('<td>415 km</td>', '')]) {
    assert.equal(extract(bad), null);
  }
});
