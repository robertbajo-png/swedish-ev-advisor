import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {hasPriceEvidence,priceEvidence,priceOfferEnd,priceVerificationDate,PRICE_EVIDENCE_FIELDS} from '../src/price-evidence.js';
import {normalizeCatalog,catalogHash} from './sync_public_catalog.mjs';
import {normalizePublicVariants} from '../functions/_shared/advisor-core.mjs';
import {vehiclePriceLabel} from '../src/vehicle-catalog.js';

const fixture={brand:'Skoda',model:'Enyaq',variant_name:'Solid Edition 85',price_sek:501000,price_type:'campaign_price',price_valid_until:'2026-12-15',
  source_url:'https://www.skoda.se/technical',source_hash:'a'.repeat(64),source_quote:'Synthetic technical evidence',extraction_confidence:0.95,
  validation_status:'published',market_seen:true,available_confirmed:false,coming_or_low_volume:false,discontinued_candidate:false,verified_at:'2026-07-01T00:00:00Z'};
const proof={price_source_url:'https://www.skoda.se/_doc/1d23f075-2685-40f9-ad6f-a31b09f3d660',price_source_hash:'b'.repeat(64),
  price_source_quote:'Synthetic campaign evidence only',price_source_name:'Skoda Sverige',price_verified_at:'2026-10-26T12:00:00Z'};
const row={...fixture,...proof};
const listedCar={priceType:'list_price',priceValidUntil:'2026-11-30'};
assert.equal(vehiclePriceLabel(listedCar,'2026-11-30'),'Cirkapris');
assert.equal(vehiclePriceLabel(listedCar,'2026-12-01'),'Cirkapris','A list price is never marked as old because a date passed');
assert.equal(vehiclePriceLabel({priceType:'campaign_price',priceValidUntil:'2026-12-15'},'2026-12-01'),'Kampanjpris · gäller till 2026-12-15');
assert.equal(vehiclePriceLabel({priceType:'campaign_price',priceValidUntil:'2026-12-15'},'2026-12-16'),'Kampanjpris · gällde till 2026-12-15');
assert.equal(priceOfferEnd('campaign_price',fixture.price_valid_until),fixture.price_valid_until);
assert.equal(priceOfferEnd('dealer_offer','2026-12-31'),'2026-12-31');
assert.equal(priceOfferEnd('dealer_offer','2026-02-30'),null);
assert.equal(priceOfferEnd('dealer_offer',null),null);
assert.equal(priceOfferEnd('list_price','2026-12-31'),null);
assert.deepEqual(priceEvidence(row),proof);
assert.equal(hasPriceEvidence(fixture),false);
assert.equal(priceVerificationDate(row),proof.price_verified_at);
assert.equal(priceVerificationDate(fixture),fixture.verified_at);
assert.equal(normalizeCatalog([row])[0].verified_at,fixture.verified_at,'Price evidence cannot refresh technical-source dates');
assert.equal(normalizePublicVariants([row])[0].price_source_hash,proof.price_source_hash,'Advisor keeps the distinct price proof');
assert.equal(normalizePublicVariants([row])[0].source_hash,fixture.source_hash);
for(const patch of [...PRICE_EVIDENCE_FIELDS.map(field=>({[field]:null})),{price_source_url:'http://www.skoda.se/'},
    {price_source_url:'https://user:secret@www.skoda.se/'},{price_source_url:'https://ev-database.org/'},
    {price_source_hash:'bad'},{price_verified_at:'bad'}]) {
  const invalid={...row,...patch};
  assert.equal(priceEvidence(invalid),null);
  assert.equal(priceVerificationDate(invalid),null);
  assert.throws(()=>normalizeCatalog([invalid]));
  assert.equal(normalizePublicVariants([invalid]).length,0);
}
const snapshot=JSON.parse(await readFile(new URL('../public/data/public_ev_variants.json',import.meta.url),'utf8'));
assert.equal(catalogHash(snapshot.records),snapshot.catalog_sha256,'Legacy snapshot hashes must not change just because nullable evidence columns were added');
assert.equal(catalogHash([{...fixture,...Object.fromEntries(PRICE_EVIDENCE_FIELDS.map(field=>[field,null]))}]),catalogHash([fixture]));
console.log(JSON.stringify({price_evidence_contract_ok:true,separate_price_freshness:true,partial_evidence_fails_closed:true,advisor_evidence_preserved:true,legacy_snapshot_hash_preserved:true,remote_calls:0,paid_calls:0}));
