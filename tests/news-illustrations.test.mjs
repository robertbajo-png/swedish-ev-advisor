import assert from 'node:assert/strict';
import test from 'node:test';
import { readFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { queue } from '../scripts/news_illustrations.mjs';
import { editorialNewsImage } from '../src/news-editorial-images.js';
import registry from '../src/news-illustrations.json' with { type: 'json' };
import approvals from '../src/news-illustration-reviews.json' with {type:'json'};
import { approved } from '../scripts/news_illustration_review.mjs';

test('only new published articles enter the illustration queue, changes require review',()=>{
  const row = {slug:'test',id:'a',published_at:'2026-12-12T00:00:00Z',title:'Rubrik',intro:'Ingress'};
  assert.equal(queue([row],{})[0].state,'new');
  assert.equal(queue([{...row,status:'draft'},{...row,published_at:'2026-12-11T23:59:59Z'}],{}).length,0);
  const saved = {test:queue([row],{})[0]};
  assert.equal(queue([row],saved)[0].state,'ready');
  assert.equal(queue([{...row,title:'Ändrad'}],saved)[0].state,'review');
});

test('each AI file has a unique reviewed article, disclosure and verified bytes',async()=>{
  const hashes=new Set();
  for(const [slug, art] of Object.entries(registry)) {
    assert.equal(slug,art.slug);
    assert(approved(art,approvals[slug]),'Missing independent UI review: '+slug);
    assert(!approved({...art,caption:'Revised'},approvals[slug]));
    assert(!approved({...art,sha256:'changed'},approvals[slug]));
    assert.equal(queue([art],registry)[0].state,'ready');
    assert.equal(art.kind,'ai-illustration');
    assert.equal(art.url,'/media/news/ai-'+art.key+'.webp');
    assert.match(art.caption,/^AI-genererad illustration\. /);
    assert(art.alt && art.credit && !hashes.has(art.sha256));
    hashes.add(art.sha256);
    const bytes=await readFile(new URL('../public'+art.url,import.meta.url));
    assert.equal(createHash('sha256').update(bytes).digest('hex'),art.sha256);
    const {id,title,intro,published_at}=art;
    const row={id,title,intro,published_at,slug};
    assert.equal(editorialNewsImage(row,{allowTopic:false}),art);
    for(const field of Object.keys(row)) assert.notEqual(editorialNewsImage({...row,[field]:'changed'}),art);
    assert.equal(editorialNewsImage({...row,status:'draft'}),null);
  }
});
