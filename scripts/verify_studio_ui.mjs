// Run against the default local preview with the public catalog snapshot.
import assert from 'node:assert/strict';
import { mkdir, readdir, readFile } from 'node:fs/promises';
import { gzipSync } from 'node:zlib';
import AxeBuilder from '@axe-core/playwright';
import { launchQaBrowser } from './qa_browser.mjs';
import { assertVehiclePhotoFrame } from './qa_vehicle_photo_frame.mjs';

const origin = new URL(process.env.PUBLIC_CONTENT_QA_URL || 'http://127.0.0.1:5174').origin;
assert(['localhost', '127.0.0.1'].includes(new URL(origin).hostname), 'Local preview only');
const assets = new URL('../dist/assets/', import.meta.url);
const files = await readdir(assets);
for (const [suffix, limit] of [['.js', 136], ['.css', 30]]) {
  const bundle = files.filter(name => name.endsWith(suffix));
  assert(bundle.length, 'Missing ' + suffix + ' bundle');
  const bytes = await Promise.all(bundle.map(async name => gzipSync(await readFile(new URL(name, assets))).length));
  const size = bytes.reduce((sum, n) => sum + n, 0);
  assert(size < limit * 1024, suffix + ' gzip budget exceeded: ' + size);
}
const browser = await launchQaBrowser();
const errors = [];
const kia = 'kia-ev2-fwd-long-range-5-sits';
const gt = 'kia-ev2-gt-line-fwd-long-range-5-sits';
const renault = 'renault-5-techno-52-kwh';
const prices = async page => page.locator('.comparisonVehicle p').evaluateAll(nodes =>
  nodes.map(node => node.innerText.replace(/\s/g, '')).filter(text => /\d+kr/.test(text)));

async function open(width, height) {
  const context = await browser.newContext({ viewport: { width, height }, reducedMotion: 'reduce' });
  await context.route('**/*', route => {
    const req = route.request();
    const url = new URL(req.url());
    if (url.origin !== origin || req.method() !== 'GET' || url.pathname.startsWith('/api/')) return route.abort();
    return route.continue();
  });
  const page = await context.newPage();
  page.setDefaultTimeout(10000);
  page.on('pageerror', error => errors.push(error.message));
  return page;
}

async function visit(page, path = '/') {
  const response = await page.goto(origin + path, { waitUntil: 'networkidle', timeout: 30000 });
  assert(response.ok(), path);
  await page.locator('.studio .stHeader').waitFor();
  await page.evaluate(() => document.fonts.ready);
  assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), path + ' overflow');
}

async function checkStudioLayout(page) {
  const { width } = page.viewportSize();
  const problems = await page.evaluate(() => {
    const issues = [];
    const el = selector => document.querySelector(selector);
    const box = selector => el(selector).getBoundingClientRect();
    const panel = box('.stKeyline');
    const transition = box('.stHero').bottom - parseFloat(getComputedStyle(el('.stHero')).getPropertyValue('--st-overlap'));
    if (innerWidth >= 1280) {
      // The visible car starts about 11% into the Polestar studio image.
      const photo = box('.stHeroMedia img');
      if (box('.stAsk').right > photo.left + photo.width * .11) issues.push('query over car');
    }
    if (panel.top >= transition || panel.bottom <= transition) issues.push('panel placement');
    if (box('.stChips').bottom > panel.top || box('.stCredit').bottom > panel.top ||
        panel.bottom > box('#st-katalog').top) issues.push('overlap');
    if ([...document.querySelectorAll('.stKeyline div, .stAsk, .stChips, .stGrid')].some(node =>
      node.scrollWidth > node.clientWidth + 1)) issues.push('overflow');
    for (const selector of ['.stAsk', '.stAsk button', '.stKeyline', '.stCard', '.stFilters button']) {
      const style = getComputedStyle(el(selector));
      if (parseFloat(style.borderTopLeftRadius) < 10) issues.push(selector + ' corners');
      if (style.animationName !== 'none' || parseFloat(style.transitionDuration) > .001) issues.push(selector + ' motion');
    }
    return issues;
  });
  assert.deepEqual(problems, [], 'Studio layout at ' + width + 'px: ' + problems.join(', '));
  if (width === 390 || width === 1440) {
    await mkdir('data/local/design-qa', { recursive: true });
    await page.screenshot({ fullPage: true, path: 'data/local/design-qa/studio-' + width + '.png',
      clip: { x: 0, y: 0, width, height: Math.ceil(await page.locator('.stCardImage').first().evaluate(el => el.getBoundingClientRect().bottom)) } });
  }
}

async function checkA11y(page, label) {
  const { violations } = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).analyze();
  for (const violation of violations) errors.push([label, violation.id, violation.nodes[0].target, violation.nodes[0].failureSummary]);
}

async function checkComparison(page, ids, expected) {
  await visit(page, '/jamfor');
  for (const id of ids) await page.selectOption('#comparison-add-car', id);
  const before = await prices(page);
  assert.equal(before.length, ids.length);
  expected.forEach((value, i) => assert(before[i].includes(value), before.join(', ')));
  await page.locator('header .stWordmark').click();
  const columns = page.locator('.stTable thead th[scope="col"]');
  await columns.nth(ids.length).waitFor();
  assert.equal(await columns.count(), ids.length + 1);
  const table = (await page.locator('.stTable tbody tr').first().innerText()).replace(/\s/g, '');
  for (const value of expected) assert(table.includes(value), table);
  await page.locator('.stTableFoot button').click();
  await page.locator('.comparisonVehicle').nth(ids.length - 1).waitFor();
  assert.deepEqual(await prices(page), before, 'The same trims must survive the home comparison');
}

try {
  const desktop = await open(1440, 900);
  await visit(desktop);
  await checkStudioLayout(desktop);
  const logo = desktop.getByRole('link', { name: 'Elbilsagenten, startsidan', exact: true });
  assert.equal(await logo.getAttribute('href'), '/');
  assert.deepEqual(await desktop.locator('.stWordmark').allTextContents(), ['Elbilsagenten', 'Elbilsagenten']);
  assert.equal(await logo.locator('b').textContent(), 'Elbils');
  assert.equal(await logo.locator('b span').textContent(), 'i');
  assert.deepEqual(await desktop.locator('.stWordmark').evaluateAll(marks => marks.map(mark => [
    getComputedStyle(mark).fontWeight, getComputedStyle(mark.querySelector('b')).fontWeight,
  ])), [['380', '795'], ['380', '795']]);
  assert.equal(await desktop.locator('.stCard').count(), 6);
  assert.equal(await desktop.locator('.stShowAll').getAttribute('href'), '/bilar');
  const trend = desktop.locator('.stCard').filter({ has: desktop.locator('a[href="/bilar/volkswagen-id-3-neo-trend"]') });
  assert.deepEqual(await trend.locator('dd').allTextContents(), ['417 km', '383 l', '100 kW']);
  assert.match(await trend.innerText(), /DC-laddning/);
  await checkA11y(desktop, 'home');
  await desktop.emulateMedia({ reducedMotion: 'no-preference' });
  assert(await desktop.locator('.stCard').first().evaluate(card => parseFloat(getComputedStyle(card).transitionDuration) > 0));
  await desktop.emulateMedia({ reducedMotion: 'reduce' });
  await desktop.locator('.stFilters button').filter({ hasText: '430 km' }).click();
  const card = desktop.locator('.stCard').filter({ hasText: 'Kia EV2' });
  assert.equal(await card.locator('a').getAttribute('href'), '/bilar/' + kia);
  assert.match(await card.innerText(), /453 km/);
  await card.locator('.stCompare').click();
  assert.equal(await card.locator('.stCompare').getAttribute('aria-pressed'), 'true');
  await card.scrollIntoViewIfNeeded();
  const photo = await card.locator('img').boundingBox();
  await desktop.mouse.click(photo.x + photo.width / 2, photo.y + photo.height / 2);
  await desktop.waitForURL('**/bilar/' + kia);
  const compare = desktop.locator('.vehicleHeroActions .uiPrimary');
  assert.equal(await compare.getAttribute('aria-pressed'), 'true');
  await assertVehiclePhotoFrame(desktop, 'desktop');
  await checkA11y(desktop, 'car');
  await visit(desktop, '/bilar');
  await checkA11y(desktop, 'listing');
  const picker = desktop.locator('.vehicleVariantPicker select').first();
  const choice = await picker.locator('option').nth(1).getAttribute('value');
  await picker.selectOption(choice);
  assert.equal(await desktop.locator('.vehicleCard').filter({ has: desktop.locator('select option:checked[value="' + choice + '"]') })
    .locator('.vehicleCardTitle a').getAttribute('href'), '/bilar/' + choice);
  const comparePage = await open(1280, 800);
  await checkComparison(comparePage, [gt, renault], ['459900kr', '414900kr']);
  await checkA11y(comparePage, 'comparison');
  const sameModel = await open(390, 844);
  await checkComparison(sameModel, [kia, gt], ['381000kr', '459900kr']);
  await sameModel.selectOption('#comparison-add-car', renault);
  await sameModel.locator('header .stWordmark').click();
  assert.equal(await sameModel.locator('.stTable thead th').count(), 4);
  assert(await sameModel.locator('.stCompare').filter({ hasText: 'Ersätt första valet' }).count() > 0);
  assert(await sameModel.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  const mobile = await open(390, 844);
  await visit(mobile);
  for (const width of [900, 1024, 1280, 320, 370, 390, 768]) {
    await mobile.setViewportSize({ width, height: 844 });
    await checkStudioLayout(mobile);
    if (width >= 900) continue;
    assert(await mobile.evaluate(() => {
      const box = selector => document.querySelector(selector).getBoundingClientRect();
      const logo = box('.stHeader .stWordmark');
      const action = box('.stHeader .stCta');
      return logo.right <= action.left && logo.top < action.bottom && action.top < logo.bottom &&
        document.documentElement.scrollWidth <= innerWidth &&
        box('.stHeroMedia img').bottom <= box('#home-heading').top &&
        box('.stHeader').bottom <= box('.stHeroMedia img').top + 1;
    }), 'Unobstructed image at ' + width);
  }
  await mobile.setViewportSize({ width: 390, height: 844 });
  await mobile.locator('.stCta').click();
  assert.equal(await mobile.evaluate(() => document.activeElement.id), 'home-advisor-query');
  await mobile.locator('.stChips button').first().click();
  await mobile.locator('.stAsk button').click();
  await mobile.locator('.dLeadCar img').waitFor();
  await mobile.waitForFunction(() => {
    const { top } = document.querySelector('#advisor-results-title').getBoundingClientRect();
    return top >= document.querySelector('.stHeader').getBoundingClientRect().bottom && top < innerHeight / 2;
  });
  assert.equal(await mobile.locator('.dAlternativeCar').count(), 2);
  assert.equal(await mobile.locator('.dSources details[open]').count(), 0);
  await checkA11y(mobile, 'advisor');
  await visit(mobile, '/bilar/' + kia);
  await assertVehiclePhotoFrame(mobile, 'mobile');
  await visit(desktop, '/nyheter');
  assert(await desktop.locator('.stJournal .newsStory').count() >= 2);
  await checkA11y(desktop, 'news');
  await desktop.locator('.stJournal .newsStoryTitle a').first().click();
  await desktop.waitForURL('**/nyheter/*');
  await checkA11y(desktop, 'article');
  assert.deepEqual(errors, []);
  console.log('Studio: hero, advisor, range filter, variant selection, comparison, article, axe OK. No external API calls.');
} finally {
  await browser.close();
}
