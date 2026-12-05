import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { launchQaBrowser } from './qa_browser.mjs';
import { isolatePublicDataFixture } from './qa_public_data_fixture.mjs';
import { ruleRequirements } from '../src/advisor-matching.js';

const base = process.env.HOME_UI_URL || 'http://127.0.0.1:5174';
const { records: cars } = JSON.parse(await readFile(new URL('../public/data/public_ev_variants.json', import.meta.url), 'utf8'));
const browser = await launchQaBrowser();
const errors = [];
const state = { lastRequest:null, noMatch:false, offline:false, unavailable:false };
const first = cars[0];
const otherModel = cars.find(car => car.brand !== first.brand || car.model !== first.model);
const otherVersion = cars.find(car => car !== first && car.brand === first.brand && car.model === first.model);
const sample = [first,otherVersion,otherModel].filter(Boolean).map(car => ({
  brand:car.brand,model:car.model,variant_name:car.variant_name,
  reasons:['Test av ett verifierat förslag.'],tradeoffs:['Vissa uppgifter saknas.'],
}));
try {
  const page = await browser.newPage();
  await isolatePublicDataFixture(page);
  page.on('pageerror', error => errors.push(error.message));
  const payload = [...cars,{...cars[0],brand:'Private staging row',validation_status:'draft'}];
  const carPayload = (route, local) => state.unavailable ? route.fulfill({status:503}) :
    route.fulfill({json:local ? {records:payload} : payload});
  await page.route('**/rest/v1/public_ev_variants?**', route => carPayload(route,false));
  await page.route('**/data/public_ev_variants.json', route => carPayload(route,true));
  await page.route('**/rest/v1/public_news_articles?**', route => route.fulfill({json:[]}));
  await page.route('**/data/news_articles.json', route => route.fulfill({json:{records:[]}}));
  await page.route('**/api/advisor', async route => {
    state.lastRequest = route.request().postDataJSON();
    if (state.offline) return route.fulfill({status:503,json:{error:'Test outage'}});
    return route.fulfill({json:{
      mode:'openai',matching_count:state.noMatch ? 0 : 2,
      interpreted_requirements:{...ruleRequirements(state.lastRequest), notes:'Verifierade uppgifter gäller för de förslag som visas.'},
      summary:state.noMatch ? 'Ingen verifierad version klarar kraven.' : 'Test av strukturerat svar.',
      shortlist:state.noMatch ? [] : [...sample,{brand:'Unknown',model:'Invented',variant_name:'Never display'}],
    }});
  });
  const query = page.getByRole('textbox',{name:'Din fråga om elbilar'});
  const submit = page.getByRole('button',{name:'Visa råd',exact:true});
  for (const [width,height] of [[1440,1000],[820,1180],[390,844],[320,740]]) {
    await page.setViewportSize({width,height});
    await page.goto(base + '/radgivare');
    await query.waitFor();
    assert.equal(await page.locator('h1:visible').count(),1);
    assert.equal(await page.locator('.dResults').count(),0);
    assert.equal(await page.locator('.compareSection').count(),0);
    assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
    const resting = await query.boundingBox();
    await query.press('Tab');
    assert.equal(await page.locator('[data-d-control=budget], [data-d-control=range]').count(),0);
    assert(await page.locator('.dAdd').evaluate(node => node === document.activeElement && node.matches(':focus-visible')));
    await page.keyboard.press('Shift+Tab');
    assert(await query.evaluate(node => node.matches(':focus-visible')));
    assert.equal((await query.boundingBox()).height,resting.height);
    assert.equal(await query.evaluate(node => getComputedStyle(node).outlineWidth),'3px');
    assert((await submit.boundingBox()).y + (await submit.boundingBox()).height <= height);
  }
  await page.emulateMedia({forcedColors:'active'});
  assert.equal(await query.evaluate(node => getComputedStyle(node).outlineStyle),'solid');
  await page.emulateMedia({forcedColors:'none'});
  await page.getByRole('button',{name:'Sju platser'}).click();
  assert.match(await query.inputValue(),/7 sittplatser/);
  await page.locator('.dAdd').click();
  await page.locator('#d-kravredigering').getByRole('button',{name:'Budget',exact:true}).click();
  await page.getByRole('slider').fill('500000');
  await page.getByRole('slider').press('Escape');
  await submit.click();
  await page.locator('.dLeadCar').waitFor();
  assert.equal(state.lastRequest.explicit_controls.budget,true);
  assert.equal(state.lastRequest.budget,500000);
  assert.equal(await page.locator('.dRecommendation').count(),2);
  assert.equal(await page.getByText('Unknown Invented').count(),0);
  assert.equal(await page.getByText('Private staging row',{exact:false}).count(),0);
  const photo = page.locator('.dCarPhoto img').first();
  if (await photo.count()) {
    await photo.evaluate(img => img.dispatchEvent(new Event('error')));
    await page.locator('.dCarPhoto .missingCarImage').first().waitFor();
  }
  await page.locator('.dLeadCar').getByRole('button',{name:'Lägg till i jämförelse'}).click();
  await page.locator('.dLeadCar').getByRole('button',{name:'Vald för jämförelse'}).waitFor();
  await query.fill('Jag behöver inte AWD eller dragkrok.');
  await page.locator('.dStale').waitFor();

  state.noMatch = true;
  await submit.click();
  await page.getByRole('heading',{name:'Ingen version klarar alla krav.'}).waitFor();
  assert.equal(await page.locator('.dRecommendation').count(),0);
  assert.equal(await page.locator('[data-d-control=tow]').count(),0);
  assert.equal(await page.getByText('Verifierade uppgifter gäller för de förslag som visas.').count(),1);

  state.offline = true;
  await query.fill('Högst 700 000 kr och minst 400 km.');
  await submit.click();
  await page.getByText(/Här visas databaserade förslag/).waitFor();
  await page.getByRole('button',{name:'Försök igen med samma fråga'}).waitFor();

  state.unavailable = true;
  await page.goto(base + '/');
  await page.getByText(/Biluppgifterna kunde inte hämtas just nu/).waitFor();
  assert(await submit.isDisabled());
  assert.equal(await page.locator('.dRecommendation').count(),0);
  assert.deepEqual(errors,[]);
  console.log('Home UI: four viewports, keyboard focus, forced colors, edited requirements, live transport fixture, stale and no-match responses, fallback, outage.');
} finally {
  await browser.close();
}
