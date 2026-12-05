import React, { useEffect, useRef, useState } from 'react';
import { ArrowRight, ArrowUpRight, Check, GitCompareArrows, LayoutGrid, List, Plus, Search, SlidersHorizontal, X } from 'lucide-react';
import { expiredPrice, metricText, towText } from './advisor-presentation.js';
import { VehicleImageNotice } from './vehicle-image-notice.jsx';
import { NeedGuide } from './need-guide.jsx';
import { groupCatalogVariants, vehiclePriceLabel } from './vehicle-catalog.js';
import { priceOfferEnd } from './price-evidence.js';

export const vehicleMoney = (value) => new Intl.NumberFormat('sv-SE').format(value) + ' kr';
export const vehicleMetric = metricText;
export { vehiclePriceLabel };
const validDate = (value) => /^\d{4}-\d{2}-\d{2}$/.test(value || '');

export function vehicleIdentity(car) {
  const canonical = car.canonicalModel || car.model;
  if (car.model.toLowerCase().startsWith(canonical.toLowerCase())) {
    return { model: car.model.slice(0, canonical.length), variant: car.model.slice(canonical.length).trim() };
  }
  return { model: car.model, variant: '' };
}

export function VehicleLink({ car, navigate, children, className, appPath, describedBy }) {
  const path = `/bilar/${car.id}`;
  return <a className={className} href={appPath(path)} aria-describedby={describedBy} onClick={(event) => {
    if (event.button === 0 && !event.metaKey && !event.ctrlKey && !event.shiftKey && !event.altKey) { event.preventDefault(); navigate(path); }
  }}>{children}</a>;
}

export function VehicleCard({ car, selected, onCompare, navigate, renderImage, appPath, recommendation, variants, onVariantChange, className = '', compareLimitReached = false, headingLevel = 3, sharedImageNoticeId, compactImageNotice = false, showPhotoHighlight = true }) {
  const identity = vehicleIdentity(car);
  const disclosureId = compactImageNotice && car.image && car.imageNotice && !sharedImageNoticeId ? 'catalog-image-note-' + car.id : undefined;
  const Heading = 'h' + headingLevel;
  const priceType = vehiclePriceLabel(car);
  const offerEnd = priceOfferEnd(car.priceType, car.priceValidUntil);
  const highlight = car.rangeVerified >= 650 ? `${vehicleMetric(car.rangeVerified, 'km')} WLTP` : car.towingVerified >= 2000 ? `${vehicleMetric(car.towingVerified, 'kg')} dragvikt` : null;
  const isExpired = expiredPrice(car);
  return <article className={`vehicleCard homeVehicleCard ${className}`}>
    <VehicleLink car={car} navigate={navigate} appPath={appPath} className="homeVehiclePhoto" describedBy={sharedImageNoticeId || disclosureId}>{renderImage(car)}{showPhotoHighlight && highlight && <span className="vehiclePhotoLabel">{highlight}</span>}</VehicleLink>
    <div className="homeVehicleBody">
      <div className="vehicleCardIdentity">
        <Heading className="vehicleCardTitle"><VehicleLink car={car} navigate={navigate} appPath={appPath}>{car.brand} {identity.model}</VehicleLink></Heading>
        {variants?.length > 1 ? <label className="vehicleVariantPicker"><span>Version <small>{variants.length} i urvalet</small></span><select aria-label={`Version för ${car.brand} ${identity.model}`} value={car.id} disabled={!onVariantChange} onChange={onVariantChange ? event => onVariantChange(event.target.value) : undefined}>{variants.map(variant => <option key={variant.id} value={variant.id}>{vehicleIdentity(variant).variant || variant.variantName || variant.model}</option>)}</select></label> : <p className="vehicleVariant">{identity.variant || 'Modelluppgifter'}</p>}
      </div>
      <div className="vehicleCardDetails">
        <p className={isExpired ? 'homeVehiclePrice homeVehiclePrice--expired' : 'homeVehiclePrice'}>{car.price ? <>{vehicleMoney(car.price)}<span>{priceType}{offerEnd && offerEnd >= new Date().toISOString().slice(0, 10) ? ` \u00b7 g\u00e4ller till ${offerEnd}` : ''}</span></> : car.priceWithheldReason ? <>Pris ej verifierat<span>Tidigare lagererbjudande</span></> : <>Pris ej angivet<span>Svenskt pris saknas i underlaget</span></>}</p>
        <dl className="homeVehicleSpecs">
          {[[car.rangeIsTarget ? 'WLTP-mål' : 'WLTP', car.rangeInterval || vehicleMetric(car.rangeVerified, 'km')], ['DC-laddning', vehicleMetric(car.dcVerified, 'kW')], ['Dragvikt', towText(car.towingVerified)], ['Bagage', vehicleMetric(car.cargoVerified, 'l')]].map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}
        </dl>
        {car.rangeNote && <p className="vehicleSpecNote">{car.rangeNote}</p>}
        {recommendation && <div className="homeVehicleReason"><h4>Varför den passar</h4><ul>{recommendation.reasons?.slice(0, 2).map((reason) => <li key={reason}><Check size={15} />{reason}</li>)}</ul>{!!recommendation.tradeoffs?.length && <><h4>Att tänka på</h4><p>{recommendation.tradeoffs.slice(0, 2).join(' ')}</p></>}</div>}
        <div className="vehicleSourceLine"><span>Biluppgifter kontrollerade</span>{validDate(car.verifiedAt) && <time dateTime={car.verifiedAt}>{car.verifiedAt}</time>}</div>
        {car.priceSource && validDate(car.priceVerifiedAt) && <div className="vehicleSourceLine"><span>Pris kontrollerat</span><time dateTime={car.priceVerifiedAt}>{car.priceVerifiedAt}</time></div>}
        <div className="homeVehicleActions"><VehicleLink car={car} navigate={navigate} appPath={appPath}>Visa detaljer <ArrowUpRight size={16} /></VehicleLink><button type="button" aria-pressed={selected} onClick={() => onCompare(car.id)} title={selected ? 'Ta bort ur jämförelse' : compareLimitReached ? 'Ersätter äldsta valet i jämförelsen' : 'Lägg till i jämförelse'}>{selected ? <Check size={16} /> : <GitCompareArrows size={16} />}{selected ? 'Vald' : 'Jämför'}</button></div>
      </div>
    </div>
    {!sharedImageNoticeId && <VehicleImageNotice car={car} disclosureId={disclosureId} />}
  </article>;
}

function CatalogModelGroup({ group, renderCard }) {
  const [chosen, setChosen] = useState(null);
  const [interactive, setInteractive] = useState(false);
  useEffect(() => { setInteractive(true); }, []);
  const car = group.variants.find(variant => variant.id === chosen) || group.variants[0];
  return renderCard(car, { variants: group.variants, onVariantChange: interactive ? setChosen : null, modelKey: group.key });
}

export function VehicleCatalog({ advisorLink, cars, ranked, filters, setFilters, resetFilters, dataStatus, segment, renderFilters, renderCard, onCompare, compare, navigate, appPath }) {
  const [view, setView] = useState('grid');
  const [drawerOpen, setDrawerOpen] = useState(false);
  const dialog = useRef(null);
  const filterTrigger = useRef(null);
  useEffect(() => {
    if (!drawerOpen) return;
    dialog.current?.showModal();
    const screen = window.matchMedia('(max-width: 800px)');
    const closeOnDesktop = () => {
      if (!screen.matches) {
        dialog.current?.close();
        setDrawerOpen(false);
        document.getElementById('desktop-brand')?.focus();
      }
    };
    screen.addEventListener('change', closeOnDesktop);
    const previous = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => { screen.removeEventListener('change', closeOnDesktop); document.body.style.overflow = previous; };
  }, [drawerOpen]);
  const closeDrawer = () => { dialog.current?.close(); setDrawerOpen(false); filterTrigger.current?.focus(); };
  const brands = [...new Set(cars.map((car) => car.brand))].sort();
  const modelGroups = groupCatalogVariants(ranked);
  return <section className="vehicleCatalog vehicleContainer" id="cars" aria-labelledby="catalog-title">
    <div className="vehiclePageIntro"><span className="vehicleEyebrow">Elbilsagenten / {segment ? 'Dina behov' : 'Alla elbilar'}</span><h1 id="catalog-title">{segment?.title || 'Sök bland elbilar'}</h1><p>{segment?.description || 'Sök på modell eller filtrera på pris, räckvidd och andra behov.'}</p>{advisorLink}</div>
    <div className="catalogLayout">
      <div className="catalogFiltersDesktop">{renderFilters('desktop', brands)}</div>
      <div className="catalogResults">
        <div className="catalogToolbar">
          <div className="catalogResultCount" role="status"><strong>{view === 'grid' ? modelGroups.length : ranked.length}</strong> {view === 'grid' ? modelGroups.length === 1 ? 'modell' : 'modeller' : ranked.length === 1 ? 'variant' : 'varianter'}{view === 'grid' && <span> · {ranked.length} varianter</span>}</div>
          <button ref={filterTrigger} type="button" className="catalogFilterTrigger" onClick={() => setDrawerOpen(true)}><SlidersHorizontal size={16} /> Filter</button>
          <label className="catalogSort"><span>Sortera</span><select aria-label="Sortera bilar" value={filters.sort} onChange={(event) => setFilters({ ...filters, sort: event.target.value })}><option value="complete">Fullständiga uppgifter först</option><option value="name">Märke och modell</option><option value="price">Lägst pris</option><option value="range">Längst räckvidd</option><option value="efficiency">Lägst förbrukning</option></select></label>
          <div className="catalogViewToggle" role="group" aria-label="Visningsläge"><button type="button" aria-pressed={view === 'grid'} title="Kortvy" aria-label="Kortvy" onClick={() => setView('grid')}><LayoutGrid size={17} /></button><button type="button" aria-pressed={view === 'table'} title="Tabellvy" aria-label="Tabellvy" onClick={() => setView('table')}><List size={18} /></button></div>
        </div>
        <label className="catalogSearch"><Search size={18} /><input aria-label="Sök bilmodell" type="search" value={filters.query} onChange={(event) => setFilters({ ...filters, query: event.target.value })} placeholder="Sök på märke, modell eller variant" /></label>
        {dataStatus === 'loading' ? <div className="catalogLoading" role="status">Hämtar elbilar...</div> : ranked.length === 0 ? <div className="vehicleEmpty"><Search size={28} /><h2>{dataStatus === 'error' ? 'Biluppgifterna kunde inte hämtas.' : 'Ingen bil matchar just nu.'}</h2><p>{dataStatus === 'error' ? 'Försök igen om en stund.' : 'Prova en annan budget, räckvidd eller sökning.'}</p><button type="button" className="uiPrimary" onClick={dataStatus === 'error' ? () => window.location.reload() : resetFilters}>{dataStatus === 'error' ? 'Försök igen' : 'Återställ filter'}</button></div> : view === 'grid' ? <div className="carGrid vehicleCardGrid">{modelGroups.map(group => <CatalogModelGroup key={group.key} group={group} renderCard={renderCard} />)}</div> : <div className="vehicleTableScroll" tabIndex={0} role="region" aria-label="Bilöversikt, rulla i sidled"><table className="catalogTable"><caption className="srOnly">Elbilar som matchar dina filter</caption><thead><tr>{['Bil', 'Pris', 'WLTP', 'DC-laddning', 'Dragvikt', 'Jämför'].map((label) => <th scope="col" key={label}>{label}</th>)}</tr></thead><tbody>{ranked.map((car) => <tr key={car.id}><th scope="row"><VehicleLink car={car} navigate={navigate} appPath={appPath}>{car.brand} {car.model}<ArrowUpRight size={14} /></VehicleLink></th><td className={expiredPrice(car) ? 'catalogExpiredPrice' : undefined}>{car.price ? vehicleMoney(car.price) : 'Ej angivet'}{(expiredPrice(car) || car.priceType && car.priceType !== 'list_price') && <small>{vehiclePriceLabel(car)}</small>}</td><td>{vehicleMetric(car.rangeVerified, 'km')}{car.rangeIsTarget && <small>Tillverkarens mål</small>}</td><td>{vehicleMetric(car.dcVerified, 'kW')}</td><td>{towText(car.towingVerified)}</td><td><button aria-label={`Jämför ${car.brand} ${car.model}`} aria-pressed={compare.includes(car.id)} onClick={() => onCompare(car.id)}>{compare.includes(car.id) ? <Check size={18} /> : <Plus size={18} />}</button></td></tr>)}</tbody></table></div>}
      </div>
    </div>
    {drawerOpen && <dialog ref={dialog} className="catalogFilterDialog" aria-labelledby="mobile-filter-title" onCancel={(event) => { event.preventDefault(); closeDrawer(); }} onClose={() => { setDrawerOpen(false); filterTrigger.current?.focus(); }}><div className="catalogDialogHeading"><h2 id="mobile-filter-title">Anpassa urvalet</h2><button type="button" aria-label="Stäng filter" onClick={closeDrawer}><X size={22} /></button></div>{renderFilters('mobile', brands)}<button className="uiPrimary" type="button" onClick={closeDrawer}>Visa {ranked.length} varianter <ArrowRight size={17} /></button></dialog>}
    {segment && <NeedGuide slug={segment.slug} appPath={appPath} navigate={navigate} />}
  </section>;
}

export function ComparisonSelection({ cars, allCars, onCompare, renderImage, navigate, appPath }) {
  return <div className="comparisonSelection" aria-label="Valda bilar">
    {cars.map((car) => <article className="comparisonVehicle" key={car.id}>
      <div className="comparisonVehiclePhoto">{renderImage(car)}<VehicleImageNotice car={car} /></div>
      <div>
        <div className="comparisonVehicleHeading"><span>{car.brand}</span><button type="button" aria-label={`Ta bort ${car.brand} ${car.model}`} onClick={() => onCompare(car.id)}><X size={17} /></button></div>
        <h2 title={car.model}><VehicleLink car={car} navigate={navigate} appPath={appPath}>{car.model}</VehicleLink></h2>
        <p>{car.price ? vehicleMoney(car.price) : 'Pris ej angivet'}</p><small className="comparisonPriceType">{car.price ? vehiclePriceLabel(car) : ''}</small>
      </div>
    </article>)}
    {cars.length < 3 && <ComparisonPicker cars={cars} allCars={allCars} onCompare={onCompare} navigate={navigate} appPath={appPath} />}
  </div>;
}

// Choose make, then model, then version, instead of one long list of every version.
function ComparisonPicker({ cars, allCars, onCompare, navigate, appPath }) {
  const [brand, setBrand] = useState('');
  const [model, setModel] = useState('');
  const available = allCars.filter((car) => !cars.some((item) => item.id === car.id));
  const brands = [...new Set(available.map((car) => car.brand))].sort((a, b) => a.localeCompare(b, 'sv-SE'));
  const modelName = (car) => vehicleIdentity(car).model;
  const models = [...new Set(available.filter((car) => car.brand === brand).map(modelName))].sort((a, b) => a.localeCompare(b, 'sv-SE'));
  const versions = available.filter((car) => (!brand || car.brand === brand) && (!model || modelName(car) === model));
  const groups = groupCatalogVariants(versions);
  const chooseBrand = (value) => {
    setBrand(value);
    const only = [...new Set(available.filter((car) => car.brand === value).map(modelName))];
    setModel(only.length === 1 ? only[0] : '');
  };
  const chooseVersion = (id) => {
    if (!id) return;
    onCompare(id);
    setBrand('');
    setModel('');
  };
  return <div className="comparisonAdd comparisonPicker"><Plus size={26} /><strong>{cars.length ? 'Lägg till ett alternativ' : 'Välj en bil att jämföra'}</strong>
    <label htmlFor="comparison-brand">Märke</label>
    <select id="comparison-brand" value={brand} onChange={(event) => chooseBrand(event.target.value)}><option value="">Välj märke</option>{brands.map((item) => <option key={item}>{item}</option>)}</select>
    <label htmlFor="comparison-model">Modell</label>
    <select id="comparison-model" value={model} disabled={!brand} onChange={(event) => setModel(event.target.value)}><option value="">{brand ? 'Välj modell' : 'Välj märke först'}</option>{models.map((item) => <option key={item}>{item}</option>)}</select>
    <label htmlFor="comparison-add-car">Version</label>
    <select id="comparison-add-car" value="" onChange={(event) => chooseVersion(event.target.value)}><option value="">{`Välj version (${versions.length})`}</option>{groups.map((group) => <optgroup key={group.key} label={`${group.variants[0].brand} ${modelName(group.variants[0])}`}>{group.variants.map((car) => <option key={car.id} value={car.id}>{vehicleIdentity(car).variant || car.model}{car.price && !expiredPrice(car) ? ` · ${vehicleMoney(car.price)}` : ''}</option>)}</optgroup>)}</select>
    <a className="homeTextLink" href={appPath('/bilar')} onClick={(event) => { if (!event.ctrlKey && !event.metaKey) { event.preventDefault(); navigate('/bilar'); } }}>Utforska alla elbilar <ArrowRight size={16} /></a></div>;
}
