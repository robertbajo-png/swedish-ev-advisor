import { legacyAdvisorRedirect } from '../src/advisor-redirect.js';

export function onRequest({ request, next }) {
  const url = new URL(request.url);
  const location = legacyAdvisorRedirect(url.pathname, url.search);
  if (!location || !['GET', 'HEAD'].includes(request.method)) return next();
  return new Response(null, { status: 301, headers: { Location: location } });
}
