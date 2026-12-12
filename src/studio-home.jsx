// Studio design test (VITE_DESIGN=studio). Presentation only: every number,
// car, answer and article comes from the same validated catalog, advisor
// transport and public news snapshot as the current home page.
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { groupCatalogVariants, vehiclePriceLabel } from './vehicle-catalog.js';
import { priceOfferEnd } from './price-evidence.js';
import { metricText } from './advisor-presentation.js';
import { vehicleIdentity, VehicleLink } from './vehicle-ui.jsx';
import { publicArticles, newsDate, NEWS_CATEGORIES } from './news-presentation.js';
import { coverPhoto, photoCredit } from './biljournal-images.js';
import { assetPath, sitePath } from './preview-paths.js';
import imageVariants from './image-variants.json';
import generatedImages from './generated-car-images.json';
import './studio.css';

export const STUDIO_DESIGN = import.meta.env.VITE_DESIGN === 'studio';

const imageKey = (brand, model) => [brand, model].map(value => String(value ?? '').normalize('NFC').trim().toLowerCase()).join('|');
// Studio only: the owner's AI illustration for an exact catalog model, or null.
export function generatedImageFor(brand, model) {
  return STUDIO_DESIGN ? generatedImages.images[imageKey(brand, model)] || null : null;
}
const heroImage = generatedImages.hero;

const number = new Intl.NumberFormat('sv-SE');
const n = value => number.format(Math.round(value));
const usablePrice = (car, today) => {
  if (car.price == null) return false;
  const end = priceOfferEnd(car.priceType, car.priceValidUntil);
  return !end || end >= today;
};
const maxOf = values => { const list = values.filter(Number.isFinite); return list.length ? Math.max(...list) : null; };
const minOf = values => { const list = values.filter(Number.isFinite); return list.length ? Math.min(...list) : null; };

function Link({ path, navigate, className, children, ...rest }) {
  return <a {...rest} className={className} href={sitePath(path)} onClick={event => {
    if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    if (path.includes('#') && path.split('#')[0] === '/' && window.location.pathname === sitePath('/')) {
      event.preventDefault();
      document.getElementById(path.split('#')[1])?.scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
      return;
    }
    event.preventDefault();
    navigate(path);
  }}>{children}</a>;
}

// One row per model: entry version (cheapest current price), range span over versions.
export function studioModels(cars, today) {
  return groupCatalogVariants(cars).map(({ key, variants }) => {
    const priced = variants.filter(car => usablePrice(car, today)).sort((a, b) => a.price - b.price);
    const entry = priced[0] || variants[0];
    const ranges = variants.map(car => car.rangeIsTarget ? null : car.rangeVerified);
    return {
      key, variants, entry,
      name: `${entry.brand} ${vehicleIdentity(entry).model}`,
      body: entry.body !== 'Elbil' ? entry.body : null,
      image: variants.find(car => car.image) || null,
      generated: generatedImages.images[key] || null,
      price: priced[0]?.price ?? null,
      priceLabel: priced[0] ? vehiclePriceLabel(priced[0], today) : null,
      entryRange: entry.rangeIsTarget ? null : entry.rangeVerified ?? null,
      rangeMin: minOf(ranges), rangeMax: maxOf(ranges),
      cargo: maxOf(variants.map(car => car.cargoVerified)),
      tow: maxOf(variants.map(car => car.towingVerified)),
      seats: maxOf(variants.map(car => car.seatsVerified)),
    };
  });
}

/* ---------- Header ---------- */

export function StudioHeader({ route, navigate, compareCount, advisorPath }) {
  const overHero = route.type === 'home';
  const [solid, setSolid] = useState(!overHero);
  useEffect(() => {
    if (!overHero) { setSolid(true); return undefined; }
    const sync = () => setSolid(window.scrollY > window.innerHeight * 0.72);
    sync();
    window.addEventListener('scroll', sync, { passive: true });
    window.addEventListener('resize', sync);
    return () => { window.removeEventListener('scroll', sync); window.removeEventListener('resize', sync); };
  }, [overHero]);
  const current = route.type === 'car' || route.type === 'segment' ? 'cars' : route.type === 'newsArticle' ? 'news' : route.type;
  const items = [['/bilar', 'Bilar', 'cars'], ['/jamfor', 'Jämför', 'compare'], ['/#sa-funkar-det', 'Så funkar det', 'how'], ['/nyheter', 'Nyheter', 'news']];
  return <header className={'stHeader' + (solid ? ' stHeader--solid' : '')}>
    <div className="stHeaderInner">
      <Link path="/" navigate={navigate} className="stWordmark brandButton" aria-label="Elbilsagenten, startsidan">ELBILS<span aria-hidden="true">—</span>AGENTEN</Link>
      <nav aria-label="Huvudnavigation" className="stNav">
        {items.map(([path, label, type]) => <Link key={path} path={path} navigate={navigate} aria-current={current === type ? 'page' : undefined}>
          {label}{type === 'compare' && compareCount > 0 && <span className="stCount"> ({compareCount})</span>}</Link>)}
      </nav>
      <Link path={advisorPath} navigate={navigate} className="stCta">Fråga agenten</Link>
    </div>
  </header>;
}

/* ---------- Hero + answer ---------- */

const CHIPS = [
  ['Familj, två barn', 'Vi är en familj med två barn och behöver plats för barnvagn och packning.'],
  ['Lång pendling', 'Jag pendlar 8 mil om dagen, året runt.'],
  ['Stadsbil, låg budget', 'Jag söker en liten stadsbil, så billig som möjligt.'],
  ['Släp & premium', 'Jag vill ha en premiumbil som kan dra släp.'],
];

export function StudioHero({ cars, models, advisor, setAdvisor, onSubmit, status, result, dataStatus, today, navigate, appPath }) {
  const inputRef = useRef(null);
  const credit = photoCredit(coverPhoto);
  const hero = imageVariants[coverPhoto];
  const loading = status.state === 'loading';
  const longest = useMemo(() => models.filter(m => m.rangeMax != null).sort((a, b) => b.rangeMax - a.rangeMax)[0], [models]);
  const cheapest = useMemo(() => models.filter(m => m.price != null).sort((a, b) => a.price - b.price)[0], [models]);
  const submit = event => {
    event.preventDefault();
    if (!advisor.prompt?.trim() || loading) return;
    onSubmit(false, { prompt: advisor.prompt.trim(), fresh: true });
  };
  const lead = (result?.shortlist || []).map(item => {
    const key = item.canonicalKey || [item.brand, item.model, item.variant_name].join('|');
    return { car: cars.find(car => car.canonicalKey === key || car.id === item.id), item };
  }).find(entry => entry.car);
  const others = (result?.shortlist || []).slice(1, 3).map(item => [item.brand, item.model].filter(Boolean).join(' ')).filter(Boolean);
  const fact = ['catalog_fact', 'catalog_unknown'].includes(result?.mode);
  return <section className="stHero" aria-labelledby="home-heading">
    <div className="stHeroMedia" aria-hidden="true">
      {heroImage ? <img src={assetPath(heroImage.url)} srcSet={heroImage.variants.map(v => `${assetPath(v.url)} ${v.width}w`).join(', ')}
        sizes="100vw" width={heroImage.width} height={heroImage.height} alt="" fetchPriority="high" decoding="async" />
        : hero && <img src={assetPath(hero.variants.at(-1).url)} srcSet={hero.variants.map(v => `${assetPath(v.url)} ${v.width}w`).join(', ')}
        sizes="100vw" alt="" fetchPriority="high" decoding="async" />}
    </div>
    <div className="stContainer stHeroInner">
      <p className="stEyebrow stEyebrow--light"><span className="stDot" aria-hidden="true">●</span> Elbilsagenten Sverige</p>
      <h1 id="home-heading">Vilken elbil passar&nbsp;er?</h1>
      <p className="stLead">Beskriv vardagen — pendling, barn, budget, laddning. Agenten går igenom katalogens verifierade svenska uppgifter och svarar med en bil, inte en lista.</p>
      <form className="stAsk" onSubmit={submit} id="fraga">
        <label className="srOnly" htmlFor="home-advisor-query">Beskriv er vardag</label>
        <input id="home-advisor-query" ref={inputRef} type="text" maxLength={2000} autoComplete="off"
          value={advisor.prompt} onChange={event => setAdvisor(previous => ({ ...previous, prompt: event.target.value }))}
          placeholder="T.ex. Två barn, 6 mil pendling, max 450 000 kr…" />
        <button type="submit" disabled={!cars.length || loading}>{loading ? 'Räknar…' : <>Fråga <span aria-hidden="true">→</span></>}</button>
      </form>
      <div className="stChips" role="group" aria-label="Exempel att utgå från">
        {CHIPS.map(([label, prompt]) => <button key={label} type="button" onClick={() => { setAdvisor(previous => ({ ...previous, prompt })); inputRef.current?.focus(); }}>{label}</button>)}
      </div>

      <div className="stAnswerSlot" aria-live="polite" aria-busy={loading}>
        {loading && <div className="stAnswer stAnswer--loading"><p className="stEyebrow"><span className="stDot">●</span> Agenten räknar</p><div className="stSkeleton"><span /><span /><span /></div></div>}
        {!loading && status.state === 'error' && <div className="stAnswer"><p className="stEyebrow">Något gick fel</p><p>{status.message}</p></div>}
        {!loading && result && !fact && lead && <article className="stAnswer">
          <p className="stEyebrow"><span className="stDot" aria-hidden="true">●</span> Agentens svar</p>
          <h2>{lead.car.brand} {vehicleIdentity(lead.car).model}</h2>
          {vehicleIdentity(lead.car).variant && <p className="stAnswerVariant">{vehicleIdentity(lead.car).variant}</p>}
          {lead.item.reasons?.[0] && <p className="stAnswerWhy">{lead.item.reasons[0]}</p>}
          {!!others.length && <p className="stAlso">Också nära: {others.join(', ')}.</p>}
          <p className="stAnswerLinks"><a href="#dina-forslag">Skäl, kompromisser och källor <span aria-hidden="true">↓</span></a><VehicleLink car={lead.car} appPath={appPath} navigate={navigate}>Läs om bilen</VehicleLink></p>
        </article>}
        {!loading && result && !fact && !lead && <div className="stAnswer"><p className="stEyebrow">Agentens svar</p><p>Ingen version i katalogen klarar alla krav. Se förslagen nedan för vad som begränsar mest.</p></div>}
      </div>

      <dl className="stKeyline">
        <div><dt>Längsta räckvidd WLTP</dt><dd>{longest ? <>{n(longest.rangeMax)}<small> km</small></> : '—'}</dd><p>{longest?.name}</p></div>
        <div><dt>Lägsta pris i katalogen</dt><dd>{cheapest ? <>{n(cheapest.price)}<small> kr</small></> : '—'}</dd><p>{cheapest ? `${cheapest.name} · ${cheapest.priceLabel}` : ''}</p></div>
        <div><dt>Modeller med svenska källor</dt><dd>{models.length || '—'}</dd><p>{cars.length} versioner · ett svar</p></div>
      </dl>
      {dataStatus === 'error' && <p className="stError" role="status">Biluppgifterna kunde inte hämtas just nu. <button type="button" onClick={() => window.location.reload()}>Försök igen</button></p>}
    </div>
    {heroImage ? <p className="stCredit stCredit--ai">{heroImage.label} av {heroImage.subject}. Färg och utrustning kan skilja sig från verkliga versioner.</p>
      : credit && <p className="stCredit">Foto: Hyundai Inster, {credit.credit}, <a href={credit.license_url} rel="license noreferrer" target="_blank">{credit.license_id}</a></p>}
  </section>;
}

/* ---------- Sections .01–.04 ---------- */

const FILTERS = [
  ['alla', 'Alla', () => true],
  ['budget', 'Under 450 000 kr', m => m.price != null && m.price < 450000],
  ['rackvidd', 'Räckvidd 430 km +', m => m.rangeMax != null && m.rangeMax >= 430],
  ['familj', 'Familj', m => (m.cargo ?? 0) >= 450 || (m.seats ?? 0) >= 7],
];
const SHOWN = 12;

function ModelCard({ model, selected, onCompare, renderImage, navigate, appPath }) {
  const id = 'st-' + model.entry.id;
  return <article className="stCard" aria-labelledby={id}>
    <div className={'stCardImage' + (model.generated ? ' stCardImage--generated' : '')}>
      {model.generated ? <><img src={assetPath(model.generated.url)} width={model.generated.width} height={model.generated.height} loading="lazy" decoding="async"
        alt={`${model.generated.label} av ${model.name}`} /><span className="stAiLabel">{model.generated.label}</span></>
        : model.image ? renderImage(model.image) : <span>Ingen godkänd bild av modellen</span>}
    </div>
    <div className="stCardBody">
      <h3 id={id}><VehicleLink car={model.entry} appPath={appPath} navigate={navigate}>{model.name}</VehicleLink></h3>
      <p className="stTagline">{[model.body, model.variants.length === 1 ? '1 version' : `${model.variants.length} versioner`].filter(Boolean).join(' · ')}</p>
      <dl className="stSpecs">
        <div><dt>Räckvidd WLTP</dt><dd>{model.rangeMax != null ? (model.rangeMin !== model.rangeMax ? `${n(model.rangeMin)}–${n(model.rangeMax)}` : n(model.rangeMax)) + ' km' : '—'}</dd></div>
        <div><dt>Bagage</dt><dd>{model.cargo != null ? n(model.cargo) + ' l' : '—'}</dd></div>
        <div><dt>Dragvikt</dt><dd>{model.tow === 0 ? 'Ej släp' : model.tow != null ? n(model.tow) + ' kg' : '—'}</dd></div>
      </dl>
      <div className="stCardFoot">
        <p className="stPrice">{model.price != null ? <><small>Från</small> {n(model.price)} kr<span>{model.priceLabel}</span></> : <><small>Pris</small> Ej verifierat</>}</p>
        <button type="button" className="stCompare" aria-pressed={selected} onClick={() => onCompare(model.entry.id)}>
          {selected ? <>I jämförelsen <span className="stGold" aria-hidden="true">✓</span></> : 'Jämför'}</button>
      </div>
    </div>
  </article>;
}

const ROWS = [
  ['Pris från', m => m.price, 'kr', 'min'],
  ['Räckvidd insteg', m => m.entryRange, 'km', 'max'],
  ['Räckvidd max', m => m.rangeMax, 'km', 'max'],
  ['Bagage', m => m.cargo, 'l', 'max'],
  ['Dragvikt', m => m.tow, 'kg', 'max'],
  ['Kronor per km räckvidd', m => m.price != null && m.entryRange ? m.price / m.entryRange : null, 'kr/km', 'min'],
];

export function StudioSections({ cars, models, compare, onCompare, onOpenCompare, renderImage, navigate, appPath, news }) {
  const [filter, setFilter] = useState('alla');
  const [expanded, setExpanded] = useState(false);
  const test = FILTERS.find(item => item[0] === filter)[2];
  // Models with an approved photo, price and range first; within that, lowest price first.
  const complete = m => (m.price != null) + (m.rangeMax != null) + (m.cargo != null);
  const ordered = useMemo(() => [...models].filter(m => m.image || m.generated)
    .sort((a, b) => !!b.generated - !!a.generated || complete(b) - complete(a) || (a.price ?? Infinity) - (b.price ?? Infinity)), [models]);
  const matching = ordered.filter(test);
  const shown = expanded ? matching : matching.slice(0, SHOWN);
  const selectedKeys = new Set(compare.map(id => models.find(m => m.variants.some(car => car.id === id))?.key).filter(Boolean));
  const chosen = models.filter(m => selectedKeys.has(m.key));
  const preset = compare.length === 0;
  const columns = preset ? ordered.filter(m => m.price != null).slice(0, 2) : chosen.slice(0, 3);
  const articles = publicArticles(news.articles).slice(0, 4);
  return <>
    <section className="stSection" id="katalogen" aria-labelledby="st-katalog">
      <div className="stContainer">
        <p className="stEyebrow"><span className="stNum">.01</span> Katalogen</p>
        <div className="stSectionHead">
          <h2 id="st-katalog">Studiogrått. Svartvitt. Ärlig jämförelse.</h2>
          <p>Bilarna visas utan färg tills du pekar på dem, så att det är siffrorna som skiljer dem åt. Pris och fakta kommer från tillverkarnas och importörernas svenska sidor.</p>
        </div>
        <div className="stFilters" role="group" aria-label="Filtrera katalogen">
          {FILTERS.map(([key, label, fn]) => <button key={key} type="button" aria-pressed={filter === key} onClick={() => { setFilter(key); setExpanded(false); }}>
            {label} <span className="stFilterCount">{ordered.filter(fn).length}</span></button>)}
        </div>
        {shown.length ? <div className="stGrid">{shown.map(model => <ModelCard key={model.key} model={model}
          selected={model.variants.some(car => compare.includes(car.id))} {...{ onCompare, renderImage, navigate, appPath }} />)}</div>
          : <p className="stEmpty">Inga modeller i katalogen matchar filtret just nu.</p>}
        <p className="stMore">
          {matching.length > SHOWN && <button type="button" className="stShowAll" aria-expanded={expanded} onClick={() => setExpanded(value => !value)}>
            {expanded ? 'Visa färre' : `Visa alla ${matching.length} modeller`} <span aria-hidden="true">{expanded ? '↑' : '↓'}</span></button>}
          <Link path="/bilar" navigate={navigate}>Filtrera versioner i katalogen <span aria-hidden="true">→</span></Link>
        </p>
      </div>
    </section>

    <section className="stSection stSection--dark" id="jamfor-kort" aria-labelledby="st-jamfor">
      <div className="stContainer">
        <p className="stEyebrow stEyebrow--light"><span className="stNum">.02</span> Jämför</p>
        <h2 id="st-jamfor">Siffrorna, utan dekoration.</h2>
        {columns.length < 2 ? <div className="stCompareEmpty"><p>Välj minst två bilar i katalogen ovan med <b>Jämför</b>. {chosen.length === 1 && <>Ni har valt {chosen[0].name}.</>}</p></div> : <>
          <p className="stCompareNote">{preset ? 'Förval: katalogens två lägsta frånpriser. Välj egna bilar med Jämför ovan.' : 'Era valda bilar.'} Bästa värde per rad i guld.</p>
          <div className="stTableWrap"><table className="stTable">
            <thead><tr><th scope="col"><span className="srOnly">Uppgift</span></th>{columns.map(m => <th scope="col" key={m.key}>{m.name}</th>)}</tr></thead>
            <tbody>{ROWS.map(([label, get, unit, best]) => {
              const values = columns.map(get);
              const known = values.filter(Number.isFinite);
              const top = known.length > 1 ? (best === 'min' ? Math.min(...known) : Math.max(...known)) : null;
              return <tr key={label}><th scope="row">{label}</th>{values.map((value, i) => <td key={columns[i].key} className={value === top ? 'stBest' : undefined}>
                {Number.isFinite(value) ? <>{unit === 'kr/km' ? number.format(Math.round(value)) : n(value)}<small> {unit}</small>{value === top && <span className="srOnly"> (bäst)</span>}</> : <span className="stNa">—</span>}</td>)}</tr>;
            })}</tbody>
          </table></div>
          <p className="stTableFoot">Räckvidd enligt WLTP. Frånpris är lägsta aktuella pris bland modellens versioner. Kronor per km = frånpris delat med instegsversionens räckvidd. <button type="button" onClick={() => onOpenCompare(columns.map(m => m.entry.id))}>Öppna full jämförelse med ägandekostnad <span aria-hidden="true">→</span></button></p>
        </>}
      </div>
    </section>

    <section className="stSection" id="sa-funkar-det" aria-labelledby="st-hur">
      <div className="stContainer">
        <p className="stEyebrow"><span className="stNum">.03</span> Så funkar det</p>
        <h2 id="st-hur">Från vardag till beslut.</h2>
        <ol className="stSteps">
          <li><span className="stNum">.01</span><h3>Beskriv vardagen</h3><p>Pendling, familj, släp, budget och laddning hemma — med egna ord. Ni kan lägga till eller ändra krav efteråt.</p></li>
          <li><span className="stNum">.02</span><h3>Agenten räknar</h3><p>Kraven ställs mot {cars.length} versioner med uppgifter från svenska tillverkar- och importörssidor. Osäkra uppgifter visas inte som fakta.</p></li>
          <li><span className="stNum">.03</span><h3>Ni får ett svar</h3><p>En bil med redovisade skäl, vad ni ger upp och källa för varje siffra — plus de närmaste alternativen.</p></li>
        </ol>
      </div>
    </section>

    <section className="stSection stSection--paper" id="nyheter-kort" aria-labelledby="st-nyheter">
      <div className="stContainer">
        <p className="stEyebrow"><span className="stNum">.04</span> Nyheter</p>
        <div className="stSectionHead stSectionHead--row"><h2 id="st-nyheter">Marknaden, kortfattat.</h2><Link path="/nyheter" navigate={navigate} className="stArrowLink">Alla nyheter <span aria-hidden="true">→</span></Link></div>
        {articles.length ? <ul className="stNews">{articles.map(article => <li key={article.id || article.slug}>
          <Link path={'/nyheter/' + article.slug} navigate={navigate}>
            <time dateTime={article.published_at}>{newsDate(article.published_at)}</time>
            <span className="stNewsTitle">{article.title}</span>
            <span className="stNewsCat">{NEWS_CATEGORIES[article.category] || 'Nyhet'}</span>
          </Link></li>)}</ul>
          : <p className="stEmpty" role="status">{news.loading ? 'Hämtar nyheter…' : news.error ? 'Nyheterna kunde inte hämtas just nu.' : 'Inga nyheter är publicerade ännu.'}</p>}
      </div>
    </section>
  </>;
}

export function StudioFooter({ navigate }) {
  return <footer className="stFooter">
    <div className="stContainer">
      <p className="stFooterLine">Rätt elbil är den som passar vardagen.</p>
      <div className="stFooterCols">
        <div><p className="stWordmark">ELBILS<span aria-hidden="true">—</span>AGENTEN</p><p>Oberoende jämförelse av elbilar på den svenska marknaden.</p></div>
        <nav aria-label="Sidfot"><p className="stEyebrow stEyebrow--light">Sajten</p>
          {[['/bilar', 'Alla elbilar'], ['/jamfor', 'Jämför'], ['/nyheter', 'Nyheter'], ['/kontakt', 'Kontakt'], ['/integritet', 'Dina uppgifter']].map(([path, label]) => <Link key={path} path={path} navigate={navigate}>{label}</Link>)}</nav>
        <div><p className="stEyebrow stEyebrow--light">Datakällor</p>
          <p>Pris och teknisk data från tillverkarnas och importörernas svenska sidor. Registreringsdata från Mobility Sweden används bara för att se vilka modeller som säljs här.</p>
          <p><Link path="/verifiering" navigate={navigate}>Om våra uppgifter</Link> · <Link path="/kallor" navigate={navigate}>Källor och bilder</Link></p></div>
      </div>
    </div>
  </footer>;
}
