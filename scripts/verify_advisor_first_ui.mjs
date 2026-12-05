import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { AxeBuilder } from '@axe-core/playwright';
import { launchQaBrowser } from './qa_browser.mjs';
import { isolatePublicDataFixture } from './qa_public_data_fixture.mjs';

const base = process.env.SITE_QA_URL || 'http://127.0.0.1:5174';
const out = new URL('../data/local/advisor-first/', import.meta.url);
await mkdir(out, { recursive: true });
const compact = (str) => str.replace(/\s+/g, ' ');
const browser = await launchQaBrowser();
try {
  for (const [width, height] of [[320, 710], [390, 844], [768, 1024], [1440, 900], [1536, 864]]) {
    const context = await browser.newContext({ viewport: { width, height }, reducedMotion: 'reduce' });
    const page = await context.newPage();
    const errors = [];
    let requests = 0;
    page.on('pageerror', error => errors.push(error.message));
    await isolatePublicDataFixture(page);
    await page.route('**/api/advisor', route => {
      requests++;
      return route.fulfill({ status: 503, json: { error: 'Local QA only' } });
    });
    const viewportFits = async () => assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1));
    const capture = (label) => page.screenshot({ path: fileURLToPath(new URL(label + '-' + width + '.png', out)) });
    await page.goto(base, { waitUntil: 'domcontentloaded' });
    const input = page.locator('#home-advisor-query');
    const submit = page.getByRole('button', { name: 'Visa råd', exact: true });
    const toggle = page.getByRole('button', { name: 'Vilken når längst?', exact: true });
    const noWeek = async () => {
      assert.equal(await page.locator('#din-korvecka, [href*="din-korvecka"], #bil-week-title, #bil-commute, #bil-trip, .bilWeek, .bilWeekResult, .homeWeekPanel, .sandstenWeek').count(),0,'Removed module must not exist, even hidden');
      assert.doesNotMatch(await page.locator('body').innerText(), /Din körvecka|Bilar för din vecka|Ändra körveckan|Engångsresa från körveckan/);
    };
    await page.locator('.dCatalogPreview a[href^="/bilar/"]').first().waitFor();
    // First keyboard navigation must start in a fresh document, not after
    // scrolling the card images (which can change sequential focus origin).
    await page.evaluate(() => scrollTo(0, 0));
    const skip = page.locator('.skipLink');
    const skipState = () => skip.evaluate(el => ({ focused: el === document.activeElement, rect: el.getBoundingClientRect().toJSON() }));
    const initialSkip = await skipState();
    assert(!initialSkip.focused && initialSkip.rect.bottom <= 0);
    await page.keyboard.press('Tab');
    await page.waitForFunction(() => { const el = document.querySelector('.skipLink'), r = el.getBoundingClientRect();
      return el === document.activeElement && r.top >= 0 && r.bottom <= innerHeight; });
    const focusedSkip = await skipState();
    assert(focusedSkip.focused && focusedSkip.rect.top >= 0 && focusedSkip.rect.bottom <= height);
    await page.keyboard.press('Enter');
    await page.waitForFunction(() => {
      const el = document.querySelector('.skipLink');
      return document.activeElement?.id === 'main-content' && document.activeElement !== el && el.getBoundingClientRect().bottom <= 0;
    });
    const activatedSkip = await skipState();
    assert(!activatedSkip.focused && activatedSkip.rect.bottom <= 0);
    await page.goto(base, { waitUntil: 'domcontentloaded' });
    await page.locator('.dCatalogPreview a[href^="/bilar/"]').first().waitFor();
    const featured = page.getByRole('region',{name:'Bilar ur katalogen'});
    assert.equal(await featured.locator('a[href^="/bilar/"]').count(),3);
    assert.equal(await featured.getByRole('link',{name:'Alla elbilar'}).getAttribute('href'),'/bilar');
    assert.equal(await featured.locator('img').count(),0,'The compact catalogue section is a link list');
    await page.evaluate(()=>scrollTo(0,0));

    const hero = page.locator('.dQuestion');
    assert.equal(await hero.getByRole('heading', { name: 'Vilken elbil passar er? Beskriv vardagen.', level: 1 }).count(), 1);
    const heroBox = await hero.boundingBox();
    const formBox = await hero.locator('.homeAdvisorForm').boundingBox();
    assert(heroBox && formBox && formBox.x >= heroBox.x - 1 &&
      formBox.x + formBox.width <= heroBox.x + heroBox.width + 1, 'The advisor remains inside the responsive hero');
    await page.evaluate(() => document.fonts.ready);
    assert.equal(await page.locator('h1').count(), 1);
    await noWeek();
    const names = await page.getByRole('navigation',{name:'Huvudnavigation'}).getByRole('link').allTextContents();
    assert.deepEqual(names,['Rådgivaren','Alla elbilar','Jämför','Nyheter']);
    const visibleSections = await page.locator('.consumerHome > section').evaluateAll(sections =>
      sections.filter(section => section.getBoundingClientRect().height > 0).map(section => section.classList[0]));
    assert.deepEqual(visibleSections, ['dQuestion','dWidth','newsPreview'],
      'Question, compact catalogue entry and news appear in sequence');
    for (const item of [input, submit, toggle]) {
      const box = await item.boundingBox();
      assert(box && box.y >= 0 && box.y + box.height <= height, width + 'px: advisor and range shortcut visible before scroll');
    }
    await viewportFits();
    await capture('start');
    await input.fill('En elbil med dragkrok');
    await toggle.focus();
    await page.keyboard.press('Enter');
    assert.equal(await toggle.getAttribute('aria-controls'), null);
    assert.equal(await input.inputValue(), 'Vilken når längst?');
    assert(await input.evaluate(el=>el===document.activeElement));
    assert.equal(requests,0,'A suggested question must never submit automatically');
    await viewportFits();
    const violations = (await new AxeBuilder({ page }).include('#hitta-elbil').analyze()).violations;
    assert.deepEqual(violations.map(v => [v.id, ...v.nodes.map(n => n.target)]), []);
    const nav = page.getByRole('navigation',{name:'Huvudnavigation'});
    await nav.getByRole('link',{name:'Alla elbilar',exact:true}).click();
    await page.waitForURL('**/bilar');
    await noWeek();
    await page.locator('.carCard a[href^="/bilar/"]').first().click();
    await noWeek();
    await page.getByRole('link',{name:'Ägandekostnad',exact:true}).first().click();
    await noWeek();
    assert.match(compact(await page.locator('.bilCostVariant').first().innerText()), /45 000 km/);
    await page.locator('.bilCostAssumptions > summary').click();
    assert.equal(await page.getByLabel('Körsträcka, km/år').inputValue(),'15000');
    assert.equal(await page.getByLabel('Jämförelseperiod, månader').inputValue(),'36');
    await page.getByLabel('Körsträcka, km/år').fill('11990');
    await page.getByLabel('Andel laddning hemma, %').fill('40');
    assert.match(compact(await page.locator('.bilCostVariant').first().innerText()), /35 970 km/);
    assert.equal(await page.getByLabel('Andel laddning hemma, %').inputValue(),'40');
    assert.equal(await page.getByRole('cell',{name:'Kontantköp',exact:true}).count()+await page.getByRole('rowheader',{name:'Kontantköp',exact:true}).count(),1);
    await capture('kostnad');
    await page.goto(base+'/#din-korvecka',{waitUntil:'domcontentloaded'});
    await input.waitFor();
    await noWeek();
    await toggle.click();
    assert.equal(await input.inputValue(), 'Vilken når längst?');
    assert.equal(requests,0);
    // A catalogue metric has a local answer; submit a free-form need to exercise the 503 transport fixture.
    await submit.click();
    await page.locator('#dina-forslag .dRecommendation').first().waitFor();
    assert.equal(requests, 0, 'A catalogue question is answered without a model request');
    await input.fill('Jag söker en bil med lång räckvidd för pengarna.');
    // The result panel opens before the async mock transport necessarily runs.
    // Wait for the actual intercepted response, then still require exactly one request.
    await Promise.all([
      page.waitForResponse(response => new URL(response.url()).pathname === '/api/advisor' && response.status() === 503),
      submit.click(),
    ]);
    await page.locator('#dina-forslag').waitFor();
    assert.equal(requests, 1);
    const primaryNav = page.getByRole('navigation', { name: 'Huvudnavigation' });
    await primaryNav.getByRole('link', { name: 'Alla elbilar', exact: true }).click();
    await page.waitForURL('**/bilar');
    await primaryNav.getByRole('link', { name: 'Rådgivaren', exact: true }).click();
    await page.waitForURL(new URL('/#home-advisor-query',base).href);
    await noWeek();
    assert.equal(await featured.count(),1);
    assert(await input.evaluate(el=>el===document.activeElement));
    await page.getByRole('button',{name:'Pendlar 8 mil om dagen',exact:true}).click();
    assert.match(await input.inputValue(),/pendlar 8 mil/);
    assert.equal(requests, 1);
    assert.deepEqual(errors, []);
    await context.close();
    console.log(width + 'px: adviser visible, keyboard and axe clean, no removed module, independent ownership and adviser shortcut, no real AI calls');
  }
  const exactContext = await browser.newContext({viewport:{width:1440,height:900}});
  const exactPage = await exactContext.newPage();
  await exactContext.route('**/api/**',route=>route.abort());
  await exactPage.goto(base+'/bilar',{waitUntil:'domcontentloaded'});
  await exactPage.locator('.vehicleCatalog .carGrid > .vehicleCard').first().waitFor();
  for (const [title,asset] of [['BMW i4','bmw-i4-press-497a46b16ded.jpg'],['Ford Explorer','ford-explorer-press-050047452e4e.jpg']]) {
    const card=exactPage.locator('.vehicleCatalog .carGrid > .vehicleCard').filter({has:exactPage.locator('.vehicleCardTitle').filter({hasText:title})});
    assert.equal(await card.count(),1);
    assert((await card.locator('img').getAttribute('src')).endsWith(asset));
    await exactPage.goto(base+await card.locator('.homeVehiclePhoto').getAttribute('href'),{waitUntil:'domcontentloaded'});
    assert((await exactPage.locator('.vehicleHeroMedia img').getAttribute('src')).endsWith(asset));
    await exactPage.goto(base+'/bilar',{waitUntil:'domcontentloaded'});
    await exactPage.locator('.vehicleCatalog .carGrid > .vehicleCard').first().waitFor();
  }
  const creditPage = await exactPage.goto(base+'/kallor?post=bilder',{waitUntil:'domcontentloaded'});
  assert(creditPage.ok());
  const credits = exactPage.getByRole('region',{name:'Bildkällor',exact:true});
  for (const [title,author,url] of [
    ['Nye BMW i4 eDrive40.jpg','Fabian Kirchbauer','https://www.mynewsdesk.com/no/bmw-no/images/nye-bmw-i4-edrive40-dot-jpg-3037471'],
    ['2023_FORD_NewElectricExplorer_6','Ford Sverige / Hedin HMC Motor Company AB','https://www.mynewsdesk.com/se/ford/images/2023-ford-newelectricexplorer-6-2732259'],
  ]) {
    const entry = credits.getByRole('listitem').filter({ has: exactPage.getByRole('heading',{name:title,exact:true}) });
    assert((await entry.innerText()).includes(author));
    assert.equal(await entry.getByRole('link',{name:'Bildkälla',exact:true}).getAttribute('href'),url);
    assert.equal(await entry.getByRole('link',{name:'Manufacturer-media-use',exact:true}).getAttribute('href'),url);
  }
  await exactContext.close();
} finally {
  await browser.close();
}
