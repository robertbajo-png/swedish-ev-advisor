import { priceWithholding } from './price-withholding.js';
import React, { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { createRoot, hydrateRoot } from 'react-dom/client';
import {
  ArrowRight,
  BadgeCheck,
  BatteryCharging,
  Bot,
  Calculator,
  CarFront,
  Check,
  ChevronRight,
  ExternalLink,
  Gauge,
  HeartHandshake,
  Home,
  MountainSnow,
  Package,
  PlugZap,
  Route,
  RotateCcw,
  Search,
  ShieldCheck,
  SlidersHorizontal,
  Sparkles,
  Tag,
  Trees,
  Users,
  WalletCards,
  Zap
} from 'lucide-react';
import { GitCompareArrows, Plus, Weight, X } from 'lucide-react';
import './styles.css';
import { vehicleRedirect, catalogQuery } from './vehicle-redirects.js';
import { OWNERSHIP_ASSUMPTIONS } from './ownership-cost.js';
import { OwnershipCosts } from './ownership-cost.jsx';
import { BiljournalSources, variantSourcePath } from './biljournal-sources.jsx';
import { vehiclePhotoOverride, photoCredit } from './biljournal-images.js';
import { assetPath, sitePath, isOfflineReview, isPreview } from './preview-paths.js';
import { NewsPage, NewsArticlePage, NewsPreview, newsJsonLd, useNews } from './news.jsx';
import { publicArticles } from './news-presentation.js';
import { preferredScrollBehavior, revealFocusAboveCompareBar } from './ui-navigation.js';
import { advisorEndpoints } from './api-endpoints.js';
import { advisorVariantMatches, isAwdDrivetrain, matchAdvisorVariants, ruleAdvice } from './advisor-matching.js';
import { ruleAsk } from './advisor-ask.js';
import { HomePage, RequirementChart } from './home.jsx';
import { STUDIO_DESIGN, StudioHeader, StudioHero, StudioSections, StudioFooter, studioModels, generatedImageFor } from './studio-home.jsx';
import './design-system.css';
import { VehicleCard, VehicleCatalog, ComparisonSelection, vehicleIdentity, vehiclePriceLabel as priceLabel } from './vehicle-ui.jsx';
import { catalogCompleteness } from './vehicle-catalog.js';
import './vehicles.css';
import { InfoPage } from './info-pages.jsx';
import licensedModelImages from './model-images.json';
import { VehicleImageNotice, catalogImageNoticeDisclosure } from './vehicle-image-notice.jsx';
import { MANUFACTURER_FROM_PRICE, priceCheckedMonth, priceEvidence, priceVerificationDate, verifiedManufacturerFrom } from './price-evidence.js';
import { EV2VersionGuide } from './ev2-version-guide.jsx';
import { decisionMetricsFor } from './decision-metrics.js';
import { specQualifications } from './spec-qualifications.js';
import needGuides from './need-guides.json';
import imageVariants from './image-variants.json';
import imagePresentation from './image-presentation.json';
import './biljournal.css';
import './kombination-d.css';
import { advisorCatalogRequirements, advisorControls, advisorFromSearch, advisorSharePath, towText } from './advisor-presentation.js';
import { featuredCarsForHome } from './home-featured-photos.js';
import { catalogFactAnswer } from './catalog-fact-answer.js';
import { normalizeNameToken, normalizeVehicleNameKey, stripLeadingBrand, displayModelName, displayVariantName, shortModelName, slug, vehicleSlug } from './vehicle-names.js';


const formatSEK = (value) =>
  new Intl.NumberFormat('sv-SE', { style: 'currency', currency: 'SEK', maximumFractionDigits: 0 }).format(value);

const formatDecimal = (value) =>
  new Intl.NumberFormat('sv-SE', { maximumFractionDigits: 1 }).format(value);

function detailValue(value, unit = '') {
  if (value === null || value === undefined || value === '') return 'Uppgift saknas';
  const display = typeof value === 'number'
    ? new Intl.NumberFormat('sv-SE', { maximumFractionDigits: 2 }).format(value) : value;
  return `${display}${unit ? ` ${unit}` : ''}`;
}

function splitCarTitle(car) {
  const modelWithoutBrand = car.model.replace(new RegExp(`^${car.brand}\\s+`, 'i'), '').trim();
  const tokens = modelWithoutBrand.split(/\s+/).filter(Boolean);
  if (tokens.length <= 2) return { title: `${car.brand} ${modelWithoutBrand}`.trim(), subtitle: '' };
  return {
    title: `${car.brand} ${tokens.slice(0, 2).join(' ')}`.trim(),
    subtitle: tokens.slice(2).join(' ')
  };
}

const officialModelImages = licensedModelImages;

function normalizeImageKey(value) {
  return String(value || '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function officialImageFor(brand, model) {
  const key = `${normalizeImageKey(brand)}|${normalizeImageKey(model)}`;
  return officialModelImages[key] || null;
}

function verifiedNumber(value) {
  if (value === null || value === undefined || value === '') return null;
  const number = Number(value);
  return Number.isFinite(number) ? number : null;
}

function transformPublicVariant(row) {
  const brand = row.brand;
  const variantName = row.variant_name || '';
  const model = displayModelName(brand, row.model, variantName);
  const rangeVerified = verifiedNumber(row.wltp_range_km);
  const price = row.price_type === MANUFACTURER_FROM_PRICE && !verifiedManufacturerFrom(row)
    ? null : Number(row.price_sek) || null;
  const dcVerified = verifiedNumber(row.dc_charge_kw);
  const cargoVerified = verifiedNumber(row.boot_liters);
  const towingVerified = verifiedNumber(row.tow_kg);
  const consumptionVerified = verifiedNumber(
    row.wltp_consumption_kwh_100km ?? row.consumption_kwh_per_100km ?? row.consumption
  );
  const seats = Number(row.seats) || 5;
  const sourceQuote = row.source_quote || '';
  const priceProof = priceEvidence(row);
  const withheldPrice = priceWithholding(row);
  const qualifications = specQualifications(row);
  return {
    publicVariant: row,
    id: vehicleSlug(brand, row.model, variantName),
    canonicalKey: `${row.brand}|${row.model}|${row.variant_name}`,
    canonicalModel: row.model,
    variantName: displayVariantName(variantName),
    brand,
    model,
    body: row.body_type || 'Elbil',
    seats,
    seatsVerified: verifiedNumber(row.seats),
    batteryVerified: verifiedNumber(row.battery_kwh),
    acVerified: verifiedNumber(row.ac_charge_kw),
    price,
    priceType: row.price_type || null,
    priceWithheldReason: withheldPrice?.reason || null,
    priceWithheldAt: withheldPrice?.at.slice(0, 10) || null,
    priceValidUntil: row.price_valid_until || null,
    priceSource: priceProof?.price_source_url || null,
    priceVerifiedAt: priceProof?.price_verified_at.slice(0, 10) || null,
    priceCheckedAt: price != null ? priceVerificationDate(row)?.slice(0, 10) || null : null,
    priceLink: price != null ? priceProof?.price_source_url || row.source_url || null : null,
    priceSourceName: priceProof?.price_source_name || null,
    priceSourceHash: priceProof?.price_source_hash || null,
    priceSourceQuote: priceProof?.price_source_quote || null,
    range: rangeVerified || 0,
    rangeVerified,
    consumption: consumptionVerified,
    consumptionVerified,
    ...qualifications,
    dc: dcVerified || 0,
    dcVerified,
    cargo: cargoVerified || 0,
    cargoVerified,
    towing: towingVerified || 0,
    towingVerified,
    drivetrain: row.drivetrain || 'Ej verifierad',
    familyScore: cargoVerified ? Math.min(98, 55 + cargoVerified / 12) : 68,
    winterScore: isAwdDrivetrain(row.drivetrain) ? 92 : 76,
    commuteScore: rangeVerified ? Math.min(98, 55 + rangeVerified / 12) : 70,
    source: row.source_url || '#quality',
    sourceHash: row.source_hash,
    sourceName: row.source_name,
    sourceQuote,
    validationStatus: row.validation_status,
    verifiedAt: row.verified_at?.slice(0, 10) || null,
    ...(STUDIO_DESIGN ? studioIllustration(brand, row.model, model) : catalogPhoto(brand, row, qualifications)),
    marketSeen: row.market_seen,
    availableConfirmed: row.available_confirmed,
    discontinuedCandidate: row.discontinued_candidate,
    comingOrLowVolume: row.coming_or_low_volume,
  };
}

function catalogPhoto(brand, row, qualifications) {
  const photo = vehiclePhotoOverride(brand,row.model);
  const originalImage = photo?.asset_url || row.image_url || officialImageFor(brand,row.model);
  const imageRights = photoCredit(originalImage);
  const derivative = !imageRights?.full_frame && imageVariants[originalImage]?.variants.find((item) => item.width >= 800)?.url;
  const offlineAsset = !isOfflineReview() || assetPath(derivative || originalImage);
  return {
    image: imageRights && offlineAsset ? originalImage : null,
    imageNotice: photo?.notice || qualifications.imageNotice || imageRights?.model_image_notice || null,
    imageFullFrame: Boolean(imageRights?.full_frame),
    imageWidth: imageVariants[originalImage]?.width ?? photo?.width,
    imageHeight: imageVariants[originalImage]?.height ?? photo?.height,
  };
}

// Studio test only: the owner's AI illustration replaces the photo everywhere, always labelled.
function studioIllustration(brand, canonicalModel, model) {
  const generated = generatedImageFor(brand, canonicalModel);
  if (!generated) return { image: null, imageNotice: null };
  return {
    image: generated.url,
    imageGenerated: true,
    imageFullFrame: true,
    imageNotice: `${generated.label} av ${brand} ${model}. Färg och utrustning kan skilja sig från verkliga versioner.`,
    imageWidth: generated.width,
    imageHeight: generated.height,
  };
}

async function loadSupabaseCars() {
  if (isPreview || import.meta.env.VITE_VEHICLE_DATA_MODE !== 'live') return null;
  const supabaseUrl = import.meta.env.VITE_SUPABASE_URL;
  const anonKey = import.meta.env.VITE_SUPABASE_ANON_KEY;
  if (!supabaseUrl || !anonKey) return null;
  const response = await fetch(`${supabaseUrl.replace(/\/$/, '')}/rest/v1/public_ev_variants?select=*`, {
    headers: { apikey: anonKey, Authorization: `Bearer ${anonKey}` }
  });
  if (!response.ok) throw new Error(`Supabase public view fetch failed: ${response.status}`);
  const rows = await response.json();
  return rows.filter((row) => ['published', 'published_reviewed'].includes(row.validation_status)).map(transformPublicVariant);
}

async function loadLocalPublicCars() {
  const response = await fetch(appPath('/data/public_ev_variants.json'), { cache: 'no-store' });
  if (!response.ok) return null;
  const payload = await response.json();
  const rows = Array.isArray(payload) ? payload : payload.records;
  if (!rows?.length) return null;
  return rows.filter((row) => ['published', 'published_reviewed'].includes(row.validation_status)).map(transformPublicVariant);
}

async function loadPublicCars() {
  try {
    const supabaseCars = await loadSupabaseCars();
    if (supabaseCars?.length) return { cars: supabaseCars, source: 'supabase' };
  } catch (error) {
    console.warn('Supabase public data unavailable, falling back to static public export.', error);
  }
  const localCars = await loadLocalPublicCars();
  if (localCars?.length) return { cars: localCars, source: 'local' };
  return null;
}

async function requestAdvisor(advisor, previous = null) {
  const payload = {
    ...(previous ? { previous } : {}),
    prompt: advisor.prompt,
    budget: advisor.budget,
    range: advisor.range,
    need: advisor.need,
    tow: advisor.tow,
    seats: advisor.seats,
    boot: advisor.boot,
    awd: advisor.awd,
    body: advisor.body,
    explicit_controls: advisorControls(advisor),
  };
  const endpoints = advisorEndpoints('/api/advisor', {
    basePath: import.meta.env.BASE_URL,
    hostname: window.location.hostname,
    development: import.meta.env.DEV
  });
  let lastError;
  for (const endpoint of endpoints) {
    try {
      const response = await fetch(endpoint, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify(payload)
      });
      if (!response.ok) throw new Error(`AI-rådgivaren svarade ${response.status}`);
      return response.json();
    } catch (error) {
      lastError = error;
    }
  }
  throw lastError;
}

async function requestCompareReport(cars) {
  const payload = {
    variant_keys: cars.map((car) => car.canonicalKey).filter(Boolean)
  };
  const endpoints = advisorEndpoints('/api/compare', {
    basePath: import.meta.env.BASE_URL,
    hostname: window.location.hostname,
    development: import.meta.env.DEV
  });
  let lastError;
  for (const endpoint of endpoints) {
    try {
      const response = await fetch(endpoint, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify(payload)
      });
      if (!response.ok) throw new Error(`Jämförelserapporten svarade ${response.status}`);
      return response.json();
    } catch (error) {
      lastError = error;
    }
  }
  throw lastError;
}

function localVariants(cars) {
  return cars.map((car) => ({ ...car.publicVariant, id: car.id, variant_key: car.canonicalKey, price_sek: car.price }));
}

function localAdvisorResult(advisor, cars, previous = null) {
  const variants = cars.map((car) => ({
    ...car.publicVariant, id: car.id, variant_key: car.canonicalKey, price_sek: car.price,
  }));
  // Follow-ups are settled on the server (with or without AI); this offline fallback answers the question on its own.
  const result = ruleAdvice(variants, { ...advisor, explicit_controls: advisorControls(advisor) }, { mode: 'local' });
  return result.interpreted_requirements && result.interpretation_method !== 'unresolved' ? { ...result, ask: ruleAsk(result.interpreted_requirements, advisor.prompt) } : result;
}

function buildLocalCompareReport(cars) {
  const usePrice = !cars.some(car => car.priceType === MANUFACTURER_FROM_PRICE);
  const compared = cars.map((car) => {
    const priceScore = usePrice ? (car.price ? Math.max(0, 35 - (car.price / 1200000) * 20) : 10) : 0;
    const rangeScore = Math.min(30, ((car.rangeVerified || 0) / 700) * 30);
    const practicalScore = Math.min(25, ((car.cargoVerified || 0) / 700) * 12 + ((car.towingVerified || 0) / 2500) * 13);
    return {
      variant_key: car.canonicalKey,
      name: `${car.brand} ${car.model}`,
      price_sek: car.price,
      wltp_range_km: car.rangeVerified,
      source_url: car.source,
      decision_score: Math.round(priceScore + rangeScore + practicalScore),
    };
  }).sort((a, b) => b.decision_score - a.decision_score);
  const winner = compared[0];
  return {
    mode: 'local',
    summary: !usePrice ? 'J\u00e4mf\u00f6relsen v\u00e4ger bara tekniska v\u00e4rden eftersom minst en bil bara har ett fr\u00e5npris.'
      : winner ? `${winner.name} får högst lokal beslutsmatchning baserat på verifierade pris-, räckvidds- och praktikalitetsfält.` : 'Välj bilar för rapport.',
    winner,
    compared,
    reasons: [usePrice ? 'Markerar starkast kombination av pris, räckvidd och praktisk användning i den valda jämförelsen.'
      : 'Fr\u00e5npriser r\u00e4knas inte in i beslutsbed\u00f6mningen.'],
    tradeoffs: ['Saknade fält räknas försiktigt och visas som uppgift saknas, inte som noll.'],
  };
}

function csvCell(value) {
  const text = value === null || value === undefined || value === '' ? 'Uppgift saknas' : String(value);
  return `"${text.replace(/"/g, '""')}"`;
}

function exportCompareCsv(cars) {
  const headers = ['Bil', 'Prisuppgift', 'WLTP km', 'Räckviddens status', 'DC kW', 'Dragvikt kg', 'Bagage liter', 'Källa'];
  const rows = cars.map((car) => [
    `${car.brand} ${car.model}`,
    car.price && car.priceType === MANUFACTURER_FROM_PRICE ? priceLabel(car) + ': ' + car.price : car.price,
    car.rangeVerified,
    car.rangeVerified == null ? 'Uppgift saknas' : car.rangeNote || 'Angiven WLTP-räckvidd',
    car.dcVerified,
    car.towingVerified,
    car.cargoVerified,
    car.source,
  ]);
  const csv = [headers, ...rows].map((row) => row.map(csvCell).join(',')).join('\n');
  const blob = new Blob([`\uFEFF${csv}`], { type: 'text/csv;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `elbilsguiden-jamforelse-${new Date().toISOString().slice(0, 10)}.csv`;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}

// Prices are never dropped when a stated date passes; the card shows when the price was last checked.
const currentCatalogPrice = car => car.price;

function scoreCar(car, advisor) {
  const text = advisor.prompt.toLowerCase();
  const price = car.priceType === MANUFACTURER_FROM_PRICE ? null : car.price;
  const range = car.range || 0;
  const budgetFit = price == null ? 0 : Math.min(30, Math.max(0, 30 - (price - (advisor.budget ?? 620000)) / 11000));
  const rangeFit = Math.min(22, (range / (advisor.range || 520)) * 22);
  const needFit =
    advisor.need === 'familj'
      ? car.familyScore / 4
      : advisor.need === 'vinter'
        ? car.winterScore / 4
        : car.commuteScore / 4;
  const textFit =
    (text.includes('drag') && car.towing >= 1500 ? 8 : 0) +
    (text.includes('barn') && car.cargo > 450 ? 6 : 0) +
    (text.includes('billig') && price != null && price < 500000 ? 7 : 0) +
    (text.includes('vinter') && car.drivetrain === 'Fyrhjulsdrift' ? 8 : 0);
  return Math.round(Math.min(100, budgetFit + rangeFit + needFit + textFit));
}

// The final slider position is a distinct, unbounded option, not a price.
const noPriceCapSliderValue = 1210000;
const defaultFilters = { body: 'Alla', brand: 'Alla', query: '', maxPrice: null, minRange: 0, minTow: 0, minSeats: 0, awdOnly: false, priceKnown: false, sort: 'complete' };
const MAX_COMPARE = 3;
const BASE_URL = (import.meta.env.VITE_SITE_URL || 'https://elbilsagenten.se').replace(/\/$/, '');
const APP_BASE_PATH = (import.meta.env.VITE_APP_BASE_PATH || '').replace(/\/$/, '');

const appPath = sitePath;

function reviewLocation() {
  if (!isOfflineReview()) return window.location;
  const fragment = window.location.hash;
  return new URL(fragment.startsWith('#/') ? fragment.slice(1) : '/', 'https://preview.invalid');
}

function AppLink({ path, children, className, onNavigate, current }) {
  return <a href={appPath(path)} className={className} aria-current={current ? "page" : undefined} onClick={(event) => {
    if (!event.ctrlKey && !event.metaKey && !event.shiftKey && !event.altKey && event.button === 0) {
      event.preventDefault();
      onNavigate?.();
      navigate(path);
    }
  }}>{children}</a>;
}

const routeLink = (path,label) => <AppLink path={path}>{label}</AppLink>;

const segments = [
  {
    slug: 'familj',
    title: 'Bästa elbilarna för familj',
    description: 'Elbilar med bra lastutrymme, räckvidd och vardagsekonomi för svenska familjer.',
    predicate: (car) => car.seatsVerified >= 5 && car.cargoVerified >= 450,
    advisorPatch: { need: 'familj', prompt: 'Vi söker en elbil för familj, barnstolar, packning och längre resor.' }
  },
  {
    slug: 'vinter',
    title: 'Elbilar för vinter och längre resor',
    description: 'Elbilar som passar nordiskt väder, hög räckvidd och trygg vinterkörning.',
    predicate: (car) => car.winterScore >= 84 || isAwdDrivetrain(car.drivetrain),
    advisorPatch: { need: 'vinter', prompt: 'Jag vill ha en elbil för vintervägar, fjällresor och bra räckvidd.' }
  },
  {
    slug: 'dragkrok',
    title: 'Elbilar med dragkrok',
    description: 'Jämför elbilar med dragvikt för släp, cykelhållare och fritidsbehov.',
    predicate: (car) => car.towing >= 1000,
    advisorPatch: { prompt: 'Jag behöver en elbil med dragkrok och tydlig dragvikt.' }
  },
  {
    slug: 'under-500000',
    title: 'Elbilar under 500 000 kr',
    description: 'Verifierade elbilar i Sverige med prisnivå under 500 000 kr.',
    predicate: (car) => car.price && car.price <= 500000,
    advisorPatch: { budget: 500000, prompt: 'Jag vill hitta en prisvärd elbil under 500 000 kr.' }
  },
  {
    slug: 'lang-rackvidd',
    title: 'Elbilar med lång räckvidd',
    description: 'Elbilar med hög WLTP-räckvidd för pendling och långresor.',
    predicate: (car) => car.range >= 580,
    advisorPatch: { range: 580, prompt: 'Jag prioriterar lång räckvidd och smidig laddning på långresa.' }
  }
].map((segment) => ({ ...segment, guide: needGuides[segment.slug] }));

function getRoute(pathname = reviewLocation().pathname, search = reviewLocation().search) {
  let path = pathname.replace(/\/$/, '') || '/';
  if (APP_BASE_PATH && path.startsWith(APP_BASE_PATH)) {
    path = path.slice(APP_BASE_PATH.length).replace(/\/$/, '') || '/';
  }
  if (path.startsWith('/bilar/')) {
    const target = vehicleRedirect(path.split('/').pop());
    if (target) {
      if (typeof window !== 'undefined') window.history.replaceState({}, '', appPath(target));
      return { type: 'cars', catalogQuery: catalogQuery(target.split('?')[1]) };
    }
    return { type: 'car', slug: path.split('/').pop() };
  }
  if (path === '/kallor') return { type: 'sources', sourceTarget: new URLSearchParams(search).get('post') };
  if (path === '/radgivare' || path === '/') {
    return { type: 'home', legacyAdvisor: path === '/radgivare', carIds: new URLSearchParams(search).getAll('bil').slice(0, MAX_COMPARE) };
  }
  if (path === '/kostnad' || path.startsWith('/kostnad/')) return { type: 'ownership', slug: path.split('/')[2] };
  if (path === '/bilar') return { type: 'cars', catalogQuery: catalogQuery(search), advisorRequirements: advisorCatalogRequirements(search) };
  if (path === '/jamfor' || path === '/compare') return { type: 'compare' };
  if (path === '/verifiering') return { type: 'verification' };
  if (path === '/kontakt') return { type: 'contact' };
  if (path === '/integritet') return { type: 'privacy' };
  if (path === '/nyheter') return { type: 'news' };
  if (path.startsWith('/nyheter/')) return { type: 'newsArticle', slug: path.split('/').pop() };
  const segment = segments.find((item) => `/${item.slug}` === path);
  if (segment) return { type: 'segment', segment };
  return { type: 'home' };
}

function jumpToSection(event) {
  if (!isOfflineReview()) return;
  event.preventDefault();
  document.getElementById(event.currentTarget.hash.slice(1))?.scrollIntoView();
}

function navigate(path) {
  const nextPath = appPath(path);
  window.history.pushState({}, '', nextPath || '/');
  window.dispatchEvent(new PopStateEvent('popstate'));
  window.scrollTo({ top: 0, behavior: preferredScrollBehavior() });
}

function advisorPath(ids = []) {
  const params = new URLSearchParams(ids.map(id => ['bil', id]));
  return '/' + (params.size ? '?' + params : '') + '#home-advisor-query';
}

function findCarBySlug(cars, routeSlug) {
  return cars.find((car) => {
    const fullSlug = slug(`${car.brand} ${car.model}`);
    return car.id === routeSlug || fullSlug === routeSlug || fullSlug.startsWith(`${routeSlug}-`);
  });
}

function setSeo({ title, description, jsonLd }) {
  document.title = title;
  const canonicalUrl = jsonLd?.url || (Array.isArray(jsonLd) ? jsonLd.find((item) => item?.url)?.url : null) || `${BASE_URL}${window.location.pathname}`;
  let descriptionTag = document.querySelector('meta[name="description"]');
  if (!descriptionTag) {
    descriptionTag = document.createElement('meta');
    descriptionTag.setAttribute('name', 'description');
    document.head.appendChild(descriptionTag);
  }
  descriptionTag.setAttribute('content', description);

  let canonicalTag = document.querySelector('link[rel="canonical"]');
  if (!canonicalTag) {
    canonicalTag = document.createElement('link');
    canonicalTag.setAttribute('rel', 'canonical');
    document.head.appendChild(canonicalTag);
  }
  canonicalTag.setAttribute('href', canonicalUrl);

  const upsertMeta = (selector, attrs) => {
    let node = document.querySelector(selector);
    if (!node) {
      node = document.createElement('meta');
      Object.entries(attrs.identity).forEach(([key, value]) => node.setAttribute(key, value));
      document.head.appendChild(node);
    }
    node.setAttribute('content', attrs.content);
  };
  upsertMeta('meta[property="og:title"]', { identity: { property: 'og:title' }, content: title });
  upsertMeta('meta[property="og:description"]', { identity: { property: 'og:description' }, content: description });
  upsertMeta('meta[property="og:url"]', { identity: { property: 'og:url' }, content: canonicalUrl });
  upsertMeta('meta[property="og:image"]', { identity: { property: 'og:image' }, content: `${BASE_URL}/media/elbilsguiden-share.png` });
  upsertMeta('meta[property="og:image:alt"]', { identity: { property: 'og:image:alt' }, content: 'Elbilsagenten – hitta elbilen som passar dig' });
  upsertMeta('meta[name="twitter:card"]', { identity: { name: 'twitter:card' }, content: 'summary_large_image' });
  upsertMeta('meta[name="twitter:image"]', { identity: { name: 'twitter:image' }, content: `${BASE_URL}/media/elbilsguiden-share.png` });
  upsertMeta('meta[name="twitter:title"]', { identity: { name: 'twitter:title' }, content: title });
  upsertMeta('meta[name="twitter:description"]', { identity: { name: 'twitter:description' }, content: description });

  document.querySelectorAll('script[data-jsonld="page"], script[data-prerender="page"]').forEach((node) => node.remove());
  if (jsonLd) {
    const script = document.createElement('script');
    script.type = 'application/ld+json';
    script.dataset.jsonld = 'page';
    script.textContent = JSON.stringify(jsonLd);
    document.head.appendChild(script);
  }
}

function carJsonLd(car) {
  const properties = [
    car.price != null && car.priceType === MANUFACTURER_FROM_PRICE ? { '@type': 'PropertyValue', name: priceLabel(car), value: car.price, unitText: 'SEK' } : null,
    car.rangeVerified != null ? { '@type': 'PropertyValue', name: car.rangeIsTarget ? 'Tillverkarens WLTP-räckviddsmål' : 'WLTP-räckvidd', value: car.rangeInterval || `${car.rangeVerified} km` } : null,
    car.dcVerified != null ? { '@type': 'PropertyValue', name: 'DC-laddning', value: `${car.dcVerified} kW` } : null,
    car.towingVerified != null ? { '@type': 'PropertyValue', name: 'Dragvikt', value: `${car.towingVerified} kg` } : null,
    car.cargoVerified != null ? { '@type': 'PropertyValue', name: 'Bagage', value: `${car.cargoVerified} liter` } : null
  ].filter(Boolean);
  return {
    '@context': 'https://schema.org',
    '@type': 'Vehicle',
    name: `${car.brand} ${car.model}`,
    brand: { '@type': 'Brand', name: car.brand },
    model: car.model,
    image: car.image || undefined,
    url: `${BASE_URL}/bilar/${car.id}`,
    vehicleSeatingCapacity: car.seatsVerified ?? undefined,
    offers: car.price && car.priceType !== MANUFACTURER_FROM_PRICE
      ? {
          '@type': 'Offer',
          price: car.price,
          priceCurrency: 'SEK',
          availability: car.availableConfirmed === true ? 'https://schema.org/InStock' : undefined,
          priceValidUntil: /^\d{4}-\d{2}-\d{2}$/.test(car.priceValidUntil || '') ? car.priceValidUntil : undefined,
          url: `${BASE_URL}/bilar/${car.id}`
        }
      : undefined,
    additionalProperty: properties
  };
}

export function App({ initialData } = {}) {
  const [cars, setCars] = useState(() => (initialData?.records || []).filter((row) => ['published', 'published_reviewed'].includes(row.validation_status)).map(transformPublicVariant));
  const [dataStatus, setDataStatus] = useState(initialData ? 'ready' : 'loading');
  const news = useNews(APP_BASE_PATH, initialData?.articles);
  const [route, setRoute] = useState(() => initialData && !isOfflineReview() ? getRoute(initialData.path, '') : getRoute());
  const contentRef = useRef(null);
  const previousRoute = useRef(route);
  const focusAdvisorInput = () => {
    document.getElementById('home-advisor-query')?.focus({ preventScroll: true });
    document.getElementById('hitta-elbil')?.scrollIntoView({ behavior: preferredScrollBehavior() });
  };
  useEffect(() => {
    // Resolve the requested target after the new route has mounted.
    const location = reviewLocation();
    if (route.type === 'home' && (route.legacyAdvisor || location.hash === '#home-advisor-query')) {
      if (route.legacyAdvisor) window.history.replaceState(window.history.state, '', appPath('/' + location.search + (location.hash || '#home-advisor-query')));
      focusAdvisorInput();
    } else if (STUDIO_DESIGN && route.type === 'home' && location.hash === '#sa-funkar-det') {
      document.getElementById('sa-funkar-det')?.scrollIntoView({ behavior: preferredScrollBehavior() });
    } else if (previousRoute.current !== route && !route.sourceTarget) contentRef.current?.focus({ preventScroll: true });
    previousRoute.current = route;
  }, [route]);
  const [advisor, setAdvisor] = useState({
    prompt: '',
    need: 'allround'
  });
  const [advisorResult, setAdvisorResult] = useState(null);
  const [advisorHistory, setAdvisorHistory] = useState([]);
  const advisorBusy = useRef(false);
  const advisorPrevious = useRef(null);
  const [submittedAdvisor, setSubmittedAdvisor] = useState(null);
  const [advisorStatus, setAdvisorStatus] = useState({ state: 'idle', message: '' });
  const [compareReport, setCompareReport] = useState(null);
  const [compareReportStatus, setCompareReportStatus] = useState({ state: 'idle', message: '' });
  const [filters, setFilters] = useState(() => ({ ...defaultFilters, ...route.catalogQuery }));
  const [compare, setCompare] = useState([]);
  const [ownership, setOwnership] = useState(OWNERSHIP_ASSUMPTIONS);
  const today = initialData?.asOf || new Date().toISOString().slice(0,10);
  const compareSelection = compare.join('|');
  const compareSelectionRef = useRef(compareSelection);
  compareSelectionRef.current = compareSelection;
  useEffect(() => {
    setCompareReport(null);
    setCompareReportStatus({ state: 'idle', message: '' });
  }, [compareSelection]);
  const resetFilters = () => route.advisorRequirements ? navigate('/bilar') : setFilters(defaultFilters);

  useEffect(() => {
    const onPopState = () => {
      const next = getRoute();
      if (next.type === 'cars') setFilters({ ...defaultFilters, ...next.catalogQuery });
      setRoute(next);
    };
    window.addEventListener('popstate', onPopState);
    // Static HTML represents the canonical path; apply bookmarked filters after hydration.
    if (initialData && reviewLocation().search) onPopState();
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  useEffect(() => {
    if (isOfflineReview()) return;
    loadPublicCars()
      .then((result) => {
        if (!result?.cars?.length) { setDataStatus('error'); return; }
        setCars(result.cars);
        setDataStatus('ready');
      })
      .catch((error) => {
        setDataStatus('error');
        console.warn('Published car data unavailable.', error);
      });
  }, []);

  const sharedAdvisorRun = useRef(false);
  useEffect(() => {
    if (sharedAdvisorRun.current || route.type !== 'home' || dataStatus !== 'ready' || !cars.length) return;
    sharedAdvisorRun.current = true;
    const shared = advisorFromSearch(reviewLocation().search);
    if (shared) runAdvisor(false, shared);
  }, [route, dataStatus, cars.length]);

  const effectiveAdvisor = useMemo(() => {
    if (route.type !== 'segment') return advisor;
    return { ...advisor, ...route.segment.advisorPatch };
  }, [advisor, route]);

  const ranked = useMemo(() => {
    return cars
      .filter((car) => route.type !== 'segment' || route.segment.predicate(car))
      .filter((car) => !route.advisorRequirements || advisorVariantMatches(car.publicVariant, route.advisorRequirements, today))
      .map((car) => ({ ...car, score: scoreCar(car, effectiveAdvisor) }))
      .filter((car) => filters.body === 'Alla' || car.body === filters.body)
      .filter((car) => filters.brand === 'Alla' || car.brand === filters.brand)
      .filter((car) => `${car.brand} ${car.canonicalModel || ''} ${car.model}`.toLocaleLowerCase('sv-SE').includes(filters.query.trim().toLocaleLowerCase('sv-SE')))
      .filter((car) => filters.maxPrice == null || !currentCatalogPrice(car, today) || car.price <= filters.maxPrice)
      .filter((car) => (car.rangeMinimum ?? car.range) >= filters.minRange)
      .filter((car) => !(filters.minTow > 0) || car.towingVerified >= filters.minTow)
      .filter((car) => !(filters.minSeats > 0) || car.seatsVerified >= filters.minSeats)
      .filter((car) => !filters.awdOnly || isAwdDrivetrain(car.drivetrain))
      .filter((car) => !filters.priceKnown || !!car.price)
      .sort((a, b) => {
        if (filters.sort === 'price') return (currentCatalogPrice(a, today) || 9999999) - (currentCatalogPrice(b, today) || 9999999);
        if (filters.sort === 'range') return b.range - a.range;
        if (filters.sort === 'efficiency') return (a.consumption || 999) - (b.consumption || 999);
        if (filters.sort === 'complete') return catalogCompleteness(b, today) - catalogCompleteness(a, today) || `${a.brand} ${a.canonicalModel || a.model}`.localeCompare(`${b.brand} ${b.canonicalModel || b.model}`, 'sv-SE');
        if (filters.sort === 'name') return `${a.brand} ${a.canonicalModel || a.model}`.localeCompare(`${b.brand} ${b.canonicalModel || b.model}`, 'sv-SE');
        return b.score - a.score;
      });
  }, [cars, effectiveAdvisor, filters, route, today]);

  const compareCars = compare.map((id) => cars.find((car) => car.id === id)).filter(Boolean);
  const homeCars = useMemo(() => featuredCarsForHome(cars,true),[cars]);
  const studioHomeModels = useMemo(() => STUDIO_DESIGN ? studioModels(cars, today) : [], [cars, today]);
  const routeCar = route.type === 'car' ? findCarBySlug(cars, route.slug) : null;
  const routeArticle = route.type === 'newsArticle' ? publicArticles(news.articles).find((article) => article.slug === route.slug) : null;
  const segmentSeoRows = route.type === 'segment' ? ranked : null;

  async function runAdvisor(retry = false, patch = null) {
    if (advisorBusy.current) return;
    advisorBusy.current = true;
    const { fresh = false, requirements: sharedRequirements = null, ...fields } = patch || {};
    if (patch) setAdvisor(previous => ({ ...previous, ...fields }));
    const query = { ...(retry && submittedAdvisor ? submittedAdvisor : effectiveAdvisor), ...fields };
    // A new question while an answer is shown is sent with that answer's requirements; the AI decides whether it continues it.
    const answered = advisorResult?.interpreted_requirements && !['catalog_fact', 'catalog_unknown'].includes(advisorResult.mode);
    const previousContext = retry ? advisorPrevious.current : !fresh && answered ? {
      requirements: advisorResult.interpreted_requirements,
      shortlist: (advisorResult.shortlist || []).slice(0, 3).map(item => item.canonicalKey || [item.brand, item.model, item.variant_name].join('|')),
    } : null;
    advisorPrevious.current = previousContext;
    // The address holds the question, so that a reload or a shared link gives the same answer.
    if (route.type === 'home' && typeof window !== 'undefined') window.history.replaceState(window.history.state, '', appPath(advisorSharePath(query)));
    if (!retry && advisorResult && submittedAdvisor) {
      const previous = {
        question: submittedAdvisor.prompt.trim() || 'Förslag utifrån valda inställningar',
        summary: advisorResult.answer_text || advisorResult.summary || advisorStatus.message,
        versions: [...new Set((advisorResult.shortlist || []).slice(0, 3).map(item => {
          const key = item.canonicalKey || [item.brand, item.model, item.variant_name].join('|');
          const car = cars.find(candidate => candidate.canonicalKey === key);
          return car && (car.brand + ' ' + shortModelName(car.brand, car.canonicalModel, car.publicVariant?.variant_name));
        }).filter(Boolean))],
      };
      setAdvisorHistory(entries => [...entries, previous]);
    }
    setSubmittedAdvisor(query);
    setAdvisorStatus({ state: 'loading', message: 'Tolkar dina önskemål och söker passande bilar...' });
    try {
      const result = sharedRequirements ? { ...matchAdvisorVariants(localVariants(cars), sharedRequirements, { mode: 'local', interpretation: 'shared' }), follow_up: false, ask: 'none' }
        : catalogFactAnswer(query.prompt, cars, compareCars.length ? compareCars : homeCars, compareCars.length ? 'ditt jämförelseurval' : 'startsidans bilurval') ?? (isPreview || isOfflineReview() ? localAdvisorResult(query,cars,previousContext) : await requestAdvisor(query,previousContext));
      setAdvisorResult(result);
      // A follow-up depends on the earlier answer, so its link carries the settled requirements.
      if (route.type === 'home' && typeof window !== 'undefined' && (result.follow_up || sharedRequirements)) window.history.replaceState(window.history.state, '', appPath(advisorSharePath(query, result.interpreted_requirements)));
      setAdvisorStatus({state:'ready',message:'Rådet bygger på publicerade biluppgifter.'});
    } catch (error) {
      try {
        setAdvisorResult(localAdvisorResult(query, cars, previousContext));
        setAdvisorStatus({
          state: 'fallback',
          message: 'AI-rådgivaren är tillfälligt otillgänglig. Här visas databaserade förslag; fritextkrav kan inte tolkas fullt ut.'
        });
      } catch {
        setAdvisorResult(null);
        setAdvisorStatus({state:'error',message:'Kraven kunde inte tolkas. Kontrollera siffrorna i frågan och försök igen.'});
      }
    } finally {
      advisorBusy.current = false;
    }
  }

  async function runCompareReport() {
    const selection = compareSelection;
    if (!compareCars.length) {
      setCompareReport(buildLocalCompareReport(compareCars));
      setCompareReportStatus({ state: 'error', message: 'Välj minst en bil för att skapa en rapport.' });
      return;
    }
    if (isPreview || isOfflineReview() || compareCars.some(car => car.priceType === MANUFACTURER_FROM_PRICE)) {
      setCompareReport(buildLocalCompareReport(compareCars));
      setCompareReportStatus({ state: 'ready', message: '' });
      return;
    }
    setCompareReportStatus({ state: 'loading', message: 'Skapar beslutsrapport från verifierade biluppgifter...' });
    try {
      const result = await requestCompareReport(compareCars);
      if (compareSelectionRef.current !== selection) return;
      setCompareReport(result);
      setCompareReportStatus({
        state: 'ready',
        message: result.mode === 'openai' ? 'AI-bedömning baserad på de valda bilarnas uppgifter.' : 'Databaserad bedömning. AI-analys är inte tillgänglig just nu.'
      });
    } catch (error) {
      if (compareSelectionRef.current !== selection) return;
      setCompareReport(null);
      setCompareReportStatus({
        state: 'error',
        message: 'Rapporten kunde inte hämtas. Försök igen. Tabellen, CSV-exporten och kostnadskalkylen fungerar fortfarande.'
      });
    }
  }

  useEffect(() => {
    if (route.type === 'newsArticle') {
      setSeo({
        title: routeArticle ? `${routeArticle.title} | Elbilsagenten` : 'Nyheter | Elbilsagenten',
        description: routeArticle?.intro || 'Nyheter från elbilsvärlden med svenska ögon.',
        jsonLd: routeArticle ? newsJsonLd(routeArticle, BASE_URL) : null
      });
      return;
    }
    if (route.type === 'news') {
      setSeo({ title: 'Elbilsnyheter – modeller, teknik och marknad | Elbilsagenten',
        description: 'Internationella elbilsnyheter med svenska perspektiv, tydliga källor och koppling till ditt nästa bilval.',
        jsonLd: { '@context': 'https://schema.org', '@type': 'CollectionPage', name: 'Elbilsnyheter', url: `${BASE_URL}/nyheter` }
      });
      return;
    }
    if (route.type === 'car') {
      if (routeCar) {
        setSeo({
          title: `${routeCar.brand} ${routeCar.model} – pris, räckvidd och specs | Elbilsagenten`,
          description: `${routeCar.brand} ${routeCar.model}: jämför pris, WLTP-räckvidd, laddning, dragvikt och bagage med verifierade svenska källor.`,
          jsonLd: carJsonLd(routeCar)
        });
        return;
      }
      setSeo({ title: `${dataStatus === 'error' ? 'Biluppgifterna kunde inte hämtas' : dataStatus === 'loading' ? 'Biluppgifter' : 'Bilen hittades inte'} | Elbilsagenten`, description: 'Utforska elbilar, jämför detaljer och hitta en modell som passar dina behov.', jsonLd: null });
      return;
    }
    const routeMetadata = {
      cars: ['Alla elbilar', 'Filtrera elbilar på svenska marknaden efter pris, räckvidd och dina behov.'],
      compare: ['Jämför elbilar', 'Jämför valda elbilar sida vid sida: priser, räckvidd, laddning och uppskattad ägandekostnad.'],
      verification: ['Om våra uppgifter', 'Så använder Elbilsagenten svenska källor och skiljer biluppgifter från antaganden.'],
      contact: ['Kontakt', 'Kontakta ansvarig aktör för Elbilsagenten med frågor, synpunkter och källbelagda rättelser av biluppgifter.'],
      privacy: ['Dina uppgifter', 'Läs hur sökningar hanteras av Elbilsagenten och vilka tjänster som används för bilrådgivning, lagring och drift.'],
    }[route.type];
    if (routeMetadata) {
      setSeo({ title: `${routeMetadata[0]} | Elbilsagenten`, description: routeMetadata[1], jsonLd: null });
      return;
    }
    if (route.type === 'segment') {
      setSeo({
        title: `${route.segment.title} | Elbilsagenten`,
        description: route.segment.description,
        jsonLd: [{
          '@context': 'https://schema.org',
          '@type': 'CollectionPage',
          name: route.segment.title,
          description: route.segment.description,
          url: `${BASE_URL}/${route.segment.slug}`
        }, {
          '@context': 'https://schema.org', '@type': 'ItemList', name: route.segment.title,
          numberOfItems: segmentSeoRows.length,
          itemListElement: segmentSeoRows.slice(0, 12).map((car, index) => ({ '@type': 'ListItem', position: index + 1, name: `${car.brand} ${car.model}`, url: `${BASE_URL}/bilar/${car.id}` }))
        }]
      });
      return;
    }
    setSeo({
      title: 'Elbilsagenten Sverige – hitta rätt elbil med AI',
      description: 'Beskriv budget, körning och behov och få en shortlist med verifierade elbilar, tydliga kompromisser och källor.',
      jsonLd: {
        '@context': 'https://schema.org',
        '@type': 'WebApplication',
        name: 'Elbilsagenten Sverige',
        applicationCategory: 'AutomotiveApplication',
        operatingSystem: 'Web'
      }
    });
  }, [route, routeCar, routeArticle, dataStatus, segmentSeoRows]);

  function toggleCompare(id) {
    setCompare((current) => {
      if (current.includes(id)) return current.filter((item) => item !== id);
      if (current.length >= MAX_COMPARE) return [...current.slice(1), id];
      return [...current, id];
    });
  }
  const compareLimitReached = compare.length >= MAX_COMPARE;
  const contextCars = cars.filter(car => route.carIds?.includes(car.id));
  const suggestedQuestion = contextCars.length ? 'Vad behöver jag veta om ' + contextCars.map(car => [car.brand, vehicleIdentity(car).model, vehicleIdentity(car).variant].filter(Boolean).join(' ')).join(' och ') + '?' : '';
  const costCar = route.type === 'ownership' && route.slug ? cars.find(car => car.id === route.slug) : null;
  const costCars = route.slug ? (costCar ? [costCar] : []) : compareCars;


  return (
    <div className={`appShell biljournal combinationD${STUDIO_DESIGN ? ' studio' : ''} page-${route.type} ${compare.length ? 'hasComparison' : ''}`} onFocusCapture={revealFocusAboveCompareBar}>
      <a className="skipLink" href="#main-content" onClick={(event) => { event.preventDefault(); contentRef.current?.focus(); contentRef.current?.scrollIntoView({ behavior: preferredScrollBehavior(), block: 'start' }); }}>Hoppa till innehållet</a>
      {STUDIO_DESIGN ? <StudioHeader route={route} navigate={navigate} compareCount={compare.length} advisorPath={advisorPath()} /> : (
        <header className="siteHeader premiumHeader bilHeader">
          <AppLink path="/" className="brand brandButton">Elbilsagenten</AppLink>
          <nav aria-label="Huvudnavigation">
            {[[ advisorPath(), 'Rådgivaren', 'home' ], [ '/bilar', 'Alla elbilar', 'cars' ], [ '/jamfor', 'Jämför', 'compare' ], [ '/nyheter', 'Nyheter', 'news' ]].map(([path, label, type]) => <AppLink key={path} path={path} current={(route.type === 'car' || route.type === 'segment' ? 'cars' : route.type === 'newsArticle' ? 'news' : route.type) === type}>{label}{type === 'compare' && compare.length > 0 && <span className="dCompareCount"> ({compare.length})</span>}</AppLink>)}
          </nav>
        </header>
      )}
      <main id="main-content" className="siteMain" ref={contentRef} tabIndex={-1} aria-label="Huvudinnehåll">
      {route.type === 'car' ? (
        dataStatus === 'loading' ? <section className="newsPage"><p role="status">Hämtar bilen...</p></section> : dataStatus === 'error' ? <section className="notFoundPage vehicleContainer"><h1>Biluppgifterna kunde inte hämtas.</h1><p>Försök igen om en stund.</p><button className="uiPrimary" type="button" onClick={() => window.location.reload()}>Försök igen</button></section> : <CarDetailPage
          car={routeCar}
          cars={cars}
          onCompare={toggleCompare}
          selected={routeCar ? compare.includes(routeCar.id) : false}
          compare={compare}
          newsArticles={news.articles}
        />
      ) : (
        <>

      {route.type === 'news' && <NewsPage {...news} navigate={navigate} />}
      {route.type === 'newsArticle' && <NewsArticlePage article={routeArticle} articles={news.articles} loading={news.loading} error={news.error} navigate={navigate} cars={cars} sourceLink={routeLink} renderVehicleCard={(car) => <VehicleCard car={car} selected={compare.includes(car.id)} onCompare={toggleCompare} navigate={navigate} appPath={appPath} renderImage={(item) => <CarImage key={item.id} car={item} />} />} />}

      {route.type === 'home' && (
        <HomePage suggestedQuestion={suggestedQuestion} localAdvisor={isPreview || isOfflineReview()}
          cars={cars}
          today={today}
          dataStatus={dataStatus}
          advisor={effectiveAdvisor}
          setAdvisor={setAdvisor}
          result={advisorResult}
          history={advisorHistory}
          status={advisorStatus}
          submittedAdvisor={submittedAdvisor}
          onSubmit={runAdvisor}
          compare={compare}
          onCompare={toggleCompare}
          onCompareAll={ids => { setCompare(ids.slice(0, MAX_COMPARE)); navigate('/jamfor'); }}
          navigate={navigate}
          appPath={appPath}
          renderImage={(car, priority = false) => <CarImage key={car.id} car={car} priority={priority} wholeFrame />}
          question={STUDIO_DESIGN ? <StudioHero cars={cars} models={studioHomeModels} advisor={effectiveAdvisor} setAdvisor={setAdvisor} onSubmit={runAdvisor}
            status={advisorStatus} dataStatus={dataStatus} suggestedQuestion={suggestedQuestion} /> : null}
          catalogPreview={STUDIO_DESIGN ? <StudioSections cars={cars} today={today} models={studioHomeModels} compare={compare} compareLimitReached={compareLimitReached} onCompare={toggleCompare}
            onOpenCompare={ids => { setCompare(ids.slice(0, MAX_COMPARE)); navigate('/jamfor'); }}
            renderImage={car => <CarImage key={car.id} car={car} wholeFrame />} navigate={navigate} appPath={appPath} news={news} /> : <section className="dWidth dCatalogPreview" aria-labelledby="d-katalog"><h2 id="d-katalog">Bilar ur katalogen</h2><div>
            {homeCars.map(car => <AppLink key={car.id} path={'/bilar/' + car.id}>{car.brand} {car.canonicalModel}</AppLink>)}
            <AppLink path="/bilar">Alla elbilar</AppLink>
          </div></section>}
          newsPreview={STUDIO_DESIGN ? null : <NewsPreview title="Nyheter" articles={news.articles} navigate={navigate} loading={news.loading} error={news.error} illustrated showEmpty />}
        />
      )}

      {route.type === 'verification' && <VerificationPage />}
      {route.type === 'sources' && <BiljournalSources cars={cars} articles={news.articles} target={route.sourceTarget} link={routeLink} />}
      {route.type === 'ownership' && <OwnershipCosts cars={costCars} assumptions={ownership} setAssumptions={setOwnership} link={routeLink} today={today} fullPage />}
      {['contact', 'privacy'].includes(route.type) && <InfoPage type={route.type} />}
      {route.advisorRequirements && <p className="vehicleContainer dFiltered">Visar katalogversioner som uppfyller dina krav. <AppLink path="/bilar">Visa hela katalogen</AppLink></p>}
      {['cars', 'segment'].includes(route.type) && <VehicleCatalog
        advisorLink={<AppLink path={advisorPath(ranked.length === 1 ? [ranked[0].id] : compare)}>Ställ en fråga om bilvalet</AppLink>} cars={cars} ranked={ranked} filters={filters} setFilters={setFilters}
        resetFilters={resetFilters} dataStatus={dataStatus} segment={route.segment}
        compare={compare} onCompare={toggleCompare} navigate={navigate} appPath={appPath}
        renderFilters={(prefix, brands) => <FilterSidebar prefix={prefix} brands={brands} bodies={[...new Set(cars.map((car) => car.body).filter((body) => body !== 'Elbil'))]} filters={filters} setFilters={setFilters} resultCount={ranked.length} totalCount={cars.length} onReset={resetFilters} />}
        renderCard={(car, options = {}) => <CarCard key={options.modelKey || car.id} headingLevel={2} car={car} variants={options.variants} onVariantChange={options.onVariantChange} selected={compare.includes(car.id)} onCompare={() => toggleCompare(car.id)} compareLimitReached={!compare.includes(car.id) && compareLimitReached} />}
      />}
      {route.type === 'compare' && <section className="compareSection vehicleCompare vehicleContainer" id="compare">
        <div className="vehiclePageIntro"><h1>Jämför elbilar</h1><p>Välj upp till tre bilversioner för att jämföra pris, räckvidd, laddning och ägandekostnad.</p><AppLink path={advisorPath(compare)}>Fråga om ditt bilval</AppLink></div>
        <ComparisonSelection cars={compareCars} allCars={cars} onCompare={toggleCompare} renderImage={(car) => <CarImage key={car.id} car={car} />} navigate={navigate} appPath={appPath} />
        {!!compareCars.length && <>
          <div className="comparisonReport">
            <div><span className="vehicleEyebrow"><Sparkles size={16} /> Rådgivning</span><h2>Styrkor, skillnader och kompromisser.</h2><p>Rapportens bedömning är generell. Ditt bilval beror på vilka behov du prioriterar.</p><button className="homeTextLink" type="button" onClick={() => navigate('/')}>Hitta bil utifrån mina behov <ArrowRight size={16} /></button></div>
            <div className="reportCard"><RecommendationText cars={compareCars} report={compareReport} status={compareReportStatus} onRunReport={runCompareReport} onExportCsv={() => exportCompareCsv(compareCars)} /></div>
          </div>
          <section className="comparisonFacts" aria-labelledby="comparison-facts-title"><div className="vehicleSectionHeading"><span className="vehicleEyebrow">Detaljerna som gör skillnad</span><h2 id="comparison-facts-title">Fakta sida vid sida.</h2></div><ComparisonTable cars={compareCars} /></section>
          {advisorResult?.interpreted_requirements && <RequirementChart cars={compareCars} requirements={advisorResult.interpreted_requirements} today={today} />}
          <OwnershipCosts cars={compareCars} assumptions={ownership} setAssumptions={setOwnership} link={routeLink} today={today} />
        </>}
      </section>}

      </>
      )}
      </main>

      {!['car', 'compare', 'news', 'newsArticle', 'verification', 'contact', 'privacy', 'ownership', 'sources'].includes(route.type) && <CompareBar cars={compareCars} onRemove={toggleCompare} onClear={() => setCompare([])} />}
      {STUDIO_DESIGN ? <StudioFooter navigate={navigate} /> : (
      <footer>
        <span><Zap size={16} /> Elbilsagenten · Ditt nästa bilval.</span>
        <div>{[['/kontakt', 'Kontakt'], ['/integritet', 'Dina uppgifter'], ['/verifiering', 'Om våra uppgifter'], ['/kallor', 'Källor och bilder']].map(([path, label]) => <AppLink key={path} path={path}>{label}</AppLink>)}<button type="button" onClick={() => { window.scrollTo({ top: 0, behavior: preferredScrollBehavior() }); document.querySelector('.brandButton')?.focus({ preventScroll: true }); }}><Home size={16} /> Till toppen</button></div>
      </footer>
      )}
    </div>
  );
}


function FilterSidebar({ filters, setFilters, resultCount, totalCount, onReset, prefix = 'catalog', brands = [], bodies = [] }) {
  const update = (key, value) => setFilters({ ...filters, [key]: value });
  return <aside className="filterSidebar vehicleFilters" aria-label="Bilfilter">
    <div className="filterTitle"><SlidersHorizontal size={17} /> Anpassa urvalet<button type="button" onClick={onReset}>Återställ</button></div>
    <label htmlFor={prefix + '-brand'}>Märke</label>
    <select id={prefix + '-brand'} value={filters.brand} onChange={(event) => update('brand', event.target.value)}><option>Alla</option>{brands.map((brand) => <option key={brand}>{brand}</option>)}</select>
    <label htmlFor={prefix + '-body'}>Kaross</label>
    <select id={prefix + '-body'} value={filters.body} onChange={(event) => update('body', event.target.value)}><option>Alla</option>{bodies.map((body) => <option key={body}>{body}</option>)}</select>
    <div className="vehicleFilterRange">
      <label htmlFor={prefix + '-price'}>Maxpris</label>
      <output htmlFor={prefix + '-price'}>{filters.maxPrice == null ? 'Inget pristak' : formatSEK(filters.maxPrice)}</output>
      <input id={prefix + '-price'} type="range" min="100000" max={noPriceCapSliderValue} step="10000"
        value={filters.maxPrice ?? noPriceCapSliderValue}
        aria-valuetext={filters.maxPrice == null ? 'Inget pristak' : formatSEK(filters.maxPrice)}
        onChange={(event) => {
          const value = Number(event.target.value);
          update('maxPrice', value === noPriceCapSliderValue ? null : value);
        }} />
    </div>
    <div className="vehicleFilterRange"><label htmlFor={prefix + '-range'}>Minsta räckvidd</label><output htmlFor={prefix + '-range'}>{filters.minRange ? detailValue(filters.minRange, 'km') : 'Alla räckvidder'}</output><input id={prefix + '-range'} type="range" min="0" max="1000" step="20" value={filters.minRange} onChange={(event) => update('minRange', Number(event.target.value))} /></div>
    <label htmlFor={prefix + '-tow'}>Dragvikt</label>
    <select id={prefix + '-tow'} value={filters.minTow} onChange={(event) => update('minTow', Number(event.target.value))}>{[[0, 'Alla'], [750, 'Minst 750 kg'], [1000, 'Minst 1 000 kg'], [1500, 'Minst 1 500 kg'], [2000, 'Minst 2 000 kg']].map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select>
    <label htmlFor={prefix + '-seats'}>Sittplatser</label>
    <select id={prefix + '-seats'} value={filters.minSeats} onChange={(event) => update('minSeats', Number(event.target.value))}>{[[0, 'Alla'], [5, 'Minst 5'], [6, 'Minst 6'], [7, 'Minst 7']].map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select>
    <div className="filterToggles"><label><input type="checkbox" checked={filters.awdOnly} onChange={(event) => update('awdOnly', event.target.checked)} /> Fyrhjulsdrift</label><label><input type="checkbox" checked={filters.priceKnown} onChange={(event) => update('priceKnown', event.target.checked)} /> Pris angivet</label></div>
    <p className="vehicleFilterNote">{resultCount} av {totalCount} varianter</p>
  </aside>;
}

function decisionSignalsFor(car, advisor = {}) {
  const budget = advisor.budget ?? 0;
  const minRange = advisor.range ?? 0;
  const wantsTow = String(advisor.prompt || '').toLowerCase().includes('drag');
  const signals = [];

  if (car.price && budget && car.price <= budget) {
    signals.push(car.priceType === MANUFACTURER_FROM_PRICE
      ? { type: 'watch', label: 'Slutpris ej verifierat' } : { type: 'good', label: 'Inom budget' });
  }
  if (car.price && budget && car.price > budget) signals.push({ type: 'watch', label: 'Över budget' });
  if (!car.price) signals.push({ type: 'warn', label: 'Pris saknas' });
  if (minRange && car.range >= minRange) signals.push({ type: 'good', label: 'Klarar räckvidd' });
  if (minRange && car.range < minRange) signals.push({ type: 'watch', label: 'Kortare räckvidd' });
  if (car.towing > 0) signals.push({ type: wantsTow ? 'good' : 'neutral', label: 'Dragvikt finns' });
  if (wantsTow && !car.towing) signals.push({ type: 'warn', label: 'Dragvikt saknas' });
  if (car.sourceHash || ['published', 'published_reviewed'].includes(car.validationStatus)) {
    signals.push({ type: 'verified', label: 'Källa verifierad' });
  }

  return signals.slice(0, 5);
}

function CarCard({ car, selected, onCompare, compareLimitReached, variants, onVariantChange, headingLevel = 3 }) {
  return <VehicleCard className="carCard" car={car} selected={selected} headingLevel={headingLevel} compareLimitReached={compareLimitReached} compactImageNotice={catalogImageNoticeDisclosure(car)} showPhotoHighlight={false}
    onCompare={onCompare} variants={variants} onVariantChange={onVariantChange} navigate={navigate} appPath={appPath} renderImage={(item) => <CarImage key={item.id} car={item} wholeFrame />} />;
}

function SegmentHeader({ segment, count }) {
  return (
    <section className="segmentHeader">
      <span className="eyebrow">Guide</span>
      <h1>{segment.title}</h1>
      <p>{segment.description}</p>
      <strong>{count} verifierade bilar matchar segmentet.</strong>
    </section>
  );
}

function VerificationPage() {
  return (
    <section className="verificationPage">
      <div className="sectionIntro wide">
        <span className="eyebrow">Verifiering</span>
        <h1>Så kan du lita mer på uppgifterna.</h1>
        <p>
          Elbilsagenten visar biluppgifter med svenska källor och markerar tydligt när något saknas.
          Målet är att hjälpa dig jämföra utan att blanda ihop säkra uppgifter med antaganden.
        </p>
      </div>
      <div className="verificationGrid">
        <QualityStep icon={CarFront} title="Svensk marknad" text="Vi prioriterar elbilar som är relevanta för svenska köpare och registreras eller säljs här." />
        <QualityStep icon={ShieldCheck} title="Officiella källor" text="Pris, räckvidd, laddning, bagage och dragvikt kontrolleras mot tillverkare eller importör när uppgiften finns." />
        <QualityStep icon={Sparkles} title="AI med kontroll" text="AI kan hjälpa till att läsa källor, men osäkra eller ofullständiga värden visas inte som fakta." />
        <QualityStep icon={BadgeCheck} title="Saknas betyder saknas" text="Om ett fält saknar säker uppgift visar vi “Uppgift saknas” i stället för en missvisande nolla." />
      </div>
      <article className="verificationNote">
        <h2>Om priser</h2>
        <p>
          Om pris saknas betyder det att vi inte har ett säkert officiellt svenskt pris för just den versionen.
          Tillfälliga kampanjer och ordinarie listpris bör hållas isär.
        </p>
      </article>
    </section>
  );
}

function CarDetailPage({ car, cars, onCompare, selected, compare = [], newsArticles = [] }) {
  if (!car) return <section className="notFoundPage vehicleContainer"><h1>Bilen hittades inte.</h1><p>Välj en annan modell i bilguiden.</p><button className="uiPrimary" onClick={() => navigate('/bilar')}>Visa alla bilar</button></section>;
  const identity = vehicleIdentity(car);
  const alternatives = cars.filter((item) => item.canonicalKey?.split('|').slice(0, 2).join('|') !== car.canonicalKey?.split('|').slice(0, 2).join('|'));
  const similarCars = [...alternatives.filter((item) => car.price && item.price && Math.abs(item.price - car.price) < 120000), ...alternatives];
  const distinct = [...new Map(similarCars.map((item) => [item.brand + '|' + item.canonicalModel, item])).values()].slice(0, 3);
  return <div className="vehicleDetail">
    <section className="vehicleDetailHero" aria-labelledby="vehicle-title">
      <div className="bilVehicleLead vehicleContainer">
      <div className="vehicleHeroCopy">
        <a className="vehicleBackLink" href={appPath('/bilar')} onClick={(event) => { if (!event.ctrlKey && !event.metaKey) { event.preventDefault(); navigate('/bilar'); } }}>Alla elbilar <ArrowRight size={15} /></a>
        <span className="vehicleHeroSource"><BadgeCheck size={15} /> Uppgifter med svenska källor</span>
        <h1 id="vehicle-title">{car.brand} {identity.model}<span>{identity.variant}</span></h1>
        <p className="vehicleHeroDescription">{car.rangeVerified != null ? (car.rangeInterval || detailValue(car.rangeVerified, 'km')) + ' ' + (car.rangeIsTarget ? 'räckviddsmål' : 'räckvidd') + ' enligt WLTP. ' : ''}{car.dcVerified != null ? 'DC-laddning upp till ' + detailValue(car.dcVerified, 'kW') + '.' : ''}</p>
        <div className="vehicleHeroActions"><button className="uiPrimary" type="button" aria-pressed={selected} onClick={() => onCompare(car.id)}>{selected ? <Check size={17} /> : <Plus size={17} />}{selected ? 'Tillagd i jämförelse' : 'Lägg till i jämförelse'}</button><AppLink path={advisorPath([car.id])}>Fråga om bilen</AppLink><AppLink path={'/kostnad/'+car.id}>Ägandekostnad <ArrowRight size={16} /></AppLink>{selected && <button className="vehicleHeroCompareLink" type="button" onClick={() => navigate('/jamfor')}>Jämför nu <ArrowRight size={16} /></button>}</div>
      </div>
      <div className="vehicleHeroMedia"><CarImage key={car.id} car={car} priority wholeFrame /></div>
      </div>
      <div className="vehicleHeroStats vehicleContainer">{[[Tag, priceLabel(car), car.price ? formatSEK(car.price) : car.priceWithheldReason ? 'Ej verifierat' : 'Ej angivet'], [Route, car.rangeIsTarget ? 'WLTP-räckviddsmål' : 'WLTP-räckvidd', car.rangeInterval || detailValue(car.rangeVerified, 'km')], [PlugZap, 'DC-laddning', detailValue(car.dcVerified, 'kW')], [Weight, 'Dragvikt', towText(car.towingVerified)]].map(([Icon, label, value]) => <div key={label}><Icon size={20} aria-hidden="true" /><span>{label}</span><strong>{value}</strong></div>)}</div>
    </section>
    <div className="vehicleContainer bilVehicleNotice"><VehicleImageNotice car={car} /></div>
    <nav className="vehicleDetailNav vehicleContainer" aria-label="På bilsidan"><a href="#bilprofil" onClick={jumpToSection}>Överblick</a><a href="#specifikationer" onClick={jumpToSection}>Specifikationer</a><a href="#nyckeltal" onClick={jumpToSection}>Nyckeltal</a></nav>
    <div className="vehicleDetailBody vehicleContainer">
      {car.rangeNote && <p className="vehicleSpecNote">{car.rangeNote}</p>}
      <AiSummaryCard car={car} />
      <EV2VersionGuide car={car} cars={cars} appPath={appPath} />
      <section className="detailSectionGrid" id="specifikationer" aria-label="Detaljerade specifikationer">
        <DetailInfoCard eyebrow="Översikt" title="Pris och grunddata" source={car.source} verifiedAt={car.verifiedAt} priceSource={car.priceSource} priceVerifiedAt={car.priceVerifiedAt} priceLink={car.priceLink} priceCheckedAt={car.priceCheckedAt} items={[[priceLabel(car), car.price ? formatSEK(car.price) : car.priceWithheldReason ? 'Ej verifierat' : 'Ej angivet'], ['Drivning', car.drivetrain === 'Ej verifierad' ? 'Uppgift saknas' : car.drivetrain], ['Kaross', car.body === 'Elbil' ? 'Uppgift saknas' : car.body]]} />
        <DetailInfoCard eyebrow="Räckvidd och laddning" title="Energi i vardagen" source={car.source} verifiedAt={car.verifiedAt} note={car.consumptionNote} items={[[ car.rangeIsTarget ? 'WLTP-räckviddsmål' : 'WLTP-räckvidd', car.rangeInterval || detailValue(car.rangeVerified, 'km')], ['Batteri', detailValue(car.batteryVerified, 'kWh')], ['DC-laddning', detailValue(car.dcVerified, 'kW')], ['AC-laddning', detailValue(car.acVerified, 'kW')], [car.consumptionInterval ? 'Förbrukning, WLTP-intervall' : car.consumptionNote ? 'Förbrukning, grundutförande' : 'Förbrukning', car.consumptionInterval || (car.consumptionVerified != null ? formatDecimal(car.consumptionVerified) + ' kWh/100 km' : 'Uppgift saknas')]]} />
        <DetailInfoCard eyebrow="Praktikalitet" title="Plats för ditt liv" source={car.source} verifiedAt={car.verifiedAt} note={car.practicalNote} items={[[ 'Dragvikt', towText(car.towingVerified)], ['Bagage', detailValue(car.cargoVerified, 'liter')], ['Säten', detailValue(car.seatsVerified)]]} />
      </section>
      <div id="nyckeltal"><DecisionMetricsCard car={car} cars={cars} /></div>
    </div>
    <p className="bilSourceContext vehicleContainer"><AppLink path={variantSourcePath(car.id)}>Källor för modellen</AppLink></p>
    <NewsPreview articles={newsArticles} navigate={navigate} title="Nyheter om modellen" relatedKey={car.canonicalKey?.split('|').slice(0, 2).join('|')} />
    <section className="vehicleSimilar vehicleContainer"><div className="vehicleSectionHeading"><h2>Andra elbilar att jämföra</h2></div><div className="vehicleCardGrid">{distinct.map((item) => <CarCard key={item.id} car={item} selected={compare.includes(item.id)} onCompare={() => onCompare(item.id)} compareLimitReached={compare.length >= 3 && !compare.includes(item.id)} />)}</div></section>
  </div>;
}

function AiSummaryCard({ car }) {
  const strengths = [car.rangeVerified != null ? (car.rangeInterval || detailValue(car.rangeVerified, 'km')) + ' ' + (car.rangeIsTarget ? 'räckviddsmål' : 'räckvidd') + ' enligt WLTP.' : null, car.dcVerified != null ? 'DC-laddning upp till ' + detailValue(car.dcVerified, 'kW') + '.' : null, car.towingVerified != null ? 'Dragvikt: ' + towText(car.towingVerified) + '.' : null].filter(Boolean);
  const missing = [[car.price, 'svenskt pris'], [car.dcVerified, 'DC-laddning'], [car.towingVerified, 'dragvikt']].filter(([value]) => value == null).map(([, label]) => label);
  const practical = [car.seatsVerified != null ? car.seatsVerified + ' säten.' : null, car.cargoVerified != null ? 'Bagageutrymme: ' + car.cargoVerified + ' liter.' : null].filter(Boolean);
  return <section className="vehicleAssessment" id="bilprofil"><div><h2>Uppgifter för den här versionen</h2><p>Räckvidden mäts enligt WLTP. Väder, hastighet och last påverkar hur långt du kommer.</p></div><div className="vehicleAssessmentColumns"><SummaryBlock title="Säten och bagage" items={practical.length ? practical : ['Verifierade uppgifter saknas.']} /><SummaryBlock title="Räckvidd, laddning och dragvikt" items={strengths.length ? strengths : ['Uppgift saknas i databasen.']} />{!!missing.length && <SummaryBlock title="Uppgifter som saknas" items={missing} />}</div></section>;
}

function DecisionMetricsCard({ car, cars }) {
  return (
    <section className="decisionMetricsCard">
      <div>
        <span className="eyebrow">Beslutsnyckeltal</span>
        <h2>Nyckeltal för ditt bilval.</h2>
        <p>Nyckeltalen räknas bara på validerade publicerade fält och ska ses som stöd, inte som offert.</p>
      </div>
      <div className="decisionMetricGrid">
        {decisionMetricsFor(car, cars).map((metric) => (
          <article key={metric.label}>
            <span>{metric.label}</span>
            <strong>{metric.value}</strong>
            <p>{metric.note}</p>
          </article>
        ))}
      </div>
    </section>
  );
}

function SummaryBlock({ title, items }) {
  return (
    <div>
      <h3>{title}</h3>
      <ul>
        {items.map((item) => <li key={item}><Check size={15} /> {item}</li>)}
      </ul>
    </div>
  );
}

const swedishDate = (value) => {
  const date = /^\d{4}-\d{2}-\d{2}/.test(value || '') ? new Date(value.slice(0, 10) + 'T12:00:00Z') : null;
  return date && !Number.isNaN(date.valueOf()) ? new Intl.DateTimeFormat('sv-SE', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' }).format(date) : value;
};

function DetailInfoCard({ eyebrow, title, items, verifiedAt, priceSource, priceVerifiedAt, priceLink, priceCheckedAt, note }) {
  return (
    <article className="detailInfoCard">
      <span className="eyebrow">{eyebrow}</span>
      <h2>{title}</h2>
      <dl>
        {items.map(([label, value]) => (
          <div key={label}>
            <dt>{label}</dt>
            <dd>{value}</dd>
          </div>
        ))}
      </dl>
      {note && <p className="specQualificationNote">{note}</p>}
      {priceLink && priceCheckedMonth(priceCheckedAt) && <p className="sectionSource"><span>Pris kontrollerat <time dateTime={priceCheckedAt}>{priceCheckedMonth(priceCheckedAt)}</time>. Priser kan ändras. <a href={priceLink} target="_blank" rel="noopener noreferrer">Se tillverkarens pris</a></span></p>}
      {verifiedAt && !(priceSource && priceVerifiedAt === verifiedAt) && <p className="sectionSource"><span>Uppgifterna kontrollerade <time dateTime={verifiedAt}>{swedishDate(verifiedAt)}</time>.</span></p>}
    </article>
  );
}

function CarImage({ car, priority = false, wholeFrame = false }) {
  const [failedImage, setFailedImage] = useState(null);
  if (STUDIO_DESIGN && car?.imageGenerated && failedImage !== car.image) {
    return <><img className="stGeneratedImage" src={assetPath(car.image)} width={car.imageWidth} height={car.imageHeight}
      alt={`AI-genererad illustration av ${car.brand} ${car.canonicalModel || car.model}`} loading={priority ? 'eager' : 'lazy'}
      fetchPriority={priority ? 'high' : 'auto'} decoding="async" onError={() => setFailedImage(car.image)} />
      <span className="stAiLabel" aria-hidden="true">AI-genererad illustration</span></>;
  }
  if (!STUDIO_DESIGN && car?.image && failedImage !== car.image) {
    const responsive = car.imageFullFrame ? null : imageVariants[car.image];
    const presentation = responsive && imagePresentation.models.find(item => item.asset_url === car.image);
    const fallback = responsive?.variants.find((item) => item.width >= 800)?.url || car.image;
    const image = isOfflineReview() && !fallback.startsWith('/') ? '' : assetPath(fallback);
    if (image) return <img style={wholeFrame || car.imageFullFrame ? { objectFit: 'contain', objectPosition: 'center' } : presentation ? { objectFit: presentation.object_fit, objectPosition: presentation.object_position } : undefined} src={image} srcSet={isOfflineReview() ? undefined : responsive?.variants.map((item) => `${assetPath(item.url)} ${item.width}w`).join(', ')} sizes={responsive ? priority ? '100vw' : '(max-width: 800px) calc(100vw - 32px), (max-width: 1280px) 50vw, 620px' : undefined} width={car.imageWidth} height={car.imageHeight} alt={`${car.brand} ${car.canonicalModel || car.model}, modellbild`} loading={priority ? 'eager' : 'lazy'} fetchPriority={priority ? 'high' : 'auto'} decoding="async" onError={() => setFailedImage(car.image)} />;
  }
  const message = isOfflineReview() && car?.image && failedImage !== car.image ? 'Bild ej med i förhandsvisningen' : 'Bild saknas';
  return (
    <div className="missingCarImage" role="img" aria-label={`${message} för ${car?.brand ?? ''} ${car?.model ?? ''}`.trim()}>
      <CarFront size={28} />
      <span>{message}</span>
    </div>
  );
}

function Metric({ icon: Icon, label, value }) {
  const missing = value === 'Uppgift saknas' || value === 'Ej angivet';
  return (
    <div className={`metricItem ${missing ? 'isMissing' : ''}`} title={missing ? 'Tillverkaren/importören har inte ett verifierat publicerat värde för detta fält.' : undefined}>
      {Icon && <Icon size={20} aria-hidden="true" />}
      <span>{label}</span>
      <strong>{value}</strong>
      {missing && <small>Ej verifierat</small>}
    </div>
  );
}

function CompareBar({ cars, onRemove, onClear }) {
  useLayoutEffect(() => {
    if (cars.length) revealFocusAboveCompareBar({ target: document.activeElement });
  }, [cars.length]);
  if (!cars.length) return null;
  return <aside className="vehicleCompareBar" aria-label="Din jämförelse"><strong><GitCompareArrows size={18} /> {cars.length} av {MAX_COMPARE}</strong><div className="vehicleCompareChips">{cars.map((car) => <button key={car.id} type="button" onClick={() => onRemove(car.id)} aria-label={'Ta bort ' + car.brand + ' ' + car.model}><span>{car.brand} {car.model}</span><X size={14} /></button>)}</div><button className="vehicleCompareClear" type="button" onClick={onClear} aria-label="Rensa jämförelse" title="Rensa jämförelse"><RotateCcw size={16} /></button><button className="uiPrimary" type="button" onClick={() => navigate('/jamfor')}>Jämför <ArrowRight size={16} /></button></aside>;
}

function RecommendationText({ cars, report, status, onRunReport, onExportCsv }) {
  if (cars.length === 0) {
    return <p>Välj upp till tre bilar i listan ovan så sammanfattar vi kompromisserna här.</p>;
  }
  if (report?.winner) {
    const winner = report.winner;
    const compared = report.compared ?? [];
    const alternative = compared.find((item) => item.variant_key !== winner.variant_key);
    const primaryReason = report.reasons?.[0] ?? 'Starkast helhetsbalans i jämförelsen.';
    const primaryTradeoff = report.tradeoffs?.[0] ?? 'Kontrollera detaljerna mot dina egna krav innan beslut.';

    return (
      <div className="reportBody">
        <div className="reportWinner">
          <span><Sparkles size={14} /> Högst i rapportens viktning</span>
          <strong>{winner.name}</strong>
          <p>{report.summary}</p>
          {winner.source_url && (
            <a href={winner.source_url} target="_blank" rel="noreferrer">
              Källa <ExternalLink size={13} />
            </a>
          )}
        </div>
        <div className="reportInsightGrid">
          <ReportInsightCard title="Varför" text={primaryReason} icon={BadgeCheck} />
          <ReportInsightCard title="Tänk på" text={primaryTradeoff} icon={ShieldCheck} />
          <ReportInsightCard
            title="Alternativ"
            text={alternative ? `${alternative.name} om prioriteringen skiftar.` : 'Lägg till fler bilar för tydligare alternativ.'}
            icon={ArrowRight}
          />
        </div>
        <div className="reportCompared">
          {compared.map((item) => (
            <div key={item.variant_key} className={item.variant_key === winner.variant_key ? 'isWinner' : ''}>
              <strong>{item.name}</strong>
              <span>{Math.round(item.decision_score)} poäng</span>
              <small>
                {item.price_sek ? (cars.some(car => car.canonicalKey === item.variant_key && car.priceType === MANUFACTURER_FROM_PRICE)
                  ? 'Fr\u00e5n ' + formatSEK(item.price_sek) : formatSEK(item.price_sek)) : 'Pris saknas'} · {item.wltp_range_km ? `${detailValue(item.wltp_range_km, 'km')} WLTP` : 'WLTP saknas'}
              </small>
              {item.source_url && <AppLink path="/kallor?post=bilfakta">Källor för bilfakta</AppLink>}
            </div>
          ))}
        </div>
        <button type="button" onClick={onRunReport} disabled={status.state === 'loading'}>
          {status.state === 'loading' ? 'Uppdaterar...' : 'Uppdatera rapport'}
        </button>
        <button type="button" className="secondaryReportAction" onClick={onExportCsv}>Exportera CSV</button>
        {status.message && <span className={`reportStatus ${status.state}`}>{status.message}</span>}
      </div>
    );
  }
  if (cars.length === 1) {
    return (
      <div className="reportBody">
        <p>
          Du jämför just nu bara <strong>{cars[0].brand} {cars[0].model}</strong>. Lägg till en eller
          två till så blir kontrasten mellan alternativen tydligare.
        </p>
        <button type="button" onClick={onRunReport} disabled={status.state === 'loading'}>
          {status.state === 'loading' ? 'Skapar...' : 'Skapa rapport'}
        </button>
        <button type="button" className="secondaryReportAction" onClick={onExportCsv}>Exportera CSV</button>
        {status.message && <span className={`reportStatus ${status.state}`}>{status.message}</span>}
      </div>
    );
  }
  return (
    <div className="reportBody">
      <p>
        Välj upp till tre bilar och skapa en rapport med styrkor, kompromisser och tydliga källor.
      </p>
        <button type="button" onClick={onRunReport} disabled={status.state === 'loading'}>
        {status.state === 'loading' ? 'Skapar...' : 'Skapa rapport'}
      </button>
      <button type="button" className="secondaryReportAction" onClick={onExportCsv}>Exportera CSV</button>
      {status.message && <span className={`reportStatus ${status.state}`}>{status.message}</span>}
    </div>
  );
}

function ReportInsightCard({ title, text, icon: Icon }) {
  return (
    <article className="reportInsightCard">
      <span><Icon size={14} /> {title}</span>
      <p>{text}</p>
    </article>
  );
}

function ComparisonTable({ cars }) {
  if (!cars.length) return null;
  const valueMetric = (field) => (car) => car[field];
  const rows = [
    { label: 'Pris', get: (car) => car.price ? priceLabel(car) + ': ' + formatSEK(car.price) : car.priceWithheldReason ? 'Ej verifierat' : 'Ej angivet', value: (car) => car.priceType && car.priceType !== MANUFACTURER_FROM_PRICE ? car.price : null, best: 'min', comparable: new Set(cars.filter(car => car.price && car.priceType && car.priceType !== MANUFACTURER_FROM_PRICE).map(car => car.priceType)).size === 1 },
    { label: 'WLTP-räckvidd', get: (car) => (car.rangeInterval || detailValue(car.rangeVerified, 'km')) + (car.rangeIsTarget ? ' (tillverkarens mål)' : ''), value: car => car.rangeIsTarget || car.rangeInterval ? null : car.rangeVerified, best: 'max' },
    { label: 'Batteri', get: (car) => detailValue(car.batteryVerified, 'kWh') },
    { label: 'DC-laddning', get: (car) => detailValue(car.dcVerified, 'kW'), value: valueMetric('dcVerified'), best: 'max' },
    { label: 'AC-laddning', get: (car) => detailValue(car.acVerified, 'kW') },
    { label: 'Förbrukning WLTP', get: (car) => car.consumptionInterval || (car.consumptionVerified != null ? formatDecimal(car.consumptionVerified) + ' kWh/100 km' + (car.consumptionNote ? ' (grundutförande)' : '') : 'Uppgift saknas'), value: car => car.consumptionInterval ? null : car.consumptionVerified, best: 'min' },
    { label: 'Bagage', get: (car) => detailValue(car.cargoVerified, 'liter'), value: valueMetric('cargoVerified'), best: 'max' },
    { label: 'Dragvikt', get: (car) => towText(car.towingVerified), value: valueMetric('towingVerified'), best: 'max' },
    { label: 'Säten', get: (car) => detailValue(car.seatsVerified) },
    { label: 'Drivning', get: (car) => car.drivetrain === 'Ej verifierad' ? 'Uppgift saknas' : car.drivetrain },
    { label: 'Räckvidd per 100 000 kr', get: (car) => car.price && car.priceType === 'list_price' && car.rangeVerified && !car.rangeIsTarget ? (car.rangeInterval ? 'Upp till ' : '') + Math.round(car.rangeVerified / (car.price / 100000)) + ' km' : 'Uppgift saknas' }
  ];
  return <div className="comparisonTable" tabIndex={0} role="region" aria-label="Jämförelse av elbilar, rulla i sidled">
    <table style={{ '--comparison-car-count': cars.length }}><caption className="srOnly">Valda varianter och deras uppgifter</caption>
      <thead><tr><th scope="col">Egenskap</th>{cars.map((car) => <th scope="col" key={car.id}>{car.brand} {car.model}</th>)}</tr></thead>
      <tbody>{rows.map((row) => {
        const values = cars.map(row.value || (() => null)).filter((value) => Number.isFinite(value));
        const meaningful = row.best && row.comparable !== false && values.length > 1 && Math.min(...values) !== Math.max(...values);
        const best = meaningful ? (row.best === 'min' ? Math.min(...values) : Math.max(...values)) : null;
        return <tr key={row.label}><th scope="row">{row.label}</th>{cars.map((car) => {
          const highlighted = best !== null && row.value(car) === best;
          const tip = highlighted ? (row.best === 'min' ? 'Lägst' : 'Högst') + ' angivet värde bland de valda bilarna med denna uppgift. Saknade uppgifter är inte medräknade.' : undefined;
          return <td key={car.id} className={highlighted ? 'bestCell' : undefined} title={tip}><span>{row.get(car)}{highlighted && <small>{row.best === 'min' ? 'Lägst' : 'Högst'}</small>}</span></td>;
        })}</tr>;
      })}<tr><th scope="row">Källa</th>{cars.map((car) => <td key={car.id}><AppLink path={variantSourcePath(car.id)}>Källor för versionen</AppLink>{car.verifiedAt && <small>Verifierad {car.verifiedAt}</small>}</td>)}</tr></tbody>
    </table>
  </div>;
}

function VerificationBadge({ compact = false, date }) {
  return (
        <span className={`verificationBadge ${compact ? 'compact' : ''}`}>
      <BadgeCheck size={compact ? 14 : 16} />
      {compact ? (date ? `Verifierad ${date}` : 'Källa finns') : 'Verifierade svenska källor'}
    </span>
  );
}


function QualityStep({ icon: Icon = HeartHandshake, title, text }) {
  return (
    <article>
      <Icon size={22} />
      <h2>{title}</h2>
      <p>{text}</p>
    </article>
  );
}

if (!import.meta.env.SSR) {
  const root = document.getElementById('root');
  const bootstrap = document.getElementById('public-page-data');
  let initialData;
  try { if (bootstrap) initialData = JSON.parse(bootstrap.textContent); } catch { /* Recover through the normal public-data loaders. */ }
  if (isOfflineReview() && initialData) createRoot(root).render(<App initialData={initialData} />);
  else if (initialData && Array.isArray(initialData.records) && Array.isArray(initialData.articles)) {
    const actual = window.location.pathname.replace(/\/$/, '') || '/';
    if (actual === initialData.path.replace(/\/$/, '') || actual === '/' && initialData.path === '/') hydrateRoot(root, <App initialData={initialData} />);
    else createRoot(root).render(<App initialData={{ ...initialData, path: window.location.pathname }} />);
  } else createRoot(root).render(<App />);
}
