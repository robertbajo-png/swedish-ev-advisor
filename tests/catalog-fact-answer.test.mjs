import test from 'node:test';
import assert from 'node:assert/strict';
import {catalogFactAnswer} from '../src/catalog-fact-answer.js';
const cars = [
  {brand:'BMW', canonicalModel:'i4', model:'i4 eDrive40', canonicalKey:'bmw-i4', towingVerified:1600, rangeVerified:588},
  {brand:'Ford', canonicalModel:'Explorer', model:'Explorer', canonicalKey:'ford', towingVerified:null, rangeVerified:519},
];
test('Questions keep the named model and return a version-specific metric', () => {
  for(const prompt of ['Vad får BMW i4 dra?', 'BMW i4:s dragvikt', 'Vad har BMW i4 för dragvikt?', 'Vilken räckvidd har BMW i4?', 'Hur långt når i4 enligt WLTP?']) {
    const result = catalogFactAnswer(prompt,cars);
    assert.deepEqual(result.shortlist.map(item=>item.canonicalKey),['bmw-i4'],prompt);
    assert.match(result.shortlist[0].reasons[0],/1.600 kg|588 km/);
  }
  assert.match(catalogFactAnswer('Vad får Ford Explorer dra?',cars).shortlist[0].reasons[0],/uppgift saknas/);
});
test('Unknown subjects never recommend unrelated cars', () => {
  for(const prompt of ['Vilken räckvidd har Månbil X?', 'Vad får Månbil X dra?']) {
    assert.equal(catalogFactAnswer(prompt,cars).mode,'catalog_unknown');
    assert.deepEqual(catalogFactAnswer(prompt,cars).shortlist,[]);
  }
  assert.equal(catalogFactAnswer('Vi behöver plats för barnvagnen',cars),null);
});
test('Group questions follow the visible comparison in its selected order', () => {
  for (const prompt of ['Vilken räckvidd har bilarna?', 'Vad får båda dra?', 'Vilken drar tyngst släp?', 'Vilken når längst?']) {
    const result = catalogFactAnswer(prompt, cars, [cars[1],cars[0]], 'ditt jämförelseurval');
    assert.deepEqual(result.shortlist.map(item=>item.canonicalKey), ['ford','bmw-i4']);
    assert.match(result.summary, /Ford Explorer, BMW i4/);
  }
});
