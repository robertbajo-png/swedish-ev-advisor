import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFile,writeFile,rename } from 'node:fs/promises';
import { pathToFileURL } from 'node:url';
import registry from '../src/news-illustrations.json' with {type:'json'};
import approvals from '../src/news-illustration-reviews.json' with {type:'json'};

const hash = data => createHash('sha256').update(data).digest('hex');
export const binding = item => hash(JSON.stringify(item));
const report = item => new URL('../data/local/news-illustrations/'+item.key+'/ui.json',import.meta.url);
export async function proof(item) {
  const digest = binding(item);
  assert.equal(hash(await readFile(new URL('../public'+item.url,import.meta.url))),item.sha256);
  const screens = {};
  for(const name of ['lista','artikel']) for(const width of [390,1440]) {
    const file = name+'-'+width+'.png';
    screens[file]=hash(await readFile(new URL(file,report(item))));
  }
  return {digest,screens};
}
export async function record(item) {
  const result = await proof(item);
  await writeFile(report(item),JSON.stringify(result,null,2)+'\n');
  console.log('Review required',result.digest);
}
export function approved(item,receipt) {
  return receipt?.digest===binding(item) && receipt.reviewer==='independent-qa' &&
    /^[a-f0-9]{64}$/.test(receipt.screensSha256);
}
async function approve(slug,expected) {
  const item=registry[slug];
  assert(item && !approvals[slug],'Missing item or existing approval');
  const current=await proof(item);
  assert.equal(current.digest,expected,'Image or text changed');
  assert.deepEqual(current,JSON.parse(await readFile(report(item))),'Rerun the UI checks');
  const target=new URL('../src/news-illustration-reviews.json',import.meta.url);
  const temp=new URL(target.href+'.tmp');
  approvals[slug]={digest:expected,reviewer:'independent-qa',screensSha256:hash(JSON.stringify(current.screens))};
  await writeFile(temp,JSON.stringify(approvals,null,2)+'\n',{flag:'wx'});
  await rename(temp,target);
}
if(process.argv[1] && import.meta.url===pathToFileURL(process.argv[1]).href)
  await approve(process.argv[2],process.argv[3]);
