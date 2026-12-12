import assert from 'node:assert/strict';
import { createServer } from 'vite';
import { launchQaBrowser } from './qa_browser.mjs';
import { mkdir } from 'node:fs/promises';
import registry from '../src/news-illustrations.json' with {type:'json'};

const slug=process.argv[2];
const item=registry[slug];
assert(item?.kind==='ai-illustration');
const response=await fetch('https://elbilsagenten.se/data/news_articles.json',{redirect:'error',signal:AbortSignal.timeout(20000)});
assert(response.ok);
const snapshot=await response.json();
assert(snapshot.records.some(r=>r.slug===slug));
const output='data/local/news-illustrations/'+item.key;
await mkdir(output,{recursive:true});
process.env.VITE_VEHICLE_DATA_MODE='snapshot';
const server=await createServer({server:{host:'127.0.0.1',port:0},logLevel:'error'});
const browser=await launchQaBrowser();
try {
  await server.listen();
  const origin='http://127.0.0.1:'+server.httpServer.address().port;
  for(const width of [390,1440]){
    const page=await browser.newPage({viewport:{width,height:900},serviceWorkers:'block'});
    await page.route('**/*',r=>{
      const url=new URL(r.request().url());
      if(url.origin!==origin||r.request().method()!=='GET')return r.abort();
      if(url.pathname==='/data/news_articles.json')return r.fulfill({json:snapshot});
      return r.continue();
    });
    for(const [name,path] of [['lista','/nyheter'],['artikel','/nyheter/'+slug]]){
      await page.goto(origin+path,{waitUntil:'domcontentloaded'});
      const figure=page.locator((name==='lista'?'.newsStory':'.journalArticle')+' > .journalImage').filter({has:page.locator('img[src="'+item.url+'"]')}).first();
      await figure.waitFor({timeout:15000});
      await figure.scrollIntoViewIfNeeded();
      await figure.locator('img').evaluate(i=>i.decode());
      assert(await figure.locator('figcaption').isVisible());
      assert((await figure.innerText()).includes(item.caption));
      assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
      await figure.screenshot({path:output+'/'+name+'-'+width+'.png'});
      console.log(name,width,'ok');
    }
    await page.close();
  }
} finally { await browser.close(); await server.close(); }
