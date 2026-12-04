import assert from 'node:assert/strict';
import { test } from 'node:test';
import { displayModelName, displayVariantName, vehicleSlug } from '../src/vehicle-names.js';

test('keeps a clean name without changing the indexed URL', () => {
  const examples = [
    ['BMW', 'i4', 'i4 eDrive40 M Sport Business Edition (lagerbil FW37556)', 'i4 eDrive40 M Sport Business Edition', 'bmw-i4-edrive40-m-sport-business-edition-lagerbil-fw37556'],
    ['Volvo', 'Ex30', 'EX30 P5 Long Range Core MY2027 (lagerbil)', 'EX30 P5 Long Range Core MY2027', 'volvo-ex30-p5-long-range-core-my2027-lagerbil'],
    ['Mercedes-Benz', 'Cla', 'CLA 250+ Advanced Edition MY2027 (best\u00e4llningsbil)', 'CLA 250+ Advanced Edition MY2027', 'mercedes-benz-cla-250-advanced-edition-my2027-lagerbil'],
  ];
  for (const [brand, model, input, name, legacySlug] of examples) {
    assert.equal(displayVariantName(input), name);
    assert.equal(displayModelName(brand, model, input), name);
    assert.equal(vehicleSlug(brand, model, input), legacySlug);
  }
});

test('leaves genuine model names, equipment and power qualifiers intact', () => {
  const input = 'EV3 GT (292hk) AWD Long Range';
  assert.equal(displayModelName('Kia', 'EV3', input), input);
  assert.equal(displayModelName('Volkswagen', 'ID.4', 'Pro 4MOTION 77 kWh'), 'ID.4 Pro 4MOTION 77 kWh');
  assert.equal(displayVariantName(undefined), '');
});

test('uses the official ID. Buzz display casing without changing the catalog URL', () => {
  const variant = 'Pro 4MOTION Sweden Olympic Edition 5-sits MY2027';
  assert.equal(displayModelName('Volkswagen', 'Id. Buzz', variant), `ID. Buzz ${variant}`);
  assert.equal(vehicleSlug('Volkswagen', 'Id. Buzz', variant), 'volkswagen-id-buzz-pro-4motion-sweden-olympic-edition-5-sits-my2027');
});
