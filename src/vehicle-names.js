export function normalizeNameToken(value) {
  return String(value || '').toLowerCase().replace(/[^a-z0-9]+/g, '');
}

export function normalizeVehicleNameKey(value, brand = '') {
  const brandKey = normalizeNameToken(brand);
  return String(value || '')
    .toLowerCase()
    .replace(/\b(suv|sportback|edition|advanced|business)\b/g, ' ')
    .replace(/[^a-z0-9]+/g, ' ')
    .split(' ')
    .filter((part) => part && normalizeNameToken(part) !== brandKey)
    .join('');
}

export function stripLeadingBrand(brand, value) {
  const brandText = String(brand || '').trim();
  const text = String(value || '').trim();
  if (!brandText) return text;
  const pattern = new RegExp(`^${brandText.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\s+`, 'i');
  return text.replace(pattern, '').trim();
}

export function displayVariantName(variantName) {
  return String(variantName || '').replace(/\s*\((?:lagerbil|best\u00e4llningsbil)(?:\s+[a-z0-9]+)?\)\s*$/i, '').trim();
}

function combineModelName(brand, model, variantName) {
  const modelText = String(model || '').trim();
  const variantText = stripLeadingBrand(brand, variantName);
  if (!variantText) return modelText;
  const normalizedModel = normalizeNameToken(modelText);
  const normalizedVariant = normalizeNameToken(variantText);
  const vehicleModel = normalizeVehicleNameKey(modelText, brand);
  const vehicleVariant = normalizeVehicleNameKey(variantText, brand);
  if (!normalizedModel || normalizedVariant === normalizedModel || normalizedVariant.startsWith(normalizedModel)
    || (vehicleModel && (vehicleVariant === vehicleModel || vehicleVariant.startsWith(vehicleModel)))) {
    return variantText;
  }
  return `${modelText} ${variantText}`.trim();
}

export function displayModelName(brand, model, variantName) {
  const displayModel = brand === 'Volkswagen' && model === 'Id. Buzz' ? 'ID. Buzz'
    : brand === 'Lexus' && model === 'Rz' ? 'RZ' : model;
  return combineModelName(brand, displayModel, displayVariantName(variantName));
}

export function slug(value) {
  return value.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '');
}

export function vehicleSlug(brand, model, variant) {
  // Corrected fulfilment does not invalidate the three already indexed offer URLs.
  const legacyClaOffer = brand === 'Mercedes-Benz' && model === 'Cla' &&
    /^CLA (?:200|250\+|350 4MATIC) Advanced Edition MY2027 \(beställningsbil\)$/.test(variant);
  const routeVariant = legacyClaOffer ? variant.replace('(beställningsbil)', '(lagerbil)') : variant;
  return slug(`${brand} ${combineModelName(brand, model, routeVariant)}`);
}

// Model name with the manufacturer's casing when the version name starts with it (Ev6 -> EV6, Cla -> CLA).
export function shortModelName(brand, model, variantName) {
  const text = String(model || '');
  const first = String(variantName || '').split(' ').slice(0, text.split(' ').length).join(' ');
  return first.toLowerCase() === text.toLowerCase() ? first : displayModelName(brand, text);
}
