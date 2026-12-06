// Optional Google Analytics. No third-party script or event until valid consent.
export const GA4_ID = 'G-9TBHP11VXD';
export const CONSENT_KEY = 'elbilsagenten.analyticsConsent.v1';
export const ANALYTICS_EVENT = 'elbilsagenten:analytics';
const TTL = 180 * 24 * 60 * 60 * 1000;
const origin = 'https://elbilsagenten.se';
const DENIED = { analytics_storage: 'denied', ad_storage: 'denied', ad_user_data: 'denied', ad_personalization: 'denied' };
const GRANTED = { ...DENIED, analytics_storage: 'granted' };
const slug = value => typeof value === 'string' && /^[a-z0-9-]{1,160}$/.test(value) ? value : null;

export function pageForRoute(route, car, article) {
  const paths = { home: '/', cars: '/bilar', compare: '/jamfor', news: '/nyheter',
    ownership: '/kostnad', sources: '/kallor', verification: '/verifiering',
    contact: '/kontakt', privacy: '/integritet' };
  let path = paths[route?.type], title = route?.type;
  // Only public catalog/article identities, never arbitrary URL paths, search, hash or titles.
  if (route?.type === 'car') {
    const id = slug(car?.id);
    if (!id) return null;
    path = '/bilar/' + id;
  } else if (route?.type === 'newsArticle') {
    const id = slug(article?.slug);
    if (!id) return null;
    path = '/nyheter/' + id;
  } else if (route?.type === 'segment') {
    const id = slug(route.segment?.slug);
    if (!['familj','vinter','dragkrok','under-500000','lang-rackvidd'].includes(id)) return null;
    path = '/' + id;
  }
  return path ? { page_location: origin + path, page_title: 'Elbilsagenten – ' + title } : null;
}

function cleanReferrer(value) {
  try {
    const url = new URL(value);
    return ['https:', 'http:'].includes(url.protocol) ? url.origin + '/' : '';
  } catch { return ''; }
}

export function readConsent(win, now = Date.now()) {
  try {
    const saved = JSON.parse(win.localStorage.getItem(CONSENT_KEY));
    return ['granted','denied'].includes(saved?.choice) && Number.isFinite(saved.expires) &&
      saved.expires > now && saved.expires <= now + TTL ? saved.choice : null;
  } catch { return null; }
}

export function createAnalytics(win, now = () => Date.now()) {
  const doc = win.document;
  const disabledKey = 'ga-disable-' + GA4_ID;
  let choice = null, configured = false, page = null, lastPage = '', referrer = cleanReferrer(doc.referrer);
  let pending = new WeakMap();
  win[disabledKey] = true;
  const send = (...args) => { try { win.gtag?.(...args); } catch { /* Optional telemetry. */ } };
  const pageFields = () => ({ ...(page || { page_location: origin + '/', page_title: 'Elbilsagenten' }), page_referrer: referrer });
  const active = () => choice === 'granted' && configured && !win[disabledKey];

  function pageView() {
    if (!active() || !page || lastPage === page.page_location) return;
    send('set', pageFields());
    send('event','page_view',{ ...pageFields(), send_to: GA4_ID });
    lastPage = page.page_location;
  }
  function setPage(next) {
    if (!next) return;
    if (page && page.page_location !== next.page_location) referrer = page.page_location;
    page = next;
    pageView();
  }
  function removeCookies() {
    // Limit deletion to this site's GA cookies; do not touch functional cookies.
    const names = doc.cookie.split(';').map(v => v.trim().split('=')[0]).filter(v => /^_ga(?:_[A-Z0-9]+)?$/.test(v));
    for (const name of names) {
      for (const domain of ['', '; domain=elbilsagenten.se', '; domain=' + win.location.hostname]) {
        try { doc.cookie = name + '=; Max-Age=0; path=/' + domain + '; Secure; SameSite=Lax'; } catch { /* Storage may be disabled. */ }
      }
    }
  }
  function apply(next) {
    if (next === choice) return;
    const wasGranted = choice === 'granted';
    choice = next;
    if (next !== 'granted') {
      win[disabledKey] = true;
      pending = new WeakMap();
      lastPage = '';
      if (configured && wasGranted) { send('consent','update',DENIED); removeCookies(); }
      return;
    }
    // Do not install a second Google tag if another integration owns it.
    if (!configured && (typeof win.gtag === 'function' || doc.querySelector('script[src*="googletagmanager.com/gtag/js"], script[src*="googletagmanager.com/gtm.js"]'))) return;
    win[disabledKey] = false;
    if (!configured) {
      win.dataLayer = win.dataLayer || [];
      win.gtag = function () { win.dataLayer.push(arguments); };
      send('consent','default',DENIED);
      send('consent','update',GRANTED);
      send('set',pageFields());
      send('js', new Date(now()));
      send('config',GA4_ID,{ ...pageFields(), send_page_view:false, allow_google_signals:false,
        allow_ad_personalization_signals:false, cookie_expires:TTL/1000, cookie_update:false });
      const script = doc.createElement('script');
      script.async = true;
      script.referrerPolicy = 'no-referrer';
      script.src = 'https://www.googletagmanager.com/gtag/js?id=' + GA4_ID;
      configured = true;
      doc.head.appendChild(script);
    } else send('consent','update',GRANTED);
    pageView();
  }
  function choose(next) {
    if (!['granted','denied'].includes(next)) return;
    try { win.localStorage.setItem(CONSENT_KEY, JSON.stringify({ choice:next,expires:now()+TTL })); } catch { /* This document only. */ }
    apply(next);
  }
  function restore() {
    const next = readConsent(win, now());
    apply(next);
    return next;
  }
  function track(detail) {
    if (!active() || !detail?.token || typeof detail.token !== 'object' ||
        !['search','compare'].includes(detail.kind) || !['manual','retry','shared_link'].includes(detail.source)) return;
    const {token,kind,source,phase} = detail;
    if (phase === 'started') {
      if (pending.has(token)) return;
      pending.set(token,{kind,source});
    } else {
      const start = pending.get(token);
      if (!start || start.kind !== kind || start.source !== source || !['completed','fallback','error'].includes(phase)) return;
      pending.delete(token);
    }
    send('event','ai_' + kind + '_' + phase,{ ...pageFields(), source, send_to: GA4_ID });
  }
  return { choose, restore, setPage, track };
}
