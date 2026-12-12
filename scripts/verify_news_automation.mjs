import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { configuration, checkTarget, snapshot, verify, authorizeProductionRedeploy, productionDeliveryDiagnostic, ORIGIN, FUNCTION_SOURCE_PATHS } from './production_news_distribution.mjs';
import { newsHash } from './sync_news_snapshot.mjs';
import { PUBLIC_CONTENT_VERSION } from '../src/public-content-version.js';

const env = { DEPLOY_SHA: 'a'.repeat(40), GITHUB_REPOSITORY: 'robertbajo-png/swedish-ev-advisor',
  GITHUB_REF: 'refs/heads/main', CLOUDFLARE_ACCOUNT_ID: 'e52a9db99ad554c58db919e0c8296e81',
  CLOUDFLARE_API_TOKEN: 'synthetic-fixture-not-a-credential' };
const config = configuration(env);
for (const patch of [{ GITHUB_REF: 'refs/heads/untrusted' }, { GITHUB_REPOSITORY: 'another/repo' },
  { CLOUDFLARE_ACCOUNT_ID: 'f'.repeat(32) }, { CLOUDFLARE_API_TOKEN: '' }]) {
  assert.throws(() => configuration({ ...env, ...patch }));
}
const project = { name: 'elbilsagenten', production_branch: 'main', deployment_configs: { production: {
  d1_databases: { AI_BUDGET_DB: { id: '206ce4df-f219-4d67-be24-e4b56f52a6be' } },
  env_vars: { AI_ENABLED: { value: 'true' }, OPENAI_MODEL: { value: 'gpt-5.4-mini' },
    VEHICLE_DATA_MODE: { value: 'snapshot' } } } } };
const json = value => new Response(JSON.stringify(value), { headers: { 'content-type': 'application/json' } });
const ciFetch = (p = project, { green = true, current = true } = {}) => async (url, options) => {
  assert(!options.method || options.method === 'GET', 'Deployment guards never mutate external state');
  if (url.includes('ci.yml/runs')) return json({ workflow_runs: green ? [{ head_sha: env.DEPLOY_SHA,
    head_branch: 'main', event: 'push', status: 'completed', conclusion: 'success',
    head_repository: { full_name: env.GITHUB_REPOSITORY } }] : [] });
  if (url.includes('git/ref/heads/main')) return json({ object: { sha: current ? env.DEPLOY_SHA : 'b'.repeat(40) } });
  return json({ success: true, result: p });
};
assert((await checkTarget(config, { fetchImpl: ciFetch() })).budget_binding_preserved);
const pagesOrigin = 'https://8c032e43.elbilsagenten.pages.dev';
const canonical = { id: '8c032e43-9b86-4b86-8008-39045384634d', url: pagesOrigin, project_name: 'elbilsagenten',
  environment: 'production', latest_stage: { status: 'success' },
  deployment_trigger: { metadata: { branch: 'main', commit_hash: 'b'.repeat(40) } } };
const resolve = canonical_deployment => checkTarget(config, {
  resolveDeployment: true, fetchImpl: ciFetch({ ...project, canonical_deployment }),
});
assert.equal((await resolve(canonical)).read_origin, pagesOrigin);
assert.equal((await resolve(canonical)).revision, 'b'.repeat(40));
for (const patch of [{ environment: 'preview' }, { project_name: 'another' }, { url: ORIGIN },
  { url: pagesOrigin + '?redirect=1' }, { deployment_trigger: { metadata: { branch: 'preview' } } },
  { latest_stage: { status: 'failure' } }]) {
  await assert.rejects(resolve({ ...canonical, ...patch }));
}
const expectedUpload = { baseline: '4c4e87b1-6476-4d60-942b-1e9faab00f38', message: 'production-news:' + 'c'.repeat(64) + ':1234:1' };
const uploaded = { ...canonical, deployment_trigger: { metadata: { branch: 'main', commit_hash: env.DEPLOY_SHA, commit_message: expectedUpload.message } } };
const verifyUpload = (canonical_deployment, expectations = expectedUpload) => checkTarget(config, {
  resolveDeployment: true, expectedUpload: expectations, fetchImpl: ciFetch({ ...project, canonical_deployment }),
});
assert.equal((await verifyUpload(uploaded)).revision, env.DEPLOY_SHA);
await assert.rejects(verifyUpload(canonical), /does not match the authorized upload/);
await assert.rejects(verifyUpload(uploaded, { ...expectedUpload, baseline: uploaded.id }), /does not match the authorized upload/);
await assert.rejects(verifyUpload(uploaded, { ...expectedUpload, message: expectedUpload.message + '0' }), /does not match the authorized upload/);
for (const patch of [{ name: 'seekev-ai-preview' }, { production_branch: 'another' }, { deployment_configs: {} }]) {
  await assert.rejects(checkTarget(config, { fetchImpl: ciFetch({ ...project, ...patch }) }));
}
for (const opts of [{ green: false }, { current: false }]) {
  await assert.rejects(checkTarget(config, { fetchImpl: ciFetch(project, opts) }));
}
for (const status of [401, 403, 429, 503]) {
  const fetchImpl = (url, opts) => url.startsWith('https://api.cloudflare.com/')
    ? new Response('private provider response; do not log', { status })
    : ciFetch()(url, opts);
  await assert.rejects(checkTarget(config, { fetchImpl }), error => {
    const message = productionDeliveryDiagnostic(error, 'check');
    assert.match(message, /^Before upload/);
    assert.match(productionDeliveryDiagnostic(error, 'resolve-after-upload', 'true'),
      /^Upload command completed\. Production version unconfirmed\. Cloudflare API returned HTTP/);
    assert.doesNotMatch(productionDeliveryDiagnostic(error, 'resolve-after-upload', 'false'), /Upload command completed/);
    assert.match(productionDeliveryDiagnostic(new Error('private provider response'), 'verify-public'),
      /^Public domain unverified\. Production news delivery failed/);
    return message.includes(`HTTP ${status}`) && !message.includes('private provider response');
  });
}

const article = { id: 'synthetic-1', slug: 'syntetisk-testartikel', published_at: '2026-11-01T12:00:00Z',
  title: 'Syntetiskt test & kontroll', intro: 'En syntetisk testinledning.', category: 'technology',
  editorial_method: 'independent_ai', paragraphs: [{ kind: 'reporting', text: 'Syntetiskt faktastycke.' }],
  brands: [], related_models: [], sources: [{ publisher: 'Synthetic source', url: 'https://press.example.org/test' }] };
const publicKey = 'sb_publishable_synthetic-fixture';
const rss = rows => new Response('<?xml version="1.0"?><rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom"><channel>' +
  '<atom:link href="' + ORIGIN + '/nyheter/rss.xml" />' + rows.map(row =>
  '<item><guid>' + ORIGIN + '/nyheter/' + row.slug + '/</guid></item>').join('') + '</channel></rss>',
  { headers: { 'content-type': 'application/rss+xml; charset=utf-8' } });
const currentHome = `<html><head><meta name="public-content-version" content="${PUBLIC_CONTENT_VERSION}" /></head><body><main><h1>Synthetic home</h1></main><script id="public-page-data" type="application/json">{}</script></body></html>`;
const snapshotFetch = (rows, live = [article], feed = () => rss(rows), home = currentHome, readOrigin = ORIGIN) => async (url, options) => {
  assert.equal(options.method, 'GET');
  if (String(url).startsWith(readOrigin)) {
    assert.equal(options.redirect, 'error');
    assert.equal(options.headers, undefined, 'Provider credentials must stay off asset reads');
  }
  if (String(url).endsWith('/nyheter/rss.xml')) return feed();
  if (String(url) === readOrigin + '/') return new Response(home);
  if (String(url).startsWith(readOrigin)) return json({ records: live });
  assert.equal(options.headers.apikey, publicKey);
  return new Response(JSON.stringify(rows), { headers: { 'content-type': 'application/json',
    'content-range': rows.length ? `0-${rows.length - 1}/${rows.length}` : '*/0' } });
};
const publicConfig = { url: 'https://eutcryxbitudllcnpnex.supabase.co', key: publicKey };
const unchanged = await snapshot(publicConfig, { fetchImpl: snapshotFetch([article]) });
assert.equal(unchanged.upload_required, false);
assert.deepEqual(await snapshot(publicConfig, {
  readOrigin: pagesOrigin, fetchImpl: snapshotFetch([article], [article], () => rss([article]), currentHome, pagesOrigin),
}), unchanged);
await assert.rejects(snapshot(publicConfig, {
  readOrigin: pagesOrigin, fetchImpl: snapshotFetch([article], [article],
    () => new Response('fixture body', { status: 403, headers: { 'cf-mitigated': 'challenge' } }), currentHome, pagesOrigin),
}), /HTTP 403 path=\/nyheter\/rss.xml challenge=true/);
assert.equal(authorizeProductionRedeploy(unchanged), unchanged);
const redeploy = { GITHUB_EVENT_NAME: 'workflow_dispatch', GITHUB_REF: 'refs/heads/main',
  NEWS_PRODUCTION_REDEPLOY_HASH: unchanged.snapshot_hash };
assert.deepEqual(authorizeProductionRedeploy(unchanged, redeploy), { ...unchanged, upload_required: true, unchanged_redeploy: true });
for (const patch of [{ GITHUB_EVENT_NAME: 'schedule' }, { GITHUB_EVENT_NAME: 'workflow_run' },
  { GITHUB_REF: 'refs/heads/untrusted' }, { NEWS_PRODUCTION_REDEPLOY_HASH: 'b'.repeat(64) }]) {
  assert.throws(() => authorizeProductionRedeploy(unchanged, { ...redeploy, ...patch }));
}
const staticUpgrade = await snapshot(publicConfig, { fetchImpl: snapshotFetch([article], [article], () => rss([article]), '<html>Legacy empty root</html>') });
assert(staticUpgrade.upload_required && staticUpgrade.public_content_update_required && !staticUpgrade.rss_update_required,
  'Reviewed public-content upgrade must deploy even without a new article');
assert.throws(() => authorizeProductionRedeploy(staticUpgrade, redeploy));
assert.equal((await snapshot(publicConfig, { fetchImpl: snapshotFetch([article], []) })).upload_required, true);
for (const feed of [() => new Response('<html>Legacy SPA fallback</html>', { headers: { 'content-type': 'text/html' } }),
                    () => new Response('', { status: 404 }), () => rss([])]) {
  const result = await snapshot(publicConfig, { fetchImpl: snapshotFetch([article], [article], feed) });
  assert(result.upload_required && result.rss_update_required, 'RSS must deploy even with unchanged articles');
}
await assert.rejects(snapshot(publicConfig, { fetchImpl: snapshotFetch([article], [article], () => new Response('', { status: 503 })) }));
await assert.rejects(snapshot(publicConfig, { fetchImpl: snapshotFetch([]) }));
await assert.rejects(snapshot({ ...publicConfig, key: 'not-a-public-key' }, { fetchImpl: snapshotFetch([article]) }));
await assert.rejects(snapshot(publicConfig, { fetchImpl: snapshotFetch([{ ...article, status: 'draft' }]) }));
const htmlFetch = ({ missing = false, noindex = false, readOrigin = ORIGIN, canonicalOrigin = ORIGIN } = {}) => async (url, options) => {
  assert.equal(options.method, 'GET');
  assert(url.startsWith(readOrigin));
  if (url === readOrigin + '/') return new Response(missing ? '<html>Missing public HTML</html>' : currentHome);
  if (url.endsWith('/nyheter/rss.xml')) return missing ? rss([]) : rss([article]);
  if (url.endsWith('/data/news_articles.json')) return json({ records: [article] });
  return new Response(url.endsWith('/sitemap.xml') ? `<urlset><loc>${ORIGIN}/nyheter/${article.slug}</loc></urlset>`
    : missing ? '<html>Unavailable</html>' : `<html><link rel="canonical" href="${canonicalOrigin}/nyheter/${article.slug}">Syntetiskt test &amp; kontroll NewsArticle</html>`,
  { headers: noindex ? { 'x-robots-tag': 'noindex' } : {} });
};
assert((await verify([article], { fetchImpl: htmlFetch() })).production_news_verified);
await assert.rejects(verify([article], { fetchImpl: htmlFetch({ missing: true }) }));
await assert.rejects(verify([article], { fetchImpl: htmlFetch({ noindex: true }) }));
assert.equal((await verify([article], { readOrigin: pagesOrigin, fetchImpl: htmlFetch({ readOrigin: pagesOrigin, noindex: true }) })).verification,
  'canonical-deployment');
await assert.rejects(verify([article], { readOrigin: pagesOrigin, fetchImpl: htmlFetch({ readOrigin: pagesOrigin, canonicalOrigin: pagesOrigin }) }),
  /unexpected canonical URL/);
assert.equal(newsHash([article]).length, 64);
assert(FUNCTION_SOURCE_PATHS.includes('src/spec-qualifications.js'), 'Range qualification is shared by the actual deployed advisor');
assert(FUNCTION_SOURCE_PATHS.includes('src/advisor-redirect.js'), 'Legacy advisor redirect must be included in the deployed functions');
assert(FUNCTION_SOURCE_PATHS.includes('src/advisor-conversation.js') && FUNCTION_SOURCE_PATHS.includes('src/advisor-ask.js'), 'Advisor conversation modules must be included in the deployed functions');

for (const file of ['news.yml', 'news-production-distribution.yml']) {
  const wf = Bun.YAML.parse(await readFile('.github/workflows/' + file, 'utf8'));
  assert.equal(wf.on.pull_request, undefined);
  assert.equal(wf.on.pull_request_target, undefined);
  const eligible = wf.jobs.eligible;
  assert(eligible.if.includes("refs/heads/main"));
  assert.equal(eligible.environment, undefined);
  assert(!JSON.stringify(eligible).includes('secrets.'));
  const worker = wf.jobs.news || wf.jobs.distribute;
  assert.equal(worker.needs, 'eligible');
  if (wf.jobs.news) {
    assert.equal(worker.environment, 'production-news');
    assert(wf.concurrency.group === 'seekev-news-production');
    assert(!JSON.stringify(worker.steps).includes(' run_short_news.py matrix'));
    const collection = worker.steps.find(s => s.name === 'Collect broad international discovery without AI or publication');
    assert(collection.run.includes('--max-items 3 --publisher-lookback 20'));
    const publisher = worker.steps.find(s => s.name === 'Review and publish eligible articles from shared source templates');
    assert(publisher.if.includes("NEWS_PUBLISHER_ARTICLES_ENABLED == 'true'"));
    assert(publisher.run.includes('run_publisher_news.py run'));
    const factFirst = worker.steps.find(s => s.id === 'fact_first_news');
    assert(factFirst.if.includes("NEWS_FACT_FIRST_ENABLED == 'true'"));
    assert(factFirst.run.includes('run_newsroom.py run'),
      'The scheduled fact-first route must retain the bounded broad fallback');
    assert(factFirst.run.includes('"deferred_budget_or_disabled"') && factFirst.run.includes('"duplicate_event_held"'),
      'Broad-route budget and duplicate holds are expected outcomes, not technical failures');
    assert(!factFirst.run.includes('"failed",'), 'Actual provider/accounting failures must stay actionable');
    assert(!publisher.run.includes(' trial'));
    assert(!JSON.stringify(worker.steps).includes('run_publisher_news.py qualify'),
      'A new source must not require an extra paid admission round');
    assert(publisher.run.includes('"quarantined"'), 'Routine rejected drafts must not create owner-facing workflow failures');
  } else {
    const source = JSON.stringify(worker);
    assert(!source.includes('SUPABASE_SERVICE_ROLE_KEY'));
    assert(!source.includes('OPENAI_API_KEY'));
    assert.equal(wf.on.workflow_dispatch.inputs.redeploy_hash.required, false);
    assert.equal(worker.env.NEWS_PRODUCTION_REDEPLOY_HASH, '${{ inputs.redeploy_hash }}');
    const upload = worker.steps.find(s => s.name === 'Upload only to the existing production project');
    assert(upload.run.includes('--project-name=elbilsagenten --branch=main'));
    assert.equal(upload['working-directory'], 'news-deploy');
    const compile = worker.steps.find(s => s.name === 'Compile the isolated package before deployment credentials');
    assert(compile && compile.run.includes('wrangler@4.154.0 pages functions build functions'));
    assert.equal(compile['working-directory'], 'news-deploy');
    assert(!JSON.stringify(compile).includes('secrets.'));
    assert(worker.steps.indexOf(compile) < worker.steps.findIndex(s => s.name === 'Recheck CI, production target and existing advisor budget'));
    assert.equal(worker.steps.find(s => s.run === 'npm install --global bun@1.3.13').if, undefined);
    assert.equal(worker.steps.find(s => s.run === 'bun install --frozen-lockfile').if, undefined,
      'Unchanged snapshots still need parse5 for the GET-only deployment verifier');
    assert(source.includes('production_news_distribution.mjs confirm'));
    const snapshotStep = worker.steps.find(s => s.id === 'snapshot');
    assert.equal(snapshotStep.env.NEWS_PRODUCTION_READ_ORIGIN, '${{ steps.baseline.outputs.read_origin }}');
    assert(!JSON.stringify(snapshotStep).includes('CLOUDFLARE_API_TOKEN'));
    assert(worker.steps.findIndex(s => s.id === 'baseline') < worker.steps.indexOf(snapshotStep));
    const privateVerify = worker.steps.find(s => s.run === 'node scripts/production_news_distribution.mjs verify');
    const publicVerify = worker.steps.find(s => s.run === 'node scripts/production_news_distribution.mjs verify-public');
    assert.equal(privateVerify.env.NEWS_PRODUCTION_READ_ORIGIN, '${{ steps.verified_target.outputs.read_origin }}');
    assert(worker.steps.indexOf(privateVerify) < worker.steps.indexOf(publicVerify));
    assert(source.includes('verify_deployment.mjs https://elbilsagenten.se --production'));
    const sitemap = worker.steps.find(s => s.name === 'Prepare approved sitemap from the current published snapshot');
    assert(sitemap?.run.includes('generate_sitemap.py'));
    assert.equal(sitemap.if, undefined, 'An unchanged site still needs the current approved verification artifact');
    assert.equal(worker.steps.find(s => s.uses === 'actions/setup-python@v5').if, undefined);
    assert(worker.steps.indexOf(sitemap) < worker.steps.findIndex(s => s.name === 'Verify site, HTTPS, catalog and advisor readiness using GET only'));
  }
}
console.log(JSON.stringify({ news_automation_guards: 'passed', network_calls: 0, paid_calls: 0, publications: 0 }));
