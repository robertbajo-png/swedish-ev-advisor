import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { parse } from 'parse5';
import { editorialNewsImage, topicNewsImage } from '../src/news-editorial-images.js';
import illustrations from '../src/news-illustrations.json' with { type: 'json' };
import approvals from '../src/news-illustration-reviews.json' with {type:'json'};
import { approved } from './news_illustration_review.mjs';

const root = 'dist';
const records = JSON.parse(await readFile(root + '/data/news_articles.json')).records;
const attr = (node, key) => node.attrs?.find(field => field.name === key)?.value;
const hasClass = (node, name) => (attr(node, 'class') || '').split(/\s+/).includes(name);
function* walk(node) {
  yield node;
  for (const child of node.childNodes || []) yield* walk(child);
}
const nodes = async path => [...walk(parse(await readFile(root + path, 'utf8')))];
const listing = await nodes('/nyheter/index.html');
const cards = new Map();
for (const card of listing.filter(node => hasClass(node, 'newsStory'))) {
  const elements = [...walk(card)];
  const link = elements.find(node => hasClass(node, 'newsReadLink'));
  cards.set(attr(link, 'href'), {image:elements.find(node => node.tagName === 'img'),elements});
}
const verified = new Set();
for (const article of records) {
  const primary = editorialNewsImage(article);
  const localBackup = topicNewsImage(article);
  for (const image of [primary, localBackup]) {
    if (image === illustrations[article.slug] && image?.kind === 'ai-illustration') {
      assert(approved(image,approvals[article.slug]),'Missing independent review: '+article.slug);
      assert(image.alt && image.credit && image.caption === 'AI-genererad illustration');
      assert.match(image.url, /^\/media\/news\/ai-[a-f0-9]{64}\.webp$/);
    } else assert(image?.alt && image.credit && image.source_url && image.license_url, 'Missing photo or attribution: ' + article.slug);
    assert([image.width, image.height].every(size => Number.isSafeInteger(size) && size > 0), 'Missing photo dimensions: ' + article.slug);
    if (!image.url.startsWith('/') || verified.has(image.url)) continue;
    assert.match(image.url, /^\/media\/[\w/-]+\.(?:webp|jpg|png)$/);
    assert.equal(createHash('sha256').update(await readFile(root + image.url)).digest('hex'), image.sha256, image.url);
    verified.add(image.url);
  }
  const route = '/nyheter/' + article.slug;
  const page = await nodes(route + '/index.html');
  const story = page.find(node => hasClass(node, 'journalArticle'));
  const figure = story?.childNodes.find(node => hasClass(node, 'journalImage'));
  const photo = figure?.childNodes.find(node => node.tagName === 'img');
  assert(photo && attr(photo, 'src') === primary.url && attr(photo, 'alt') === primary.alt, 'Missing rendered article photo: ' + route);
  assert(cards.has(route), 'Missing news card: ' + route);
  const cardPhoto = editorialNewsImage(article, { allowTopic: false });
  const {image:cardImage,elements} = cards.get(route);
  if (primary.kind === 'ai-illustration') {
    for (const nodes of [elements,[...walk(figure)]]) {
      const label=nodes.find(node=>node.tagName==='figcaption');
      assert(label,'Missing AI disclosure: '+route);
      assert.equal([...walk(label)].filter(n=>n.nodeName==='#text').map(n=>n.value).join('').trim(),primary.caption,route);
    }
  }
  if (cardPhoto) assert(cardImage && attr(cardImage, 'src') === cardPhoto.url && attr(cardImage, 'alt') === cardPhoto.alt, 'Missing specific news card photo: ' + route);
  else assert(!cardImage, 'No generic illustration on a text-only news card: ' + route);
}
console.log(JSON.stringify({ articlesWithVerifiedPhotos: records.length, localPhotoFiles: verified.size }));
