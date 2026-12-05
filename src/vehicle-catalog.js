import { priceTypeLabel } from './price-evidence.js';

export function vehiclePriceLabel(car, today = new Date().toISOString().slice(0, 10)) {
  const label = priceTypeLabel(car.priceType) || 'Prisuppgift';
  return car.priceValidUntil && car.priceValidUntil < today
    ? `Tidigare pris · gällde till ${car.priceValidUntil}`
    : label;
}

export function groupCatalogVariants(cars) {
  const models = new Map();
  for (const car of cars) {
    const key = [car.brand, car.canonicalModel || car.model]
      .map(value => String(value).normalize('NFC').trim().toLowerCase()).join('|');
    if (!models.has(key)) models.set(key, { key, variants: [] });
    models.get(key).variants.push(car);
  }
  return [...models.values()];
}

// How many of the decision facts a version has, so that versions with a current price and complete specs come first.
export function catalogCompleteness(car, today = new Date().toISOString().slice(0, 10)) {
  const currentPrice = car.price != null && !(car.priceValidUntil && car.priceValidUntil < today);
  return [currentPrice, car.rangeVerified, car.dcVerified, car.towingVerified, car.cargoVerified, car.seatsVerified]
    .filter(value => value !== null && value !== undefined && value !== false).length;
}
