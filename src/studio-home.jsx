// Studio is the default presentation. Every number,
// car, answer and article comes from the same validated catalog, advisor
// transport and public news snapshot as the current home page.
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { groupCatalogVariants, vehiclePriceLabel } from './vehicle-catalog.js';
import { priceOfferEnd } from './price-evidence.js';
import { vehicleIdentity, VehicleLink } from './vehicle-ui.jsx';
import { NewsCard } from './news.jsx';
import { publicArticles } from './news-presentation.js';
import { assetPath, sitePath } from './preview-paths.js';
import generatedImages from './generated-car-images.json';
import './studio.css';

export const STUDIO_DESIGN = import.meta.env.VITE_DESIGN === 'studio';

const imageKey = (brand, model) => [brand, model].map(value => String(value ?? '').normalize('NFC').trim().toLowerCase()).join('|');
// Studio only: the owner's AI illustration for an exact catalog model, or null.
export function generatedImageFor(brand, model) {
  return STUDIO_DESIGN ? generatedImages.images[imageKey(brand, model)] || null : null;
}

const number = new Intl.NumberFormat('sv-SE');
const n = value => number.format(Math.round(value));
const usablePrice = (car, today) => {
  if (car.price == null) return false;
  const end = priceOfferEnd(car.priceType, car.priceValidUntil);
  return !end || end >= today;
};
const maxOf = values => { const list = values.filter(Number.isFinite); return list.length ? Math.max(...list) : null; };

function Link({ path, navigate, className, children, ...rest }) {
  return <a {...rest} className={className} href={sitePath(path)} onClick={event => {
    if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    if (path.includes('#') && path.split('#')[0] === '/' && window.location.pathname === sitePath('/')) {
      event.preventDefault();
      const target = document.getElementById(path.split('#')[1]);
      if (target?.matches('input, textarea')) target.focus({ preventScroll: true });
      target?.scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
      return;
    }
    event.preventDefault();
    navigate(path);
  }}>{children}</a>;
}

// All visible facts, links and comparisons refer to the same eligible version.
function version(car, today) {
  return {
    entry: car,
    name: `${car.brand} ${vehicleIdentity(car).model}`,
    price: usablePrice(car, today) ? car.price : null,
    priceLabel: vehiclePriceLabel(car, today),
    range: car.rangeIsTarget ? null : car.rangeVerified,
    cargo: car.cargoVerified,
    tow: car.towingVerified,
  };
}

export function studioModels(cars, today) {
  return groupCatalogVariants(cars).map(({ key, variants }) => {
    const versions = variants.map(car => version(car, today))
      .sort((a, b) => (a.price ?? Infinity) - (b.price ?? Infinity));
    return { key, versions, rangeMax: maxOf(versions.map(v => v.range)), ...versions[0] };
  });
}

/* ---------- Header ---------- */

function StudioWordmark() {
  return <><b>Elb<span>i</span>ls</b>agenten</>;
}

export function StudioHeader({ route, navigate, compareCount, advisorPath }) {
  const overHero = route.type === 'home';
  const [solid, setSolid] = useState(!overHero);
  useEffect(() => {
    if (!overHero) { setSolid(true); return undefined; }
    const sync = () => setSolid(window.scrollY > 32);
    sync();
    window.addEventListener('scroll', sync, { passive: true });
    window.addEventListener('resize', sync);
    return () => { window.removeEventListener('scroll', sync); window.removeEventListener('resize', sync); };
  }, [overHero]);
  const current = route.type === 'car' || route.type === 'segment' ? 'cars' : route.type === 'newsArticle' ? 'news' : route.type;
  const items = [['/bilar', 'Bilar', 'cars'], ['/jamfor', 'Jämför', 'compare'], ['/#sa-funkar-det', 'Så funkar det', 'how'], ['/nyheter', 'Nyheter', 'news']];
  return <header className={'stHeader' + (solid ? ' stHeader--solid' : '')}>
    <div className="stHeaderInner">
      <Link path="/" navigate={navigate} className="stWordmark brandButton" aria-label="Elbilsagenten, startsidan"><StudioWordmark /></Link>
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

export function StudioHero({ cars, models, advisor, setAdvisor, onSubmit, status, dataStatus, suggestedQuestion }) {
  const heroImage = generatedImages.hero;
  const inputRef = useRef(null);
  const loading = status.state === 'loading';
  const longest = useMemo(() => models.filter(m => m.rangeMax != null).sort((a, b) => b.rangeMax - a.rangeMax)[0], [models]);
  const cheapest = useMemo(() => models.filter(m => m.price != null).sort((a, b) => a.price - b.price)[0], [models]);
  const submit = event => {
    event.preventDefault();
    if (!advisor.prompt?.trim() || loading) return;
    onSubmit(false, { prompt: advisor.prompt.trim(), fresh: true });
  };
  return <section className="stHero" aria-labelledby="home-heading">
    <div className="stHeroMedia">
      <img src={assetPath(heroImage.url)} srcSet={heroImage.variants.map(v => `${assetPath(v.url)} ${v.width}w`).join(', ')}
        sizes="(min-width: 1440px) 965px, (min-width: 1200px) 67vw, (min-width: 900px) 64vw, 100vw" width={heroImage.width} height={heroImage.height} alt="" fetchPriority="high" decoding="async" />
      <p className="stCredit">{heroImage.subject} · {heroImage.label}</p>
    </div>
    <div className="stContainer stHeroInner">
      <p className="stEyebrow stEyebrow--light"><span className="stDot" aria-hidden="true">●</span> Elbilsagenten Sverige</p>
      <h1 id="home-heading">Vilken elbil <br />passar dig?</h1>
      <p className="stLead">Berätta hur du kör, vad du behöver och vad bilen får kosta. Jag hjälper dig hitta rätt elbil.</p>
      <form className="stAsk" onSubmit={submit} id="hitta-elbil">
        <label className="srOnly" htmlFor="home-advisor-query">Beskriv din vardag</label>
        <textarea id="home-advisor-query" ref={inputRef} rows={2} onKeyDown={event => {
          if (event.key === 'Enter' && !event.shiftKey && !event.nativeEvent.isComposing) { event.preventDefault(); event.currentTarget.form.requestSubmit(); }
        }} required maxLength={2000} autoComplete="off"
          value={advisor.prompt} onChange={event => setAdvisor(previous => ({ ...previous, prompt: event.target.value }))}
          placeholder="Två barn, 6 mil om dagen, max 450 000 kr…" />
        <button type="submit" disabled={!cars.length || loading || !advisor.prompt?.trim()}>{loading ? 'Räknar…' : <>Hitta min elbil <span aria-hidden="true">→</span></>}</button>
      </form>
      <div className="stChips" role="group" aria-label="Exempel att utgå från">
        {suggestedQuestion && <button type="button" onClick={() => { setAdvisor(previous => ({ ...previous, prompt: suggestedQuestion })); inputRef.current?.focus(); }}>{suggestedQuestion}</button>}
        {CHIPS.map(([label, prompt]) => <button key={label} type="button" onClick={() => { setAdvisor(previous => ({ ...previous, prompt })); inputRef.current?.focus(); }}>{label}</button>)}
      </div>

      <dl className="stKeyline">
        <div><dt>Max WLTP</dt><dd>{longest ? <>{n(longest.rangeMax)}<small> km</small></> : '—'}</dd><dd>{longest?.name}</dd></div>
        <div><dt>Lägsta pris</dt><dd>{cheapest ? <>{n(cheapest.price)}<small> kr</small></> : '—'}</dd><dd>{cheapest ? `${cheapest.name} · ${cheapest.priceLabel}` : ''}</dd></div>
        <div><dt>Modeller</dt><dd>{models.length || '—'}</dd><dd>{cars.length} versioner</dd></div>
      </dl>
      {dataStatus === 'error' && <p className="stError" role="status">Biluppgifterna kunde inte hämtas just nu. <button type="button" onClick={() => window.location.reload()}>Försök igen</button></p>}
    </div>

  </section>;
}

/* ---------- Sections .01–.04 ---------- */

const FILTERS = [
  ['alla', 'Alla', () => true],
  ['budget', 'Under 450 000 kr', v => v.price != null && v.price < 450000],
  ['rackvidd', 'Minst 430 km', v => v.range != null && (v.entry.rangeMinimum ?? v.range) >= 430],
  ['familj', 'Familj', v => v.cargo >= 450 || v.entry.seatsVerified >= 7],
];

function ModelCard({ model, selected, compareLimitReached, onCompare, renderImage, navigate, appPath }) {
  const id = 'st-' + model.entry.id;
  const { entry } = model;
  return <article className="stCard" aria-labelledby={id}>
    <div className="stCardImage">{renderImage(entry)}</div>
    <div className="stCardBody">
      <h3 id={id}><VehicleLink car={model.entry} appPath={appPath} navigate={navigate}>{model.name}</VehicleLink></h3>
      <p className="stTagline">{vehicleIdentity(entry).variant || entry.body}</p>
      <dl className="stSpecs">
        <div><dt>Räckvidd WLTP</dt><dd>{model.range != null ? (entry.rangeInterval || n(model.range) + ' km') : '—'}</dd></div>
        <div><dt>Bagage</dt><dd>{model.cargo != null ? n(model.cargo) + ' l' : '—'}</dd></div>
        {model.tow == null && entry.dcVerified != null
          ? <div><dt>DC-laddning</dt><dd>{n(entry.dcVerified)} kW</dd></div>
          : <div><dt>Dragvikt</dt><dd>{model.tow === 0 ? 'Ej släp' : model.tow != null ? n(model.tow) + ' kg' : '—'}</dd></div>}
      </dl>
      <div className="stCardFoot">
        <p className="stPrice">{model.price != null ? <>{n(model.price)} kr<span>{model.priceLabel}</span></> : <><small>Pris</small> Ej verifierat</>}</p>
        <button type="button" className="stCompare" aria-describedby={id} aria-pressed={selected} onClick={() => onCompare(model.entry.id)}>
          {selected ? <>I jämförelsen <span className="stGold" aria-hidden="true">✓</span></> : compareLimitReached ? 'Ersätt första valet' : 'Jämför'}</button>
      </div>
    </div>
  </article>;
}

const ROWS = [
  ['Pris', m => m.price, 'kr', 'min'],
  ['Räckvidd WLTP', m => m.range, 'km', 'max'],
  ['DC-laddning', m => m.entry.dcVerified, 'kW', 'max'],
  ['Bagage', m => m.cargo, 'l', 'max'],
  ['Dragvikt', m => m.tow, 'kg', 'max'],
  ['Kronor per km räckvidd', m => m.price != null && m.range ? m.price / m.range : null, 'kr/km', 'min'],
];

export function StudioSections({ cars, models, compare, compareLimitReached, onCompare, onOpenCompare, renderImage, navigate, appPath, news, today }) {
  const [filter, setFilter] = useState('alla');
  const groups = useMemo(() => FILTERS.map(([key, label, test]) => ({
    key, label,
    matches: models.map(model => model.versions.find(test)).filter(Boolean)
      .sort((a, b) => (a.price ?? Infinity) - (b.price ?? Infinity)),
  })), [models]);
  const shown = groups.find(group => group.key === filter).matches.slice(0, 6);
  const preset = compare.length === 0;
  const columns = preset ? groups[0].matches.filter(m => m.price != null).slice(0, 2)
    : compare.map(id => cars.find(car => car.id === id)).filter(Boolean).map(car => version(car, today));
  const articles = publicArticles(news.articles).slice(0, 3);
  return <>
    <section className="stSection" id="katalogen" aria-labelledby="st-katalog">
      <div className="stContainer">
        <p className="stEyebrow"><span className="stNum">.01</span> Katalogen</p>
        <div className="stCatalogHead">
          <h2 id="st-katalog">Utforska Sveriges elbilar</h2>
          <div className="stFilters" role="group" aria-label="Filtrera katalogen">
            {groups.map(({key, label, matches}) => <button key={key} type="button" aria-pressed={filter === key} onClick={() => setFilter(key)}>
              {label} <span className="stFilterCount">{matches.length}</span></button>)}
          </div>
        </div>
        {shown.length ? <div className="stGrid">{shown.map(model => <ModelCard key={model.entry.id} model={model}
          selected={compare.includes(model.entry.id)} {...{ compareLimitReached, onCompare, renderImage, navigate, appPath }} />)}</div>
          : <p className="stEmpty">Inga modeller i katalogen matchar filtret just nu.</p>}
        <div className="stMore">
          <Link path="/bilar" navigate={navigate} className="stShowAll">Visa alla {models.length} modeller <span aria-hidden="true">→</span></Link>
          <p>Jämför pris, räckvidd och utrymme för {models.length} modeller och {cars.length} versioner. Här visas den billigaste versionen per modell som matchar ditt val.</p>
        </div>
      </div>
    </section>

    <section className="stSection stSection--dark" id="jamfor-kort" aria-labelledby="st-jamfor">
      <div className="stContainer">
        <p className="stEyebrow stEyebrow--light"><span className="stNum">.02</span> Jämför</p>
        <h2 id="st-jamfor">Jämför elbilar sida vid sida</h2>
        {columns.length < 2 ? <div className="stCompareEmpty"><p>Välj minst två bilar i katalogen ovan med <b>Jämför</b>. {columns.length === 1 && <>Du har valt {columns[0].name}.</>}</p></div> : <>
          <p className="stCompareNote">{preset ? 'Exempel: två modeller med lägst pris. Välj egna bilar i katalogen.' : 'Dina valda versioner.'} Bästa värde per rad i guld.</p>
          <div className="stTableWrap" role="region" aria-labelledby="st-jamfor" tabIndex={columns.length > 2 ? 0 : undefined}><table className="stTable">
            <thead><tr><th scope="col"><span className="srOnly">Uppgift</span></th>{columns.map(m => <th scope="col" key={m.entry.id}>{m.name}<small>{vehicleIdentity(m.entry).variant}</small>{m.price != null && <small>{m.priceLabel}</small>}</th>)}</tr></thead>
            <tbody>{ROWS.map(([label, get, unit, best]) => {
              const values = columns.map(get);
              const known = values.filter(Number.isFinite);
              const top = known.length === values.length && new Set(known).size > 1 ? (best === 'min' ? Math.min(...known) : Math.max(...known)) : null;
              return <tr key={label}><th scope="row">{label}</th>{values.map((value, i) => <td key={columns[i].entry.id} className={top != null && value === top ? 'stBest' : undefined}>
                {Number.isFinite(value) ? <>{unit === 'kr/km' ? number.format(Math.round(value)) : n(value)}<small> {unit}</small>{value === top && <span className="srOnly"> (bäst)</span>}</> : <span className="stNa">—</span>}</td>)}</tr>;
            })}</tbody>
          </table></div>
          <p className="stTableFoot">Kronor per km är priset för den visade versionen delat med dess WLTP-räckvidd, inte körkostnad. <button type="button" onClick={() => onOpenCompare(columns.map(m => m.entry.id))}>Öppna full jämförelse med ägandekostnad <span aria-hidden="true">→</span></button></p>
        </>}
      </div>
    </section>

    <section className="stSection" id="sa-funkar-det" aria-labelledby="st-hur">
      <div className="stContainer">
        <p className="stEyebrow"><span className="stNum">.03</span> Så funkar det</p>
        <h2 id="st-hur">Från vardag till beslut.</h2>
        <ol className="stSteps">
          <li><span className="stNum">.01</span><h3>Beskriv vardagen</h3><p>Pendling, familj, släp, budget och laddning hemma — med egna ord. Du kan ändra kraven efteråt.</p></li>
          <li><span className="stNum">.02</span><h3>Agenten räknar</h3><p>Kraven ställs mot {cars.length} versioner med uppgifter från svenska tillverkar- och importörssidor. Osäkra uppgifter visas inte som fakta.</p></li>
          <li><span className="stNum">.03</span><h3>Du får ett förslag</h3><p>En bil med redovisade skäl, vad du ger upp och källa för varje siffra — plus de närmaste alternativen.</p></li>
        </ol>
      </div>
    </section>

    <section className="stSection stSection--paper" id="nyheter-kort" aria-labelledby="st-nyheter">
      <div className="stContainer">
        <p className="stEyebrow"><span className="stNum">.04</span> Nyheter</p>
        <div className="stSectionHead stSectionHead--row"><h2 id="st-nyheter">Senaste elbilsnyheterna</h2><Link path="/nyheter" navigate={navigate} className="stArrowLink">Alla nyheter <span aria-hidden="true">→</span></Link></div>
        {articles.length ? <div className="stJournal">{articles.map(article =>
          <NewsCard key={article.slug} article={article} navigate={navigate} />
        )}</div>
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
        <div><p className="stWordmark"><StudioWordmark /></p><p>Oberoende jämförelse av elbilar på den svenska marknaden.</p></div>
        <nav aria-label="Sidfot"><p className="stEyebrow stEyebrow--light">Sajten</p>
          {[['/bilar', 'Alla elbilar'], ['/jamfor', 'Jämför'], ['/nyheter', 'Nyheter'], ['/kontakt', 'Kontakt'], ['/integritet', 'Dina uppgifter']].map(([path, label]) => <Link key={path} path={path} navigate={navigate}>{label}</Link>)}</nav>
        <div><p className="stEyebrow stEyebrow--light">Datakällor</p>
          <p>Pris och teknisk data från tillverkarnas och importörernas svenska sidor. Mobility Sweden visar vilka modeller som registrerats i Sverige.</p>
          <p><Link path="/verifiering" navigate={navigate}>Om våra uppgifter</Link> · <Link path="/kallor" navigate={navigate}>Källor och bilder</Link></p></div>
      </div>
    </div>
  </footer>;
}
