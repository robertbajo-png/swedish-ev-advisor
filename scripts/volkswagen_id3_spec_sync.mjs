import assert from 'node:assert/strict';
import { buildSpecPlan as prepare, applySpecPlan as commit } from './kia_spec_sync.mjs';
export { specPlanHash } from './kia_spec_sync.mjs';

export const ADAPTER = 'vw_se_id3_neo_trend_v1';
const url = 'https://www.volkswagen.se/sv/modeller/id3.html/__ui/tekniska-data.app';
const variant = 'ID.3 Neo Trend';
const fields = {
  wltp_range_km: ['Räckvidd, blandad', 'km', 50, 1200],
  wltp_consumption_kwh_100km: ['Blandad bränsleförbrukning', 'kWh/100 km', 5, 50],
  dc_charge_kw: ['Max laddeffekt DC', 'kW', 20, 600],
  boot_liters: ['Bagageutrymme, Volym', 'l', 50, 3500],
};

function validate(row, now) {
  assert.deepEqual([row.adapter, row.brand, row.model, row.variant_name], [ADAPTER, 'Volkswagen', 'Id.3', variant]);
  assert(Number.isFinite(row.extraction_confidence) && row.extraction_confidence >= 0.92 && row.extraction_confidence <= 1);
  const { source, facts, field_evidence: evidence } = row;
  assert.deepEqual([source.status, source.http_status, source.final_url], ['reachable', 200, url]);
  assert.match(source.content_hash, /^[a-f0-9]{64}$/);
  const age = now.getTime() - Date.parse(source.fetched_at);
  assert(age >= -60000 && age <= 900000, 'Fresh Volkswagen technical data required');
  for (const data of [facts, evidence]) assert.deepEqual(Object.keys(data).sort(), Object.keys(fields).sort());
  for (const [field, [label, unit, min, max]] of Object.entries(fields)) {
    const value = facts[field];
    assert(Number.isFinite(value) && value >= min && value <= max);
    const consumption = field === 'wltp_consumption_kwh_100km';
    assert(Number.isInteger(consumption ? value * 10 : value));
    const display = consumption ? value.toFixed(1).replace('.', ',') : value;
    assert.deepEqual(evidence[field], { source_url: url, source_hash: source.content_hash, variant_name: variant,
      value, quote: `${variant} | 125 kW | ${label}: ${display} ${unit}` });
  }
}

const policy = { adapter: ADAPTER, validate, sourceType: 'manufacturer_model_page',
  sourceName: 'Volkswagen Sverige', sourceTitle: () => 'Volkswagen ID.3 Neo: tekniska data', lockKey: 7240016 };
export function buildSpecPlan(variants, intake, now) {
  assert.deepEqual(intake.held, []);
  return prepare(variants, intake, now, policy);
}
export const applySpecPlan = (client, plan, hash, now) => commit(client, plan, hash, now, policy);
