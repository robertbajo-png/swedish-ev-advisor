import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFile, mkdir, writeFile, rename, copyFile, constants } from 'node:fs/promises';
import { pathToFileURL } from 'node:url';
import { publicArticles } from '../src/news-presentation.js';
import { launchQaBrowser } from './qa_browser.mjs';

const root = new URL('../', import.meta.url);
const file = path => new URL(path, root);
const index = file('src/news-illustrations.json');
const digest = data => createHash('sha256').update(data).digest('hex');
const start = Date.parse('2026-12-12T00:00:00Z');
export function queue(records, registry) {
  return publicArticles(records).filter(row => Date.parse(row.published_at) >= start).map(row => {
    const saved = registry[row.slug];
    const {id, slug, title, intro, published_at} = row;
    assert(/^[a-z0-9-]+$/i.test(id) && typeof intro === 'string' && intro.trim());
    const key = digest(JSON.stringify([id, slug, title, intro, published_at]));
    const state = !saved ? 'new' : saved.key === key ? 'ready' : 'review';
    return {state, key, id, slug, title, intro, published_at};
  });
}
async function convert(source) {
  const bytes = await readFile(source);
  assert(bytes.subarray(0,8).toString('hex') === '89504e470d0a1a0a','Expected generated PNG');
  const browser = await launchQaBrowser();
  try {
    const page = await browser.newPage();
    return await page.evaluate(async data => {
      const img = new Image();
      img.src = 'data:image/png;base64,' + data;
      await img.decode();
      const {naturalWidth:width,naturalHeight:height} = img;
      if(width < 960 || width/height < 1.45 || width/height > 2.1) throw Error('Review image format');
      const canvas = document.createElement('canvas');
      canvas.width=width; canvas.height=height;
      canvas.getContext('2d').drawImage(img,0,0);
      return {width,height,url:canvas.toDataURL('image/webp',0.85)};
    },bytes.toString('base64'));
  } finally { await browser.close(); }
}
async function main([mode,key,source,alt,caption]) {
  const registry = JSON.parse(await readFile(index));
  for (const [slug, item] of Object.entries(registry)) {
    assert.equal(item.url,'/media/news/ai-'+item.key+'.webp');
    assert.equal(digest(await readFile(file('public'+item.url))),item.sha256,slug);
  }
  const response = await fetch('https://elbilsagenten.se/data/news_articles.json',{redirect:'error',signal:AbortSignal.timeout(20000)});
  assert(response.ok && !response.headers.get('cf-mitigated'),'Public news unavailable');
  const records = (await response.json()).records;
  assert(Array.isArray(records) && records.length);
  const items = queue(records,registry);
  if(mode==='list') return console.log(JSON.stringify(items));
  const item = items.find(row=>row.key===key);
  assert(item?.state==='new','Already processed or changed article. Review manually.');
  const folder=file('data/local/news-illustrations/');
  await mkdir(folder,{recursive:true});
  const claim=file('data/local/news-illustrations/'+key+'.json');
  if(mode==='claim') return writeFile(claim,JSON.stringify(item),{flag:'wx'});
  assert.equal(mode,'add');
  assert.deepEqual(JSON.parse(await readFile(claim)),item);
  assert(alt?.trim() && caption?.trim() && !/[<>]/.test(alt+caption));
  const image=await convert(source);
  assert(image.url.startsWith('data:image/webp;base64,'));
  const bytes=Buffer.from(image.url.split(',')[1],'base64');
  const sha256=digest(bytes);
  assert(!Object.values(registry).some(row=>row.sha256===sha256),'Duplicate illustration');
  await copyFile(source,file('data/local/news-illustrations/'+key+'.png'),constants.COPYFILE_EXCL);
  const url='/media/news/ai-'+key+'.webp';
  await writeFile(file('public'+url),bytes,{flag:'wx'});
  registry[item.slug]={...item,state:'reviewed',url,sha256,width:image.width,height:image.height,alt,
    caption:'AI-genererad illustration. '+caption,credit:'Elbilsagenten',kind:'ai-illustration'};
  const temp=file('src/news-illustrations.json.tmp');
  await writeFile(temp,JSON.stringify(registry,null,2)+'\n',{flag:'wx'});
  await rename(temp,index);
  console.log(JSON.stringify({slug:item.slug,sha256,size:bytes.length}));
}
if(process.argv[1] && import.meta.url===pathToFileURL(process.argv[1]).href)
  main(process.argv.slice(2)).catch(error=>{console.error(error.message);process.exitCode=1;});
