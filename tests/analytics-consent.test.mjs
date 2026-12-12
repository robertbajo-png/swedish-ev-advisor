import assert from 'node:assert/strict';
import test from 'node:test';
import { createAnalytics, readConsent, pageForRoute, CONSENT_KEY, GA4_ID } from '../src/analytics.js';
const now = () => 1800000000000;
function fixture() {
  const storage = new Map(), scripts = [], cookies = [];
  const doc = { referrer:'https://www.google.com/search?q=PRIVATE', querySelector:()=>null,
    createElement:()=>({}), head:{appendChild:s=>scripts.push(s)},
    get cookie(){return '_ga=x; functional=x';},set cookie(value){cookies.push(value);} };
  const win = { document:doc,location:{hostname:'elbilsagenten.se'},
    localStorage:{ getItem:key=>storage.get(key)??null,setItem:(key,value)=>storage.set(key,value) } };
  const tracker = createAnalytics(win,now);
  const commands = () => (win.dataLayer || []).map(args=>Array.from(args));
  const events = () => commands().filter(args=>args[0]==='event');
  return {win,tracker,scripts,cookies,commands,events,storage};
}
test('unset or denied consent sends nothing and loads no tag',()=>{
  const f=fixture();f.tracker.setPage(pageForRoute({type:'home'}));
  assert.equal(f.tracker.restore(),null);
  f.tracker.track({token:{},kind:'search',source:'manual',phase:'started'});
  f.tracker.choose('denied');
  assert.equal(f.scripts.length,0);assert.equal(f.commands().length,0);
  assert.equal(readConsent(f.win,now()),'denied');
});
test('grant enables one tag and one sanitized pageview per route',()=>{
  const f=fixture(), page=pageForRoute({type:'home',prompt:'PRIVATE'});
  f.tracker.setPage(page);f.tracker.choose('granted');f.tracker.setPage(page);
  assert.equal(f.scripts.length,1);assert.equal(f.scripts[0].referrerPolicy,'no-referrer');
  assert.equal(f.win['ga-disable-'+GA4_ID],false);
  assert.equal(f.events().filter(x=>x[1]==='page_view').length,1);
  f.tracker.setPage(pageForRoute({type:'cars',query:'PRIVATE'}));
  assert.equal(f.events().filter(x=>x[1]==='page_view').length,2);
  assert(!JSON.stringify(f.commands()).includes('PRIVATE'));
  const config=f.commands().find(x=>x[0]==='config')[2];
  assert.equal(config.send_page_view,false);assert.equal(config.allow_google_signals,false);
  assert.equal(config.allow_ad_personalization_signals,false);
  assert.equal(pageForRoute({type:'car',slug:'private-person'}),null);
  assert.equal(pageForRoute({type:'car'},{id:'kia-ev3'}).page_location,'https://elbilsagenten.se/bilar/kia-ev3');
});
test('one completion per recorded request; no retroactive or raw input tracking',()=>{
  const f=fixture();f.tracker.setPage(pageForRoute({type:'home'}));
  const old={token:{},kind:'search',source:'manual'};
  f.tracker.track({...old,phase:'started'});f.tracker.choose('granted');
  f.tracker.track({...old,phase:'completed'});
  const request={token:{},kind:'search',source:'manual',prompt:'PRIVATE'};
  f.tracker.track({...request,phase:'started'});f.tracker.track({...request,phase:'completed'});f.tracker.track({...request,phase:'completed'});
  const compare={token:{},kind:'compare',source:'manual'};
  f.tracker.track({...compare,phase:'started'});f.tracker.track({...compare,phase:'fallback'});
  assert.deepEqual(f.events().map(x=>x[1]),['page_view','ai_search_started','ai_search_completed','ai_compare_started','ai_compare_fallback']);
  assert(!JSON.stringify(f.commands()).includes('PRIVATE'));
});
test('withdrawal disables measurement, removes GA cookies, invalidates pending requests',()=>{
  const f=fixture();f.tracker.choose('granted');
  const req={token:{},kind:'search',source:'manual'};
  f.tracker.track({...req,phase:'started'});f.tracker.choose('denied');
  const count=f.events().length;f.tracker.track({...req,phase:'completed'});
  f.tracker.setPage(pageForRoute({type:'cars'}));
  assert.equal(f.events().length,count);assert.equal(f.win['ga-disable-'+GA4_ID],true);
  assert(f.cookies.some(v=>v.startsWith('_ga=')));assert(f.cookies.every(v=>!v.startsWith('functional=')));
  f.tracker.choose('granted');f.tracker.track({...req,phase:'completed'});
  assert.equal(f.scripts.length,1);assert(!f.events().some(v=>v[1]==='ai_search_completed'));
});
test('expired or invalid choices fail closed; restore valid grant',()=>{
  const f=fixture();f.storage.set(CONSENT_KEY,JSON.stringify({choice:'granted',expires:now()-1}));
  assert.equal(f.tracker.restore(),null);assert.equal(f.scripts.length,0);
  f.storage.set(CONSENT_KEY,JSON.stringify({choice:'granted',expires:now()+1000}));
  f.tracker.setPage(pageForRoute({type:'home'}));assert.equal(f.tracker.restore(),'granted');assert.equal(f.scripts.length,1);
});
