import assert from 'node:assert/strict';
import test from 'node:test';
import { advisorCatalogPath, advisorCatalogRequirements, collectAdvisorSources, requirementMargin, requirementMeasurements, towText } from '../src/advisor-presentation.js';
import { matchAdvisorVariants, ruleRequirements } from '../src/advisor-matching.js';
import { MANUFACTURER_FROM_PRICE } from '../src/price-evidence.js';
import { onRequest } from '../functions/radgivare.js';

test('marginal at the exact published threshold is not classified as narrow', () => {
  for (const [key, near, edge, target] of [
    ['price', 597001, 597000, 600000], ['range', 524, 525, 500], ['tow', 1649, 1650, 1500],
  ]) {
    assert.equal(requirementMargin(key, near, target).tone, 'narrow');
    assert.equal(requirementMargin(key, edge, target).tone, 'positive');
  }
  assert.equal(requirementMargin('tow', 1400, 1500).tone, 'below');
  assert.equal(requirementMargin('tow', null, 1500), null);
});

test('passed price dates stay graphed; from prices and missing or qualified specs are not graphed as verified figures', () => {
  const requirements = ruleRequirements({ prompt: 'Högst 600 000 kr och minst 500 km' });
  const groups = requirementMeasurements([
    {price:500000, priceValidUntil:'2026-01-02', rangeIsTarget:true, rangeVerified:500, towingVerified:0},
    {price:390000, priceType:MANUFACTURER_FROM_PRICE, rangeInterval:'400–490 km', towingVerified:null},
  ], requirements, '2026-12-05');
  assert.ok(groups[0].cars[0].pct > 0);
  assert.equal(groups[0].cars[0].margin.tone, 'positive');
  assert.deepEqual([groups[0].cars[1].pct, groups[0].cars[1].margin], [null,null]);
  assert.deepEqual(groups[1].cars.map(({ pct }) => pct), [null,null]);
  assert.equal(towText(0), 'Ej godkänd för släp');
  assert.equal(towText(null), 'Uppgift saknas');
});

test('scope, user-edited requirements and URL transfer use the same validated representation', () => {
  const requirements = ruleRequirements({prompt:'Vi behöver klara 52 mil och dra 900 kg med släp. Minst 5 platser.',
    tow:1500, seats:null, explicit_controls:{tow:true,seats:true}});
  assert.equal(requirements.min_wltp_range_km, 520);
  assert.equal(requirements.min_tow_kg, 1500);
  assert.equal(requirements.min_seats, null);
  const url = new URL(advisorCatalogPath(requirements), 'https://example.test');
  assert.equal(url.pathname, '/bilar');
  assert.deepEqual(advisorCatalogRequirements(url.search), requirements);
  assert.equal(advisorCatalogRequirements('krav=%7B%22invalid%22%3A1%7D'), null);
});

test('only accepted controls or stated values become numeric requirements', () => {
  const prompt = 'Vi söker en familjebil med plats för barnvagnen.';
  const suggested = {prompt,budget:620000,range:520,explicit_controls:{budget:false,range:false}};
  const empty = ruleRequirements(suggested);
  assert.equal(empty.budget_sek,null);
  assert.equal(empty.min_wltp_range_km,null);
  const adjusted = ruleRequirements({...suggested,prompt:'Högst 700 000 kr med minst 400 km',budget:701000,explicit_controls:{budget:true}});
  assert.equal(adjusted.budget_sek,701000);
  assert.equal(adjusted.min_wltp_range_km,400);
  assert.equal(ruleRequirements({...suggested,prompt:'Högst 700 000 kr',budget:null,explicit_controls:{budget:true}}).budget_sek,null);
  assert.deepEqual(advisorCatalogRequirements(new URL(advisorCatalogPath(empty),'https://example.test').search),empty);
});

test('alternative models are distinct while all matching versions remain countable', () => {
  const variant = {brand:'Test',model:'Enyaq',price_sek:400000,price_type:'list_price',
    wltp_range_km:600,source_url:'https://example.test/bil',source_hash:'exact',validation_status:'published'};
  const rows = [
    {...variant,id:'a',variant_name:'85'}, {...variant,id:'b',variant_name:'85x'},
    {...variant,id:'c',model:'Elroq',variant_name:'50',wltp_range_km:570},
    {...variant,id:'d',model:'ID.4',variant_name:'GTX',wltp_range_km:560},
  ];
  const advice = matchAdvisorVariants(rows,ruleRequirements());
  assert.equal(advice.matching_count,4);
  assert.deepEqual(advice.shortlist.map(row => row.id),['a','c','d']);
  assert.equal(matchAdvisorVariants(rows.slice(0,2),ruleRequirements()).shortlist.length,1);
});

test('the chart presents per-version price type and expiry beside the amount', () => {
  const [group] = requirementMeasurements([
    {price:619000,priceType:'list_price'},
    {price:599500,priceType:'campaign_price',priceValidUntil:'2026-12-31'},
    {price:499500,priceType:'campaign_price',priceValidUntil:'2026-11-30'},
  ],{budget_sek:701000},'2026-12-05');
  assert.deepEqual(group.cars.map(({kind}) => kind),['Cirkapris','Kampanjpris · gäller till 2026-12-31','Kampanjpris · gällde till 2026-11-30']);
  assert.ok(group.cars[2].pct > 0);
  assert.equal(group.cars[2].margin.tone,'positive');
});

test('explicit luggage and DC charging requirements have real chart markers', () => {
  const prompt = 'Vi söker en familjebil med minst 500 liter bagage och snabbladdning på minst 150 kW.';
  const rows = requirementMeasurements([{cargoVerified:600,dcVerified:180}],ruleRequirements({prompt}));
  assert.deepEqual(rows.filter(row => row.targetPct != null).map(row => [row.key,row.target]), [['boot',500],['dc',150]]);
  for (const row of rows.filter(row => row.targetPct != null)) {
    assert(row.targetPct > 0 && row.targetPct < row.cars[0].pct);
  }
});

test('footnotes merge duplicate official sources and do not claim unverifiable price evidence', () => {
  const url = 'https://bil.example/spec';
  const { entries, sources } = collectAdvisorSources([
    {car:{brand:'Test',model:'A',source:url,price:200000,priceSource:url,priceSourceHash:'hash'}},
    {car:{brand:'Test',model:'B',source:url,price:300000,priceSource:'https://bil.example/price'}},
    {car:{brand:'Test',model:'C',source:'http://bil.example/spec'}},
  ]);
  assert.deepEqual(entries.map(row => [row.specRef,row.priceRef]), [[1,1],[1,null],[null,null]]);
  assert.equal(sources[0].descriptions.size, 3);
});

test('old advisor links redirect permanently without losing selected vehicle versions', () => {
  const request = new Request('https://example.test/radgivare/?bil=kia-ev2&bil=toyota-chr');
  const result = onRequest({ request, next: () => assert.fail('Unexpected fallthrough') });
  assert.equal(result.status, 301);
  assert.equal(result.headers.get('Location'), '/?bil=kia-ev2&bil=toyota-chr');
});

test('needs the question mentions but no checked requirement covers are listed, not silently ignored', async () => {
  const { uncoveredNeeds } = await import('../src/advisor-presentation.js');
  const prompt = 'Familj med två barn och hund, budget 500 000 kr, husvagn 1500 kg, Stockholm–Åre på vintern';
  assert.deepEqual(uncoveredNeeds(prompt, ruleRequirements({ prompt })).map(need => need.key), ['boot', 'awd', 'range']);
  assert.deepEqual(uncoveredNeeds(prompt, { min_boot_liters: 450, awd_required: true, min_wltp_range_km: 500 }), []);
  assert.deepEqual(uncoveredNeeds('Arenan i Malmö', {}), [], 'short place names must stand alone');
  assert.deepEqual(uncoveredNeeds('', {}), []);
});

test('boot and AWD set by the user override the interpretation, and shared links round-trip', async () => {
  const { advisorFromSearch, advisorSharePath } = await import('../src/advisor-presentation.js');
  const prompt = 'Vi behöver fyrhjulsdrift och 300 liter';
  const edited = ruleRequirements({ prompt, boot: 500, awd: null, explicit_controls: { boot: true, awd: true } });
  assert.equal(edited.min_boot_liters, 500);
  assert.equal(edited.awd_required, false);
  assert.equal(ruleRequirements({ prompt }).awd_required, true);
  const advisor = { prompt: 'Familj & hund?', need: 'familj', budget: 500000, boot: null, awd: true };
  const restored = advisorFromSearch(new URL(advisorSharePath(advisor), 'https://example.test').search);
  assert.deepEqual(restored, advisor);
  assert.equal(advisorFromSearch('?budget=abc'), null);
  assert.equal(advisorFromSearch('?bil=kia-ev3-fwd'), null);
});

test('catalog completeness and AWD labels', async () => {
  const { catalogCompleteness } = await import('../src/vehicle-catalog.js');
  const { isAwdDrivetrain } = await import('../src/advisor-matching.js');
  const full = { price: 400000, rangeVerified: 500, dcVerified: 150, towingVerified: 0, cargoVerified: 450, seatsVerified: 5 };
  assert.equal(catalogCompleteness(full, '2026-12-05'), 6);
  assert.equal(catalogCompleteness({ ...full, priceValidUntil: '2026-11-30' }, '2026-12-05'), 6);
  assert.deepEqual(['AWD', 'Fyrhjulsdrift', 'RWD', 'FWD', null].map(isAwdDrivetrain), [true, true, false, false, false]);
});

test('body type is a checked requirement and older links without it still load', async () => {
  const { advisorCatalogRequirements } = await import('../src/advisor-presentation.js');
  const r = ruleRequirements({ prompt: 'Vi vill ha en SUV eller kombi, inte en sedan' });
  assert.deepEqual(r.body_types.sort(), ['Kombi', 'SUV']);
  const row = { brand: 'Test', model: 'X', variant_name: 'A', price_sek: 400000, price_type: 'list_price', wltp_range_km: 500,
    source_url: 'https://example.test/x', source_hash: 'h', validation_status: 'published' };
  const result = matchAdvisorVariants([{ ...row, body_type: 'SUV' }, { ...row, model: 'Y', body_type: 'Sedan' }, { ...row, model: 'Z', body_type: null }], r, { asOf: '2026-12-05' });
  assert.deepEqual(result.shortlist.map(item => item.model), ['X']);
  assert.equal(result.excluded_unknown_count, 1);
  const { body_types, ...old } = ruleRequirements({ prompt: 'Högst 500 000 kr' });
  assert.deepEqual(advisorCatalogRequirements('krav=' + encodeURIComponent(JSON.stringify(old))).body_types, []);
});

test('trade-offs compare the suggestions with each other in verified figures', async () => {
  const { relativeTradeoffs } = await import('../src/advisor-matching.js');
  const r = ruleRequirements({ prompt: 'Familj, budget 600 000 kr' });
  const base = { price_type: 'list_price', source_url: 'https://example.test', source_hash: 'h', validation_status: 'published' };
  const a = { ...base, brand: 'A', model: 'One', price_sek: 450000, wltp_range_km: 400, boot_liters: 400 };
  const b = { ...base, brand: 'B', model: 'Two', price_sek: 500000, wltp_range_km: 550, boot_liters: 520 };
  const plain = lines => lines.map(line => line.replace(/[\u00a0\u202f]/g, ' '));
  assert.deepEqual(plain(relativeTradeoffs(a, [b], r, '2026-12-05')), ['150 km kortare WLTP-räckvidd än B Two.', '120 liter mindre bagage än B Two.']);
  assert.deepEqual(plain(relativeTradeoffs(b, [a], r, '2026-12-05')), ['50 000 kr dyrare i listpris än A One.']);
  assert.deepEqual(relativeTradeoffs(b, [{ ...a, price_type: 'campaign_price' }], r, '2026-12-05'), [], 'campaign and list prices are not compared');
});

test('a named model that is not suggested gets the requirement that stops it', async () => {
  const { namedModelExplanations } = await import('../src/advisor-presentation.js');
  const variant = (model, extra) => ({ brand: 'Kia', model, canonicalModel: 'EV9', drivetrain: 'AWD', body: 'SUV', price: 900000, towingVerified: 2500, rangeVerified: 500,
    publicVariant: { brand: 'Kia', model, variant_name: model, price_sek: 900000, price_type: 'list_price', wltp_range_km: 500, tow_kg: 2500, drivetrain: 'AWD',
      source_url: 'https://example.test', source_hash: 'h', validation_status: 'published', ...extra } });
  const cars = [variant('EV9 AWD', {})];
  const r = ruleRequirements({ prompt: 'Varför inte Kia EV9? Högst 600 000 kr' });
  const [item] = namedModelExplanations(cars, r, 'Varför inte Kia EV9? Högst 600 000 kr', [], '2026-12-05');
  assert.equal(item.text.replace(/[\u00a0\u202f]/g, ' '), 'Kia EV9 är inte med. Den kostar 900 000 kr, över din budget på 600 000 kr.');
  assert.deepEqual(namedModelExplanations(cars, r, 'Något helt annat', [], '2026-12-05'), []);
  assert.deepEqual(namedModelExplanations(cars, r, 'Kia EV9', ['Kia|EV9'], '2026-12-05'), [], 'shown models are not explained');
});

test('follow-ups keep earlier requirements and derive relative thresholds from the shown cars', async () => {
  const { ruleConversationAdvice, ruleFollowUp, applyAdjustment } = await import('../src/advisor-conversation.js');
  const base = { source_url: 'https://example.test', source_hash: 'h', validation_status: 'published', price_type: 'list_price', tow_kg: 1600, wltp_range_km: 500 };
  const rows = [
    { ...base, brand: 'A', model: 'Dyr', variant_name: 'x', price_sek: 599500 },
    { ...base, brand: 'B', model: 'Mellan', variant_name: 'x', price_sek: 520000 },
    { ...base, brand: 'Tesla', model: 'Billig', variant_name: 'x', price_sek: 450000 },
  ];
  const first = ruleConversationAdvice(rows, { prompt: 'Dragkrok 1500 kg, högst 600 000 kr' });
  const previous = { requirements: first.interpreted_requirements, shortlist: first.shortlist.map(item => [item.brand, item.model, item.variant_name].join('|')) };
  const cheaper = ruleConversationAdvice(rows, { prompt: 'Men billigare?', previous });
  assert.equal(cheaper.follow_up, true);
  assert.equal(cheaper.interpreted_requirements.min_tow_kg, 1500, 'earlier requirement carried over');
  assert.equal(cheaper.interpreted_requirements.budget_sek, 449000, 'just below the cheapest shown car, never a guessed number');
  const removed = ruleConversationAdvice(rows, { prompt: 'Ta bort Tesla', previous });
  assert.deepEqual(removed.interpreted_requirements.exclude, ['Tesla']);
  assert(!removed.shortlist.some(item => item.brand === 'Tesla'));
  const fresh = ruleConversationAdvice(rows, { prompt: 'Vi söker en bil med sju platser', previous });
  assert.equal(fresh.follow_up, false, 'a self-contained question starts over');
  assert.equal(ruleFollowUp('Vi söker en familjebil').continues, false);
  assert.equal(applyAdjustment({ budget_sek: null }, 'cheaper', [], '2026-12-05').applied, false, 'no shown prices, no adjustment');
});

test('counter-questions are fixed and only asked when the number is missing', async () => {
  const { ruleConversationAdvice } = await import('../src/advisor-conversation.js');
  const { ASK_OPTIONS } = await import('../src/advisor-ask.js');
  const rows = [{ brand: 'A', model: 'B', variant_name: 'x', price_sek: 400000, price_type: 'list_price', tow_kg: 1000, source_url: 'https://example.test', source_hash: 'h', validation_status: 'published' }];
  assert.equal(ruleConversationAdvice(rows, { prompt: 'Vi behöver dragkrok, högst 500 000 kr' }).ask, 'tow_weight');
  assert.equal(ruleConversationAdvice(rows, { prompt: 'Dragkrok 1500 kg, högst 500 000 kr' }).ask, 'none');
  assert.equal(ruleConversationAdvice(rows, { prompt: 'En bra familjebil' }).ask, 'budget');
  for (const option of Object.values(ASK_OPTIONS)) assert(option.question.endsWith('?') && option.values.length >= 3);
});

test('AI conversation fields are fixed enums and the request stays within the advisor byte bound', async () => {
  const { ADVISOR_SCHEMA, advisorPrompt } = await import('../functions/_shared/advisor-requirements.mjs');
  assert.deepEqual(ADVISOR_SCHEMA.properties.adjust.enum, ['none', 'cheaper', 'longer_range', 'bigger_boot', 'more_tow', 'faster_charging']);
  assert.equal(ADVISOR_SCHEMA.properties.ask.type, 'string');
  const previous = { requirements: ruleRequirements({ prompt: 'SUV, fyrhjulsdrift, högst 600 000 kr, 1500 kg' }), shortlist: ['a', 'b', 'c'] };
  const body = { model: 'gpt-5.4-mini', store: false, service_tier: 'default', max_output_tokens: 512, input: advisorPrompt({ prompt: 'å'.repeat(2000), previous }),
    text: { format: { type: 'json_schema', name: 'ev_search_requirements', strict: true, schema: ADVISOR_SCHEMA } } };
  assert(new TextEncoder().encode(JSON.stringify(body)).byteLength < 10000);
});

test('rule counter-questions: towing without weight, large family, then budget', async () => {
  const { ruleAsk } = await import('../src/advisor-ask.js');
  const base = { budget_sek: null, min_tow_kg: null, min_seats: null, brand: null, model: null };
  assert.equal(ruleAsk({ ...base, min_tow_kg: 1 }, 'Vi har husvagn'), 'tow_weight');
  assert.equal(ruleAsk(base, 'Vi är en stor familj med tre barn'), 'seats');
  assert.equal(ruleAsk(base, 'Vilken elbil ska jag köpa?'), 'budget');
  assert.equal(ruleAsk({ ...base, budget_sek: 500000 }, 'Vilken elbil ska jag köpa?'), 'none');
  assert.equal(ruleAsk({ ...base, min_tow_kg: 1500, budget_sek: 600000 }, 'Husvagn 1500 kg, högst 600 000 kr'), 'none');
});

test('a caravan or trailer without weight means a tow hitch is needed', () => {
  assert.equal(ruleRequirements({ prompt: 'Vi har husvagn' }).min_tow_kg, 1);
  assert.equal(ruleRequirements({ prompt: 'Vi ska dra släp ibland' }).min_tow_kg, 1);
  assert.equal(ruleRequirements({ prompt: 'Husvagn på 1500 kg' }).min_tow_kg, 1500);
  assert.equal(ruleRequirements({ prompt: 'Ingen husvagn eller släp' }).min_tow_kg, null);
});

test('written advisor answer keeps only catalog numbers and shown cars', async () => {
  const { checkedAnswer } = await import('../functions/_shared/advisor-answer.mjs');
  const variants = [
    { id: 'a', brand: 'Kia', model: 'EV3', variant_name: 'Long Range 81,4 kWh' },
    { id: 'b', brand: 'Kia', model: 'EV9', variant_name: 'GT-Line' },
    { id: 'c', brand: 'Skoda', model: 'Elroq', variant_name: '85' },
  ];
  const facts = { question: 'Vi har husvagn på 1500 kg', matching_count: 12, requirements: { min_tow_kg: 1500 },
    cars: [{ name: 'Kia EV3', variant: 'Long Range 81,4 kWh', price_sek: 449900, wltp_range_km: 605, tow_kg: 1000, why: [], gives_up: [] },
      { name: 'Skoda Elroq', variant: '85', price_sek: 489900, wltp_range_km: 560, tow_kg: 1200, why: [], gives_up: [] }] };
  const good = 'Kia EV3 Long Range 81,4 kWh når 605 km enligt WLTP för 449 900 kr. Skoda Elroq drar 1 200 kg, men ingen av dem klarar 1500 kg.';
  assert.equal(checkedAnswer(good, facts, variants), good);
  assert.equal(checkedAnswer('Kia EV3 når 650 km enligt WLTP, ett smart val.', facts, variants), null);
  assert.equal(checkedAnswer('Kia EV9 drar mer, men Kia EV3 når 605 km.', facts, variants), null);
  assert.equal(checkedAnswer('Volvo har bättre alternativ, men Kia EV3 når 605 km.', facts, variants), null);
  assert.equal(checkedAnswer('Kia EV3 är ett smart val med 605 km enligt WLTP.', facts, variants), 'Kia EV3 är ett smart val med 605 km enligt WLTP.');
  assert.equal(checkedAnswer('**Kia EV3** når 605 km.', facts, variants), null);
});

test('short model names use the manufacturer casing from the version name', async () => {
  const { shortModelName } = await import('../src/vehicle-names.js');
  assert.equal(shortModelName('Kia', 'Ev6', 'EV6 RWD'), 'EV6');
  assert.equal(shortModelName('Mercedes-Benz', 'Cla', 'CLA 350 4MATIC Advanced Edition'), 'CLA');
  assert.equal(shortModelName('Skoda', 'Elroq', '85 Selection Explore Edition'), 'Elroq');
  assert.equal(shortModelName('Lexus', 'Rz', '450e'), 'RZ');
});
