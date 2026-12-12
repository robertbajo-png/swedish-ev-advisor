import React, { useEffect, useRef, useState } from 'react';
import { ArrowUpRight, Check, ChevronDown, Plus } from 'lucide-react';
import { BODY_TYPES, distinctAdvisorModels, ruleRequirements } from './advisor-matching.js';
import { advisorCatalogPath, advisorControls, advisorSharePath, collectAdvisorSources, namedModelExplanations, uncoveredNeeds, metricText, mostRestrictiveRequirement, requirementMeasurements, towText } from './advisor-presentation.js';
import { VehicleLink, vehicleIdentity, vehiclePriceLabel } from './vehicle-ui.jsx';
import { ASK_OPTIONS } from './advisor-ask.js';
import { priceCheckedMonth } from './price-evidence.js';
import { VehicleImageNotice } from './vehicle-image-notice.jsx';
import { preferredScrollBehavior } from './ui-navigation.js';

const studio = import.meta.env.VITE_DESIGN === 'studio';

const controls = [
  { key: 'budget', field: 'budget_sek', label: 'Budget', limit: 'högst', min: 100000, max: 3000000, step: 1000, unit: 'kr', initial: 620000 },
  { key: 'range', field: 'min_wltp_range_km', label: 'Räckvidd', limit: 'minst', min: 0, max: 1200, step: 1, unit: 'km', initial: 520 },
  { key: 'tow', field: 'min_tow_kg', label: 'Dragvikt', limit: 'minst', min: 0, max: 4000, step: 1, unit: 'kg', initial: 1500 },
  { key: 'seats', field: 'min_seats', label: 'Sittplatser', limit: 'minst', min: 1, max: 9, step: 1, unit: 'platser', initial: 5 },
  { key: 'boot', field: 'min_boot_liters', label: 'Bagage', limit: 'minst', min: 100, max: 1500, step: 10, unit: 'l', initial: 450 },
  { key: 'awd', field: 'awd_required', label: 'Fyrhjulsdrift', toggle: true, initial: true },
  { key: 'body', field: 'body_types', label: 'Kaross', multi: true, initial: ['SUV'] },
];
const controlValue = (control, value) => control.toggle ? (value === true ? true : null) : control.multi ? (Array.isArray(value) && value.length ? value : null) : value ?? null;
const chipValue = (control, value) => control.toggle ? 'krav' : control.key === 'tow' && value === 1 ? 'dragkrok' : control.multi ? value.join(', ') : control.key === 'seats' ? 'minst ' + value : metricText(value, control.unit);
const examples = [
  ['Pendlar 8 mil om dagen', 'Jag pendlar 8 mil om dagen. Vilken elbil passar mig?', 'pendling'],
  ['Fyrhjulsdrift i Jämtland', 'Jag behöver fyrhjulsdrift för vintern i Jämtland.', 'vinter'],
  ['Snabbast laddning för långresor', 'Jag söker snabb DC-laddning för långa resor.', 'langresa'],
  ['Sju platser', 'Jag behöver minst 7 sittplatser i en elbil.', 'familj'],
  ['Vilken drar tyngst släp?', 'Vilken drar tyngst släp?'],
  ['Vilken når längst?', 'Vilken når längst?'],
];
const displayDate = value => {
  const date = new Date(value + 'T12:00Z');
  return Number.isNaN(date.valueOf()) ? '' : new Intl.DateTimeFormat('sv-SE', {dateStyle:'medium',timeZone:'UTC'}).format(date);
};
const cardName = car => `${car.brand} ${vehicleIdentity(car).model}`;
const versionName = car => [cardName(car),vehicleIdentity(car).variant].filter(Boolean).join(' ');

function AdvisorQuestion({ advisor, setAdvisor, submittedAdvisor, interpreted, status, dataStatus, suggestedQuestion, onSubmit, disabled, open, setOpen }) {
  const promptRef = useRef(null);
  const editorRef = useRef(null);
  const addRef = useRef(null);
  const chipsRef = useRef(null);
  const sameQuestion = advisor.prompt === submittedAdvisor?.prompt;
  const explicit = advisorControls(advisor);
  let local = {};
  try { local = ruleRequirements({...advisor, explicit_controls: explicit}); } catch { /* The matcher reports unresolvable input on submission. */ }
  const values = Object.fromEntries(controls.map(control => {
    const value = explicit[control.key] ? advisor[control.key] : sameQuestion && Object.hasOwn(interpreted,control.field) ? interpreted[control.field] : local[control.field];
    return [control.key, controlValue(control, value)];
  }));
  const chosen = controls.find(field => field.key === open);
  const edit = (field, value) => setAdvisor(previous => ({...previous, [field.key]:value}));
  const closeEditor = () => {
    const button = chipsRef.current?.querySelector(`[data-d-control="${open}"]`) || addRef.current;
    setOpen(null);
    button?.focus();
  };
  useEffect(() => {
    const control = editorRef.current;
    if (!chosen || !control) return;
    control.focus({preventScroll:true});
    if (window.matchMedia('(max-width: 759px)').matches) {
      control.scrollIntoView({block:'center',behavior:'instant'});
    }
  }, [chosen]);
  function useExample(prompt, need) {
    setAdvisor(previous => ({...previous, prompt, need:need || 'allround'}));
    promptRef.current?.focus();
  }
  return <section className={studio ? "stEdit" : "dQuestion"} id={studio ? "st-edit" : "hitta-elbil"} aria-labelledby={studio ? "st-edit-label" : "home-heading"}>
    <div className="dWidth">
      {studio ? <h3 id="st-edit-label">Justera dina krav</h3> : <h1 id="home-heading">Vilken elbil passar er? Beskriv vardagen.</h1>}
      <form className="dForm homeAdvisorForm" onSubmit={event => {event.preventDefault(); setOpen(null); onSubmit();}}
        onKeyDown={event => { if (event.key === 'Escape' && open) { event.preventDefault(); closeEditor(); } }}>
        {!studio && <><label className="srOnly" htmlFor="home-advisor-query">Din fråga om elbilar</label>
        <textarea id="home-advisor-query" ref={promptRef} rows={2} maxLength={2000}
          value={advisor.prompt} onChange={event => setAdvisor({...advisor,prompt:event.target.value})}
          placeholder="Jag söker en familjebil med plats för barnvagnen…" /></>}
        <div className="dFormActions">
          <div className="dChips" ref={chipsRef}>
            {controls.filter(control => values[control.key] !== null || open === control.key).map(control => <button
              key={control.key} type="button" className="dChip" data-d-control={control.key} aria-expanded={open === control.key}
              aria-controls="d-kravredigering" onClick={() => setOpen(open === control.key ? null : control.key)}>
              {control.label}{values[control.key] !== null && <span>{chipValue(control, values[control.key])}</span>}
            </button>)}
            <button type="button" ref={addRef} className="dChip dAdd" aria-expanded={open === 'add'}
              aria-controls="d-kravredigering" onClick={() => setOpen(open === 'add' ? null : 'add')}>Lägg till krav</button>
          </div>
          <button type="submit" className="uiPrimary dSubmit" disabled={disabled || status.state === 'loading'}>
            {status.state === 'loading' ? 'Visar råd…' : 'Visa råd'}
          </button>
        </div>
        <div id="d-kravredigering" className="dControl" hidden={!open}>
          {chosen?.toggle && <div className="dControlFoot">
            <span>{values[chosen.key] === null ? 'Inget krav valt' : (explicit[chosen.key] ? 'Ditt val' : 'Tolkat från din fråga') + ': bilen ska ha fyrhjulsdrift'}</span>
            {values[chosen.key] === null
              ? <button ref={editorRef} className="dTextButton" type="button" onClick={() => edit(chosen,true)}>Kräv fyrhjulsdrift</button>
              : <button ref={editorRef} className="dTextButton" type="button" onClick={() => {edit(chosen,null);setOpen(null);addRef.current?.focus();}}>Ta bort kravet</button>}
          </div>}
          {chosen?.multi && <>
            <fieldset className="dBodyChoice"><legend>Kaross, en eller flera</legend>
              {BODY_TYPES.map((body, index) => <label key={body}><input ref={index === 0 ? editorRef : undefined} type="checkbox" checked={(values[chosen.key] || []).includes(body)}
                onChange={event => edit(chosen, event.target.checked ? [...(values[chosen.key] || []), body] : (values[chosen.key] || []).filter(item => item !== body))} /> {body}</label>)}
            </fieldset>
            <div className="dControlFoot">
              <span>{values[chosen.key] === null ? 'Inget krav valt' : explicit[chosen.key] ? 'Ditt val' : 'Tolkat från din fråga'}</span>
              {values[chosen.key] !== null && <button className="dTextButton" type="button" onClick={() => {edit(chosen,[]);setOpen(null);addRef.current?.focus();}}>Ta bort kravet</button>}
            </div>
          </>}
          {chosen && !chosen.toggle && !chosen.multi && <>
            <div className="dControlRow">
              <label htmlFor="d-krav-varde">{chosen.label}{chosen.limit ? ', ' + chosen.limit : ', minst'}</label>
              <input ref={editorRef} id="d-krav-varde" type="range" min={Math.min(chosen.min, values[chosen.key] ?? chosen.initial)} max={chosen.max} step={chosen.step}
                value={values[chosen.key] ?? chosen.initial} aria-valuetext={metricText(values[chosen.key] ?? chosen.initial, chosen.unit)}
                onChange={event => edit(chosen, Number(event.target.value))} />
              <output htmlFor="d-krav-varde">{metricText(values[chosen.key] ?? chosen.initial, chosen.unit)}</output>
            </div>
            <div className="dControlFoot">
              <span>{values[chosen.key] === null ? 'Inget krav valt' : explicit[chosen.key] ? 'Ditt val' : 'Tolkat från din fråga'}</span>
              {values[chosen.key] === null
                ? <button className="dTextButton" type="button" onClick={() => edit(chosen,chosen.initial)}>Använd kravet</button>
                : <button className="dTextButton" type="button" onClick={() => {edit(chosen,null);setOpen(null);addRef.current?.focus();}}>Ta bort kravet</button>}
            </div>
          </>}
          {open === 'add' && <div className="dChips">{controls.map(control => <button className="dChip" type="button" key={control.key}
            onClick={() => setOpen(control.key)}><Plus size={15} />{control.label}</button>)}</div>}
        </div>
      </form>
      {!studio && <div className="dExamples"><span>Prova:</span>
        {suggestedQuestion && <button type="button" onClick={() => useExample(suggestedQuestion)}>{suggestedQuestion}</button>}
        {examples.map(([label,prompt,need]) => <button type="button" key={label} onClick={() => useExample(prompt,need)}>{label}</button>)}
      </div>}
      {dataStatus === 'error' && <div className="dDataError" role="status">Biluppgifterna kunde inte hämtas just nu. <button className="dTextButton" type="button" onClick={() => window.location.reload()}>Försök igen</button></div>}
    </div>
  </section>;
}

function AdvisorSources({ sources, sourcesRef, returnRef, appPath }) {
  useEffect(() => {
    if (studio) return;
    const wide = window.matchMedia('(min-width: 1000px)');
    const sync = () => { if(sourcesRef.current) sourcesRef.current.open = wide.matches; };
    sync();
    wide.addEventListener('change',sync);
    return () => wide.removeEventListener('change',sync);
  }, [sourcesRef, sources.length]);
  if (!sources.length) return null;
  return <aside className="dSources" aria-label="Källor i svaret">
    <details ref={sourcesRef}><summary>Källor i svaret ({sources.length}) <ChevronDown size={18} /></summary>
      <div className="dSourceBody">
        <p className="dSourcesTitle">Källor i svaret</p>
        <ol>{sources.map(source => <li id={`k${source.id}`} tabIndex={-1} key={source.id}>
          <span className="dSourceNumber" aria-hidden="true">{source.id}</span>
          <div><a href={source.url} target="_blank" rel="noreferrer">{source.name} <ArrowUpRight size={14} /></a>
            {source.domain !== source.name && <span className="dSourceDomain">{source.domain}</span>}
            <p>{[...source.descriptions].join('. ')}.</p>
            {source.dates.size > 0 && <p>Kontrollerat {[...source.dates].map(displayDate).join(', ')}.</p>}
            <button type="button" className="dTextButton dBackToClaim" onClick={() => returnRef.current?.focus()}>Tillbaka till uppgiften</button>
          </div>
        </li>)}</ol>
        <p className="dSourceFooter">WLTP är ett standardiserat testvärde. <a href={appPath('/verifiering')}>Så kontrollerar vi uppgifterna</a></p>
      </div>
    </details>
  </aside>;
}

function Recommendation({ entry, main, renderImage, onCompare, compare, appPath, navigate, sourceLink, today }) {
  const { car, recommendation, specRef, priceRef } = entry;
  const identity = vehicleIdentity(car);
  const selected = compare.includes(car.id);
  const price = car.price != null ? metricText(car.price,'kr') : car.priceWithheldReason ? 'Ej verifierat' : 'Uppgift saknas';
  const priceType = vehiclePriceLabel(car,today);
  const reasons = recommendation.reasons?.filter(line => !line.startsWith(priceType + ':'));
  const detail = 'd-fakta-' + car.id;
  const amount = 'd-pris-' + car.id;
  const Heading = main ? 'h3' : 'h4';
  const variant = identity.variant;
  const drivetrain = car.drivetrain !== 'Ej verifierad' && car.drivetrain;
  const description = [variant, drivetrain && !(studio && variant?.split(/\s+/).includes(drivetrain)) && drivetrain,
    car.body !== 'Elbil' && car.body].filter(Boolean).join(' · ');
  const market = [
    car.marketSeen && 'Registrerad i Sverige',
    car.availableConfirmed && 'Tillgänglighet bekräftad',
    car.discontinuedCandidate && 'Kan ha utgått',
    car.comingOrLowVolume && 'Ny eller få registreringar',
  ].filter(Boolean);
  const specs = [
    [car.rangeIsTarget ? 'Räckviddsmål WLTP' : 'Räckvidd WLTP',car.rangeInterval || metricText(car.rangeVerified,'km')],
    ['Dragvikt',towText(car.towingVerified)], ['Bagage',metricText(car.cargoVerified,'l')], ['Snabbladdning',metricText(car.dcVerified,'kW')],
  ];
  return <article className={'dRecommendation ' + (main ? 'dLeadCar' : 'dAlternativeCar')} data-model={car.brand + '|' + car.canonicalModel}>
    <figure className="dCarFigure">
      <div className="dCarPhoto">{car.image ? renderImage(car,main) : <span>Ingen godkänd bild av modellen</span>}</div>
      {car.image && <figcaption>{studio ? <p>Färg och utrustning kan variera.</p> : car.imageNotice ? <VehicleImageNotice car={car} /> : <p>Modellbild. Utrustning kan skilja mellan versioner.</p>}<a href={appPath('/kallor?post=bilder')}>Bildkällor</a></figcaption>}
    </figure>
      <div className="dCarHeading" id={detail + '-heading'}>
        <div><Heading>{cardName(car)}</Heading>{description && <p>{description}</p>}</div>
        <div className="dPrice" id={amount}>
          <strong>{price}</strong>
          {car.price != null && <span>{priceType}{priceCheckedMonth(car.priceCheckedAt) ? ` · kontrollerat ${priceCheckedMonth(car.priceCheckedAt)}` : ''}</span>}
        </div>
      </div>
      {main && <dl className="dCarSpecs" id={detail}>{specs.map(([label,value]) => <div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}</dl>}
      {studio && main && !!reasons?.length ? <ul className="stReasons" id={detail + '-reason'}>{reasons.slice(0, 3).map((reason, i) => <li key={i}><Check size={17} aria-hidden="true" />{reason}</li>)}</ul> : !!reasons?.length && <p className="dCarReason" id={detail + '-reason'}>{reasons.join(' ')}</p>}
      {!!recommendation.tradeoffs?.length && (studio && main ? <div className="dCompromise">
        <strong>Att tänka på:</strong> {recommendation.tradeoffs[0]}
        {recommendation.tradeoffs.length > 1 && <details><summary>Fler avvägningar</summary>{recommendation.tradeoffs.slice(1).join(' ')}</details>}
      </div> : <p className="dCompromise"><strong>{studio ? 'Att tänka på:' : 'Det ni ger upp:'}</strong> {recommendation.tradeoffs.join(' ')}</p>)}
      <div className="dCarActions">
        <div className="dCarProof">{car.verifiedAt && <span><Check size={14} />Kontrollerat {displayDate(car.verifiedAt)}{car.priceVerifiedAt && car.priceVerifiedAt !== car.verifiedAt ? ` · pris ${displayDate(car.priceVerifiedAt)}` : ''}</span>}
          {!!market.length && <span>{market.join(' · ')}</span>}</div>
        <button type="button" className="dCompareButton" aria-pressed={selected} disabled={!selected && compare.length >= 3}
          onClick={() => onCompare(car.id)}>{selected ? 'Vald för jämförelse' : 'Lägg till i jämförelse'}</button>
        <VehicleLink car={car} appPath={appPath} navigate={navigate} className="dReadCar">Läs om bilen</VehicleLink>
      </div>
      {(specRef || priceRef) && <div className="dClaimSources">
        {sourceLink(specRef,'Bilfakta',main ? detail : reasons?.length ? detail + '-reason' : detail + '-heading')}
        {sourceLink(priceRef,'Pris',amount)}
      </div>}
  </article>;
}

export function RequirementChart({ cars, requirements, today, onCompareAll }) {
  const [expanded,setExpanded] = useState(false);
  if (!cars.length || !requirements) return null;
  const rows = requirementMeasurements(cars,requirements,today);
  const renderGroup = group => <div className="dMeasurementGroup" role="group" aria-label={group.label} key={group.key}>
    <div><h3>{group.label}</h3><p>{group.target > 0 ? (group.key === 'price' ? 'Högst ' : 'Minst ') + metricText(group.target,group.unit) : 'Inget krav angivet'}</p></div>
    <ul>{group.cars.map(({car,value,kind,pct,margin}) => <li key={car.id}>
      <span>{versionName(car)}</span>
      <div className="dTrack" aria-hidden="true">
        {pct != null && <span className="dFill" style={{width:pct + '%'}} />}
        {group.targetPct != null && <span className="dTarget" style={{left:group.targetPct + '%'}} />}
      </div>
      <div className="dMeasureValue"><strong>{value}</strong>{kind && <small>{kind}</small>}</div><span className={margin ? 'dMargin dMargin--' + margin.tone : 'dMargin'}>{margin?.text}</span>
    </li>)}</ul>
  </div>;
  return <section className="dMeasurement" aria-labelledby="d-measurement-title">
    <div className="dWidth">
      <h2 id="d-measurement-title">Så klarar bilarna dina krav</h2>
      <div className="dMeasurementIntro">
        <p>Marginalen gäller ditt krav. Listpris och kampanjpris jämförs inte med varandra.</p>
        <span aria-hidden="true"><i /> Bilens värde <b /> Ditt krav</span>
      </div>
      {rows.filter(group => group.target > 0).map(renderGroup)}
      <button className="dTextButton dMeasurementToggle" type="button" aria-expanded={expanded} aria-controls="d-matvarden" onClick={() => setExpanded(!expanded)}>
        {expanded ? 'Visa färre mätvärden' : 'Visa övriga mätvärden'} <ChevronDown size={16} aria-hidden="true" />
      </button>
      <div id="d-matvarden">{rows.filter(group => !(group.target > 0)).map(renderGroup)}</div>
      {onCompareAll && <button type="button" className="dTextButton" onClick={() => onCompareAll(cars.map(car => car.id))}>Öppna hela jämförelsen med ägandekostnad</button>}
    </div>
  </section>;
}

export function HomePage({ suggestedQuestion, localAdvisor, cars, dataStatus, advisor, setAdvisor,
  result, history, status, submittedAdvisor, onSubmit, compare, onCompare, onCompareAll, navigate, appPath, renderImage, catalogPreview, newsPreview, today, question = null }) {
  const [open,setOpen] = useState(null);
  const [shared,setShared] = useState(null);
  const [followUp,setFollowUp] = useState('');
  const sourcesRef = useRef(null);
  const returnRef = useRef(null);
  const resultsRef = useRef(null);
  const lastResult = useRef(result);
  const interpreted = result?.interpreted_requirements || {};
  const fact = ['catalog_fact','catalog_unknown'].includes(result?.mode);
  const dirty = Boolean(submittedAdvisor && JSON.stringify(advisor) !== JSON.stringify(submittedAdvisor));
  const loading = status.state === 'loading';
  const isFallback = status.state === 'fallback' || result?.mode === 'deterministic_fallback' || result?.mode === 'local';
  const recommendations = (result?.shortlist || []).flatMap(item => {
    const key = item.canonicalKey || [item.brand,item.model,item.variant_name].join('|');
    const car = cars.find(candidate => candidate.canonicalKey === key || candidate.id === item.id);
    return car ? [{car,recommendation:item}] : [];
  });
  const { entries, sources } = collectAdvisorSources(fact ? recommendations.slice(0,3) : distinctAdvisorModels(recommendations,item => item.car));
  const lead = entries[0]?.car;
  const focusFact = interpreted.need === 'familj' && lead?.cargoVerified > 0
    ? `har ${metricText(lead.cargoVerified,'liter')} bagageutrymme.`
    : interpreted.priority === 'charging' && lead?.dcVerified > 0 ? `kan snabbladda med upp till ${metricText(lead.dcVerified,'kW')}.`
      : interpreted.min_tow_kg > 0 && lead?.towingVerified > 0 ? `har ${metricText(lead.towingVerified,'kg')} verifierad dragvikt.`
        : lead?.rangeVerified != null && !lead.rangeIsTarget ? `har ${lead.rangeInterval || metricText(lead.rangeVerified,'km')} enligt WLTP.`
          : null;
  const leadMargins = lead ? requirementMeasurements([lead], interpreted, today)
    .filter(group => group.cars[0].margin) : [];
  const narrowLead = leadMargins.filter(group => group.cars[0].margin.tone === 'narrow');
  const marginSentence = !leadMargins.length ? null : narrowLead.length
    ? `Marginalen är liten för ${narrowLead.map(group => group.label.split(' ')[0].toLowerCase() + ' (' + group.cars[0].margin.text + ')').join(' och ')}.`
    : 'Den klarar dina krav med god marginal.';
  const openSource = id => event => {
    event.preventDefault();
    returnRef.current = event.currentTarget;
    if (sourcesRef.current) sourcesRef.current.open = true;
    document.getElementById(`k${id}`)?.focus();
  };
  const leadNote = id => id && <sup className="dLeadFootnote"><a href={`#k${id}`} onClick={openSource(id)}><span className="srOnly">Källa </span>{id}</a></sup>;
  const catalogPath = advisorCatalogPath(interpreted);
  const ask = result && !fact && !loading ? ASK_OPTIONS[result.ask] : null;
  const askFollowUp = text => { if (text.trim()) { setFollowUp(''); onSubmit(false, {prompt: text.trim()}); } };
  const uncovered = result && !fact && !loading && submittedAdvisor ? uncoveredNeeds(submittedAdvisor.prompt, interpreted) : [];
  const namedModels = result && !fact && !loading && submittedAdvisor
    ? namedModelExplanations(cars, interpreted, submittedAdvisor.prompt, entries.map(entry => `${entry.car.brand}|${entry.car.canonicalModel || entry.car.model}`), today) : [];
  const addNeed = key => {
    const control = controls.find(item => item.key === key);
    onSubmit(false, {[key]: control.initial});
  };
  const shareLink = submittedAdvisor ? new URL(appPath(advisorSharePath(submittedAdvisor)), typeof window === 'undefined' ? 'https://elbilsagenten.se' : window.location.origin).href : '';
  const share = async () => {
    try { await navigator.clipboard.writeText(shareLink); setShared('copied'); }
    catch { setShared('manual'); }
  };
  useEffect(() => { setShared(null); }, [shareLink]);
  const stopRequirement = result?.matching_count === 0 && !fact ? mostRestrictiveRequirement(cars, interpreted, today) : null;
  const sourceLink = (id,label,describedBy) => id && <a className="dFootnote" href={`#k${id}`} aria-describedby={describedBy} onClick={openSource(id)}><span className="srOnly">Källa </span><b>{id}</b>{' '}{label}</a>;
  useEffect(() => {
    if (result !== lastResult.current && (status.state === 'ready' || status.state === 'fallback')) {
      lastResult.current = result;
      resultsRef.current?.focus({preventScroll:true});
      const target = studio ? resultsRef.current?.previousElementSibling : resultsRef.current;
      target?.scrollIntoView({behavior:preferredScrollBehavior(),block:'start'});
    }
  }, [result,status.state]);
  const selectEdit = key => {
    setOpen(key);
    if (studio || key === 'add') document.getElementById(studio ? 'st-edit' : 'hitta-elbil')?.scrollIntoView({behavior:preferredScrollBehavior(),block:'start'});
  };
  const relaxRequirement = () => {
    if (!stopRequirement) return selectEdit('add');
    const {key,value} = stopRequirement;
    setAdvisor(previous => ({...previous,[key]:value}));
    selectEdit(key);
  };
  const heading = loading ? 'Vi letar efter en elbil' : fact ? 'Svar ur katalogen' : entries.length
    ? `${result?.matching_count ?? entries.length} ${(result?.matching_count ?? entries.length) === 1 ? 'version' : 'versioner'} klarar kraven. Visar ${entries.length} ${entries.length === 1 ? 'modell' : 'modeller'}.` : 'Ingen version klarar alla krav.';
  const measurements = <RequirementChart cars={entries.map(entry => entry.car)} requirements={interpreted} {...{today,onCompareAll}} />;
  const alternatives = entries.length > 1 && <section className="dAlternatives" aria-labelledby="d-alternatives-title">
    <h3 id="d-alternatives-title">{entries.length === 2 ? 'Ett alternativ' : 'Två alternativ'}</h3>
    <div>{entries.slice(1, 3).map(entry => <Recommendation key={entry.car.id} entry={entry} {...{renderImage,onCompare,compare,appPath,navigate,sourceLink,today}} />)}</div>
  </section>;
  const choices = entries.length ? <>
    <Recommendation entry={entries[0]} main {...{renderImage,onCompare,compare,appPath,navigate,sourceLink,today}} />
    {!studio && alternatives}
  </> : !fact && <div className="dNoResults">
    {stopRequirement && <p>{stopRequirement.label} begränsar flest bland de krav som kan justeras här.</p>}
    <button type="button" className="dCompareButton" onClick={relaxRequirement}>{stopRequirement ? `Lätta på kravet: ${metricText(stopRequirement.value,controls.find(control => control.key === stopRequirement.key).unit)}` : 'Ändra dina krav'}</button>
  </div>;
  const editor = <AdvisorQuestion {...{advisor,setAdvisor,submittedAdvisor,interpreted,status,dataStatus,suggestedQuestion,onSubmit,open,setOpen}} disabled={!cars.length} />;
  return <div className="consumerHome dHome">
    {question || editor}
    {(loading || result) && <section className="dResults homeAdvisorResults" id="dina-forslag" aria-labelledby="advisor-results-title" aria-busy={loading}>
      <div className="dWidth">
        {dirty && !loading && <p className="dStale" role="status">Frågan har ändrats. Välj Visa råd för att uppdatera.</p>}
        <div className={`dAnswerLayout${dirty && !loading ? ' dIsStale' : ''}`}>
          <div>
            {!!history.length && <ol className="dThread" aria-label="Tidigare i samtalet">{history.slice(-3).map((entry,i) => <li key={i}>
              <p className="dThreadQ"><span className="srOnly">Du frågade: </span>{entry.question}</p>
              <p className="dThreadA"><span className="srOnly">Rådgivaren svarade: </span>{entry.summary}{!!entry.versions.length && <small> Förslag: {entry.versions.join(', ')}.</small>}</p>
            </li>)}</ol>}
            {!!submittedAdvisor?.prompt?.trim() && (loading || result) && <p className="dThreadQ dThreadNow"><span className="srOnly">Din fråga: </span>{submittedAdvisor.prompt}</p>}
            <p className="dAnswerMeta">{loading ? status.message : isFallback || fact || localAdvisor ? 'Svar ur katalogen utan AI-tolkning' : 'AI-tolkad fråga, urval ur katalogen'}{!loading && <> · Utifrån {cars.length} versioner med svenska källor</>}</p>
            <h2 id="advisor-results-title" ref={resultsRef} tabIndex={-1}>{studio && lead && !fact && !loading ? 'Mitt förslag till dig' : heading}</h2>
            {loading ? <div className="dSkeleton" aria-hidden="true"><span /><span /><span /></div> : <>
              {studio && lead && !fact && <p className="stMatches">{heading}</p>}
              {studio && choices}
              {result?.answer_text && !fact && <p className="dAnswerText">{result.answer_text}</p>}
              {fact || !lead ? <p className="dAnswerLead">{result?.summary}</p> : <p className="dAnswerLead">
                {focusFact ? <>{cardName(lead)} {focusFact}{leadNote(entries[0].specRef)}</> : <>{cardName(lead)} är det första förslaget utifrån ditt val.</>}
                {marginSentence && <> {marginSentence}{!focusFact && leadNote(entries[0].specRef)}</>}
                {/barnvagn/i.test(submittedAdvisor?.prompt || '') && ' Bagagevolymen visar inte om just er barnvagn får plats.'}
                {!dirty && <> <a href={appPath(catalogPath)} onClick={event => {
                  if (event.button !== 0 || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
                  event.preventDefault();
                  navigate(catalogPath);
                }}>Visa alla {result.matching_count ?? entries.length}</a></>}
              </p>}
              {result?.follow_up && <p className="dFollowUpNote" role="status">Tolkat som följdfråga: kraven från förra frågan gäller fortfarande{result.adjustment_text ? `, nu med ${result.adjustment_text}` : ''}.{interpreted.exclude?.length ? ` Bortvalt: ${interpreted.exclude.join(', ')}.` : ''} <button type="button" className="dTextButton" disabled={dirty} onClick={() => onSubmit(false, {fresh: true})}>Ställ som ny fråga i stället</button></p>}
              {interpreted.notes && <p className="dAnswerNotes">{interpreted.notes}</p>}
              {studio && alternatives}
              {studio && !fact && editor}
              {ask && <div className="dAsk" role="group" aria-labelledby="d-ask-title">
                <p id="d-ask-title"><strong>En fråga till er:</strong> {ask.question}</p>
                <div>{ask.values.map(value => <button key={value} type="button" className="dCompareButton" disabled={dirty} onClick={() => onSubmit(false, {[ask.key]: value})}>
                  {ask.limit ? ask.limit + ' ' : ask.key === 'seats' ? 'Minst ' : ''}{metricText(value, ask.unit)}</button>)}</div>
              </div>}
              {!!namedModels.length && <div className="dNamedModels" role="note" aria-labelledby="d-named-title">
                <p id="d-named-title"><strong>Bilar du nämnde</strong></p>
                <ul>{namedModels.map(item => <li key={item.key}>{item.text} <VehicleLink car={item.car} appPath={appPath} navigate={navigate}>Läs om bilen</VehicleLink></li>)}</ul>
              </div>}
              {!!uncovered.length && <div className="dUncovered" role="note" aria-labelledby="d-uncovered-title">
                <p id="d-uncovered-title"><strong>Det här har svaret inte kontrollerat</strong></p>
                <ul>{uncovered.map(need => {
                  const control = controls.find(item => item.key === need.key);
                  return <li key={need.key}>
                    <span><b>{need.label}.</b> Ni nämner {need.mentioned.length > 1 ? need.mentioned.slice(0,-1).join(', ') + ' och ' + need.mentioned.at(-1) : need.mentioned[0]}. {need.note}</span>
                    <button type="button" className="dCompareButton" disabled={dirty} onClick={() => addNeed(need.key)}>
                      {control.toggle ? 'Kräv fyrhjulsdrift' : `Lägg till ${need.label.toLowerCase()}: minst ${metricText(control.initial, control.unit)}`}
                    </button>
                  </li>;
                })}</ul>
                <p className="dUncoveredHint">Kravet läggs till och svaret uppdateras. Du kan ändra värdet bland kraven ovanför.</p>
              </div>}
              {status.state === 'fallback' && <div className="dDataError" role="status">{status.message} <button className="dTextButton" type="button" onClick={() => onSubmit(true)}>Försök igen med samma fråga</button></div>}
              {!fact && result && <form className="dFollowUp" onSubmit={event => { event.preventDefault(); askFollowUp(followUp); }}>
                <label htmlFor="d-foljdfraga">Fråga vidare om förslagen</label>
                <div><input id="d-foljdfraga" type="text" maxLength={300} value={followUp} onChange={event => setFollowUp(event.target.value)} placeholder="T.ex. men billigare, eller ta bort Tesla" />
                  <button type="submit" className="uiPrimary" disabled={!followUp.trim()}>Fråga vidare</button></div>
                <div className="dFollowUpChips">{['Men billigare?', 'Längre räckvidd?', 'Större bagage?'].map(text => <button key={text} type="button" className="dChip" onClick={() => askFollowUp(text)}>{text}</button>)}</div>
              </form>}
              {!studio && choices}
            </>}
          </div>
          {!loading && <AdvisorSources {...{sources,sourcesRef,returnRef,appPath}} />}
        </div>
        {!loading && submittedAdvisor && result && <div className="dShare">
          <button type="button" className="dTextButton" onClick={share}>Kopiera länk till frågan</button>
          {shared === 'copied' && <span role="status">Länken är kopierad. Den innehåller din fråga och dina krav.</span>}
          {shared === 'manual' && <label>Kopiera länken: <input readOnly value={shareLink} onFocus={event => event.target.select()} /></label>}
        </div>}
      </div>
    </section>}
    {status.state === 'error' && <div className="dWidth"><p className="dDataError" role="alert">{status.message}</p></div>}
    {!loading && !fact && !!entries.length && <div className={dirty ? 'dIsStale' : undefined}>
      {studio ? <details className="dWidth stMeasurements"><summary>Jämför förslagen med dina krav</summary>{measurements}</details> : measurements}
    </div>}
    {catalogPreview}
    {newsPreview}
  </div>;
}
