import assert from 'node:assert/strict';
import { mkdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import AxeBuilder from '@axe-core/playwright';
import { launchQaBrowser } from './qa_browser.mjs';

const base = new URL(process.env.DESIGN_D_URL || 'http://127.0.0.1:5186');
assert.equal(base.hostname, '127.0.0.1', 'QA must not target a public deployment');
const out = 'data/local/design-d/qa';
await mkdir(out, { recursive: true });
const browser = await launchQaBrowser();
const checks = [];
const axeIssues = [];
const sectionCaptureStyle = '.bilHeader, .vehicleCompareBar, .skipLink:not(:focus) { visibility: hidden !important }';
const target = 'Vi söker en familjebil under 700 000 kr med minst 400 km räckvidd. Jag vill också kunna välja mellan olika bilversioner och kontrollera uppgifterna hos tillverkaren innan jag bestämmer mig.';

try {
  for (const [width, height] of [[320,740], [390,844], [820,1180], [1440,1000]]) {
    const context = await browser.newContext({ viewport:{width,height}, reducedMotion:'reduce' });
    const page = await context.newPage();
    const errors = [];
    const blocked = [];
    page.on('pageerror', error => errors.push(error.message));
    await page.route('**/*', route => {
      const request = route.request();
      const url = new URL(request.url());
      if (url.origin === base.origin && request.method() === 'GET') return route.continue();
      blocked.push(url.pathname);
      return route.abort();
    });
    const overflow = async name => assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), name + ' overflow at ' + width);
    const shot = async name => {
      await page.evaluate(() => document.fonts.ready);
      await page.screenshot({path:join(out,width + '-' + name + '.png')});
    };
    const decodePhotos = selector => page.locator(selector).evaluateAll(async images => Promise.all(images.map(async image => {
      image.loading = 'eager';
      await image.decode();
      return image.naturalWidth;
    })));

    await page.goto(base.href, { waitUntil:'domcontentloaded' });
    const query = page.getByRole('textbox', {name:'Din fråga om elbilar'});
    const submit = page.getByRole('button', {name:'Visa råd',exact:true});
    await submit.waitFor();
    assert.equal(await page.locator('h1:visible').count(),1);
    assert.equal(await page.locator('.dResults').count(),0);
    assert.equal(await page.locator('[data-d-control]').count(),0,'No assumed budget or range');
    assert(await page.locator('.dCatalogPreview a[href^="/bilar/"]').count());
    await overflow('start');
    await shot('start');

    await page.getByRole('button',{name:'Pendlar 8 mil om dagen'}).click();
    assert.match(await query.inputValue(),/pendlar 8 mil/);
    assert.equal(await query.evaluate(node => node === document.activeElement),true);
    await query.fill(target);
    await page.locator('[data-d-control=budget]').press('Enter');
    const slider = page.getByRole('slider');
    assert.match(await slider.getAttribute('aria-valuetext'),/700/);
    if (width < 760) {
      const bounds = await slider.boundingBox();
      const bar = await page.getByRole('navigation',{name:'Huvudnavigation'}).boundingBox();
      assert(bounds.y >= 0 && bounds.y + bounds.height <= bar.y, 'Focused slider stays above the fixed menu');
    }
    await slider.press('ArrowRight');
    assert.match(await slider.getAttribute('aria-valuetext'),/701/);
    await slider.press('Escape');
    assert.equal(await page.locator('[data-d-control=budget]').getAttribute('aria-expanded'),'false');
    await submit.click();
    const lead = page.locator('.dLeadCar');
    await lead.waitFor({timeout:15000});
    const matchCount = Number((await page.locator('#advisor-results-title').innerText()).match(/^\d+/)?.[0]);
    assert(matchCount >= 1);
    await overflow('answer');
    await shot('answer');

    const leadNotes = await page.locator('.dAnswerLead .dLeadFootnote a').evaluateAll(links => links.map(link => link.getAttribute('href')));
    assert(leadNotes.length >= 1 && leadNotes.every(href => /^#k\d+$/.test(href)),'The answer summary cites its sources with footnotes');
    assert.doesNotMatch(await page.locator('.dResults').innerText(),/\d{4} (?:kg|km|kr|kW|l)\b/,'Numbers use Swedish thousand separators');
    const sources = page.locator('.dClaimSources').getByRole('link',{name:/Källa \d+/});
    const hitAreas = [];
    for (const link of await sources.all()) {
      hitAreas.push(await link.evaluate(node => {
        node.scrollIntoView({block:'center',behavior:'instant'});
        const {left,right,top,bottom,width,height} = node.getBoundingClientRect();
        const edge = [[left-7,top-11],[right+7,top-11],[left-7,bottom+11],[right+7,bottom+11]];
        return { width:width+16,height:height+24,oneLine:node.querySelector('b').offsetHeight===node.offsetHeight,
          hit:edge.every(([x,y]) => node.contains(document.elementFromPoint(x,y))) };
      }));
    }
    assert(hitAreas.length >= Math.min(3,matchCount) && hitAreas.every(area => area.width >= 44 && area.height >= 44 && area.oneLine && area.hit),
      'Each labelled source link has a real, non-overlapping 44px touch target');
    const itemLayout = await page.locator('.dRecommendation').evaluateAll(async cards => {
      const height = card => [...card.querySelectorAll('p')].map(p => p.getBoundingClientRect().height);
      return Promise.all(cards.map(async card => {
        const prose = card.querySelectorAll('.dCarReason,.dCompromise');
        const price = card.querySelector('.dPrice strong').textContent.replace(/\s+/g,' ');
        const sourceRow = card.querySelector('.dClaimSources');
        const before = height(card);
        if (sourceRow) sourceRow.style.display = 'none';
        const after = height(card);
        if (sourceRow) sourceRow.style.display = '';
        const image = card.querySelector('.dCarPhoto img');
        if (image) { image.loading = 'eager'; await image.decode(); }
        const frame = image?.parentElement.getBoundingClientRect();
        return {
          lineChange:Math.max(...before.map((px,i) => Math.abs(px-after[i])),0),
          prices:[...card.querySelectorAll('.dPrice strong')].length,
          repeated:/\d/.test(price) && [...prose].some(p=>p.textContent.replace(/\s+/g,' ').includes(price)),
          border:getComputedStyle(card).borderTopWidth,
          photoGutter:frame ? Math.abs(frame.width-image.getBoundingClientRect().width) / frame.width : null,
          alternative:card.classList.contains('dAlternativeCar'),
          photoAspect:frame ? Math.abs(frame.height-frame.width*(card.classList.contains('dAlternativeCar') ? 9/16 : image.naturalHeight/image.naturalWidth)) : null,
        };
      }));
    });
    for (const item of itemLayout) {
      assert(item.lineChange <= 1 && item.prices === 1 && !item.repeated && item.border === '0px');
      if (item.photoAspect != null) assert(item.photoAspect <= 1 && item.photoGutter <= 0.16,item.alternative ? 'Alternatives share one 16:9 photo frame' : 'Natural frame without side mattes');
    }
    const source = lead.getByRole('link',{name:/Källa \d+/}).first();
    await source.press('Enter');
    assert(await page.locator('.dSources details').evaluate(node => node.open));
    assert.match(await page.evaluate(() => document.activeElement.id),/^k\d+$/);
    await page.locator('.dSources li:focus').getByRole('button',{name:'Tillbaka till uppgiften'}).click();
    assert(await source.evaluate(node => node === document.activeElement));
    const chart = page.locator('.dMeasurement');
    const groups = chart.locator('.dMeasurementGroup:visible');
    const toggle = chart.getByRole('button',{name:'Visa övriga mätvärden'});
    const mobileChart = width <= 600;
    const chartHeight = (await chart.boundingBox()).height;
    const visibleBefore = await groups.count();
    assert.equal(visibleBefore,mobileChart ? 2 : 5);
    if (mobileChart) {
      assert.deepEqual(await groups.locator('h3').allTextContents(),['Pris','Räckvidd WLTP']);
      assert.equal(await groups.locator('.dTrack').count(),6);
      if (width === 390) assert(chartHeight <= height,'Two user requirements fit within one screen');
      await toggle.press('Enter');
      assert.equal(await groups.count(),5);
      assert.equal(await chart.getByRole('button',{name:'Visa färre mätvärden'}).getAttribute('aria-expanded'),'true');
      if (width === 390) await chart.screenshot({path:join(out,'390-chart-expanded.png'),style:sectionCaptureStyle});
    } else assert.equal(await toggle.count(),0,'All measurements are visible on larger screens');
    const models = await page.locator('.dRecommendation').evaluateAll(nodes => nodes.map(node => node.dataset.model));
    assert.equal(new Set(models).size,models.length,'No duplicate models in advice');
    const charts = await page.locator('.dMeasurementGroup').evaluateAll(nodes => nodes.map(group => ({
      widths: [...group.querySelectorAll('.dTrack')].map(e => e.getBoundingClientRect().width),
      markers: [...group.querySelectorAll('.dTarget')].map(e => e.getBoundingClientRect().x),
      types: [...group.querySelectorAll('.dMeasureValue small')].map(e => e.textContent),
    })));
    for (const {widths,markers} of charts) {
      assert(Math.max(...widths)-Math.min(...widths) < 0.1,'Shared track width');
      if (markers.length) assert(Math.max(...markers)-Math.min(...markers) < 0.1,'Aligned requirement marker');
    }
    assert.equal(charts[0].types.length,models.length);
    assert(charts[0].types.every(type => /pris|erbjudande/i.test(type)));
    if (mobileChart) {
      await chart.getByRole('button',{name:'Visa färre mätvärden'}).press('Space');
      assert.equal(await groups.count(),2);
      assert.equal(await toggle.getAttribute('aria-expanded'),'false');
    }
    const alternatives = await page.locator('.dAlternativeCar').evaluateAll(items => items.map(card => ({
      height:card.getBoundingClientRect().height,
      width:card.getBoundingClientRect().width,
      copy:card.querySelector('.dCarReason').getBoundingClientRect().width,
    })));
    if (width < 760) assert(alternatives.every(card => card.copy >= card.width - 1 && card.height < 649),'Compact alternatives use full width for longer copy');
    if (width === 390 || width === 1440) {
      for (const [name,selector] of [['whole-answer','.dResults'],['alternatives','.dAlternatives'],['chart','.dMeasurement']]) {
        await page.locator(selector).screenshot({path:join(out,width + '-' + name + '.png'),style:sectionCaptureStyle});
      }
      const { violations } = await new AxeBuilder({page}).withTags(['wcag2a','wcag2aa','wcag21a','wcag21aa']).analyze();
      axeIssues.push(...violations.map(({id,nodes}) => ({width,id,nodes:nodes.map(n=>n.target)})));
    }

    await page.getByRole('link',{name:'Visa alla ' + matchCount,exact:true}).click();
    await page.waitForURL(/\/bilar\?krav=/);
    await page.locator('.dFiltered').waitFor();
    await page.locator('.vehicleCard').first().waitFor();
    await overflow('catalog');
    await shot('catalog');
    await page.locator('.vehicleCard').first().getByRole('link',{name:/Detaljer|Läs om/i}).first().click();
    await page.waitForURL(/\/bilar\//);
    await page.locator('.vehicleDetailHero').waitFor();
    await overflow('detail');
    await shot('detail');

    const nav = page.getByRole('navigation',{name:'Huvudnavigation'});
    await nav.getByRole('link',{name:'Rådgivaren',exact:true}).click();
    await page.locator('.dLeadCar').waitFor();
    assert(await query.evaluate(node => node === document.activeElement), 'Return to the advisor keeps the answer and focuses the question');
    await page.getByRole('button',{name:'Öppna hela jämförelsen med ägandekostnad'}).click();
    await page.locator('.comparisonTable').waitFor();
    await overflow('compare');
    await shot('compare');

    await nav.getByRole('link',{name:'Rådgivaren',exact:true}).click();
    if (width === 390) {
      await page.reload();
      await query.fill('Vi söker en familjebil med minst 500 liter bagage och snabbladdning på minst 150 kW.');
      await submit.click();
      await lead.waitFor();
      await chart.waitFor();
      assert.deepEqual(await groups.locator('h3').allTextContents(),['Bagage','Snabbladdning DC']);
      assert.deepEqual((await groups.locator('p').allTextContents()).map(label=>label.replace(/\s/g,' ')),['Minst 500 l','Minst 150 kW']);
      assert.equal(await groups.locator('.dTarget').count(),6);
      await toggle.press('Enter');
      assert.equal(await groups.count(),5);
      await overflow('explicit luggage and charging requirements');
    }
    await query.fill('Högst 100 000 kr, minst 900 km och dra ett släp på 3500 kg.');
    await page.getByText('Frågan har ändrats.',{exact:false}).waitFor();
    await submit.click();
    await page.getByRole('heading',{name:'Ingen version klarar alla krav.'}).waitFor();
    assert.equal(await page.locator('.dRecommendation').count(),0);
    await overflow('no results');
    await shot('no-results');

    await nav.getByRole('link',{name:'Nyheter',exact:true}).click();
    await page.locator('.dNewsCard').first().waitFor();
    assert(await page.getByRole('link',{name:'RSS',exact:true}).count());
    await overflow('news');
    await shot('news');
    const news = await page.locator('.dNewsCard').evaluateAll(items => ({
      total:items.length, textCards:items.filter(card => !card.querySelector('figure')).length,
      hasEmptyPlaceholders:items.some(card => card.querySelector('.dNewsPhotoEmpty')),
    }));
    assert.deepEqual(news,{total:11,textCards:3,hasEmptyPlaceholders:false});
    const newsPhotos = await decodePhotos('.dNewsCard figure img');
    assert.equal(newsPhotos.length,8);
    assert(newsPhotos.every(pixels => pixels > 0),'All eight news photos decode');
    const newsRatios = await page.locator('.dNewsCard figure img').evaluateAll(images => images.map(image => image.getBoundingClientRect().width / image.getBoundingClientRect().height));
    assert(newsRatios.every(ratio => Math.abs(ratio - 1.5) < 0.02),'News photos share one 3:2 frame');
    if (width === 390 || width === 1440) {
      await page.locator('.dNewsGrid').screenshot({path:join(out,width + '-whole-news.png'),style:sectionCaptureStyle});
    }
    await page.locator('.newsStoryTitle a').first().click();
    await page.locator('.newsArticleHeader h1').waitFor();
    await overflow('article');
    await shot('article');
    if (width === 390 || width === 1440) {
      await page.goto(new URL('/bilar/polestar-3-performance/',base).href);
      const photo = page.locator('.vehicleHeroMedia img');
      await photo.waitFor();
      assert.match(await photo.getAttribute('src'),/polestar-3-iaa-2025-82a333ff71c2\.jpg$/);
      assert.deepEqual(await decodePhotos('.vehicleHeroMedia img'),[1280]);
      assert.equal(await photo.evaluate(node => getComputedStyle(node).objectFit),'contain');
      await page.getByText('Arkivbild · Polestar 3 vid IAA Mobility 2025.',{exact:false}).first().waitFor();
      await shot('polestar-3-full-photo');
      await page.getByRole('contentinfo').getByRole('link',{name:'Källor och bilder'}).click();
      const credit = page.getByRole('listitem').filter({has:page.getByRole('heading',{name:'Polestar 3 IAA 2025 DSC 1751.jpg'})});
      assert.match(await credit.innerText(),/Alexander Migl \/ Wikimedia Commons/);
      assert.match(await credit.getByRole('link',{name:'Bildkälla'}).getAttribute('href'),/File:Polestar_3_IAA_2025_DSC_1751\.jpg$/);
      assert.equal(await credit.getByRole('link',{name:'CC BY-SA 4.0'}).getAttribute('href'),'https://creativecommons.org/licenses/by-sa/4.0/');
    }
    if (width < 760) assert.equal(await nav.evaluate(node => getComputedStyle(node).position),'fixed');
    if (width === 390) {
      await page.setViewportSize({width:390,height:390});
      await nav.getByRole('link',{name:'Rådgivaren',exact:true}).click();
      await query.fill(target.repeat(3));
      await page.locator('[data-d-control=budget]').press('Enter');
      const shortControl = await slider.boundingBox();
      const shortMenu = await nav.boundingBox();
      assert(shortControl.y >= 0 && shortControl.y + shortControl.height <= shortMenu.y, 'Budget editor is visible even in a short mobile viewport');
      await slider.press('Escape');
    }
    const redirect = await context.request.get(new URL('/radgivare/?bil=kia-ev2',base).href,{maxRedirects:0});
    assert.equal(redirect.status(),301);
    assert.equal(redirect.headers().location,'/?bil=kia-ev2');
    assert.deepEqual(errors,[]);
    assert.deepEqual(blocked,[]);
    checks.push({width,height,matchCount,models,chartHeight,visibleBefore,hitAreas,itemLayout,charts,alternatives,news,result:'passed'});
    await context.close();
  }
} finally {
  await browser.close();
  await writeFile(join(out,'report.json'),JSON.stringify({checks,axeIssues},null,2));
}
assert.deepEqual(axeIssues,[], 'Accessibility regressions');
console.log('D: advisor, catalog, vehicle details, comparison, news and redirect on four viewports; axe on mobile and desktop.');
