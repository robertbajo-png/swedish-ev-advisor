import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { appendFile, cp, mkdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { checkDistributionCi } from './news_distribution.mjs';
import { cloudflareResult, commitConfig, readApi } from './pages_preview.mjs';
import { fetchPublishedNews, newsHash, normalizeNews } from './sync_news_snapshot.mjs';
import { atomicJson } from './sync_public_catalog.mjs';
import { PUBLIC_CONTENT_VERSION } from '../src/public-content-version.js';

export const PROJECT = 'elbilsagenten';
export const ORIGIN = 'https://elbilsagenten.se';
const ACCOUNT = 'e52a9db99ad554c58db919e0c8296e81';
const BUDGET_ID = '206ce4df-f219-4d67-be24-e4b56f52a6be';
export const FUNCTION_SOURCE_PATHS = ['functions', 'src/advisor-matching.js', 'src/price-evidence.js',
  'src/vehicle-names.js', 'src/spec-qualifications.js', 'src/advisor-redirect.js',
  'src/advisor-conversation.js', 'src/advisor-ask.js'];

export function functionSourceFiles(sha) {
  const files = execFileSync('git', ['ls-tree','-r','--name-only',sha,'--',...FUNCTION_SOURCE_PATHS],
    { encoding: 'utf8', windowsHide: true }).trim().split('\n');
  assert(FUNCTION_SOURCE_PATHS.filter(file => file !== 'functions').every(file => files.includes(file)), 'Required shared function module missing');
  assert(files.every(file => /^(?:functions\/.*\.(?:js|mjs)|src\/[\w-]+\.js)$/.test(file)), 'Unexpected function source');
  return files;
}
const REPO = 'robertbajo-png/swedish-ev-advisor';

export function configuration(env) {
  const config = commitConfig(env);
  assert.equal(config.repo, REPO, 'Unexpected production repository');
  assert.equal(env.GITHUB_REF, 'refs/heads/main', 'Production news requires main');
  assert.equal(env.CLOUDFLARE_ACCOUNT_ID, ACCOUNT, 'Unexpected production account');
  assert(env.CLOUDFLARE_API_TOKEN?.trim(), 'Missing existing Pages credential');
  return { ...config, account: ACCOUNT, token: env.CLOUDFLARE_API_TOKEN };
}

function assertProductionRead(response, pathname) {
  const challenge = response.headers.get('cf-mitigated') === 'challenge';
  if (response.ok && !challenge) return;
  const ray = /^[a-f0-9]{16}(?:-[a-z]{3})?$/i.test(response.headers.get('cf-ray') || '')
    ? response.headers.get('cf-ray') : 'unknown';
  assert.fail('Production news GET failed: HTTP ' + response.status + ' path=' + pathname
    + ' challenge=' + challenge + ' ray=' + ray + ' at=' + new Date().toISOString());
}

async function get(base, pathname, fetchImpl) {
  const response = await fetchImpl(base + pathname, { method: 'GET', redirect: 'error', signal: AbortSignal.timeout(20000) });
  assertProductionRead(response, pathname);
  return { response, body: await response.text() };
}

async function currentRss(rows, fetchImpl, readOrigin) {
  const response = await fetchImpl(readOrigin + '/nyheter/rss.xml', {
    method: 'GET', redirect: 'error', signal: AbortSignal.timeout(20000) });
  if (response.status === 404 && response.headers.get('cf-mitigated') !== 'challenge') return false;
  assertProductionRead(response, '/nyheter/rss.xml');
  if (!/application\/rss\+xml/i.test(response.headers.get('content-type') || '')) return false;
  const body = await response.text();
  // The build's XML is tested with ElementTree; this detects legacy SPA/cache replies
  // and missing current links, not a substitute for source or editorial validation.
  return body.startsWith('<?xml ') && body.includes('<rss ') && body.includes('<channel>') &&
    body.includes(ORIGIN + '/nyheter/rss.xml') && [...rows]
      .sort((a, b) => Date.parse(b.published_at) - Date.parse(a.published_at)).slice(0, 50)
      .every(row => body.includes(ORIGIN + '/nyheter/' + row.slug + '/'));
}

export async function snapshot(config, { fetchImpl = fetch, readOrigin = ORIGIN } = {}) {
  const records = await fetchPublishedNews({ ...config, fetchImpl });
  const confirmation = await fetchPublishedNews({ ...config, fetchImpl });
  const hash = newsHash(records);
  assert.equal(hash, newsHash(confirmation), 'Published news changed during export');
  const current = JSON.parse((await get(readOrigin, '/data/news_articles.json', fetchImpl)).body);
  assert(records.length > 0 || current.records.length === 0, 'Refusing to erase production news');
  const rss_update_required = !await currentRss(records, fetchImpl, readOrigin);
  const home = (await get(readOrigin, '/', fetchImpl)).body;
  const public_content_update_required = !home.includes(`<meta name="public-content-version" content="${PUBLIC_CONTENT_VERSION}"`);
  return { records, snapshot_hash: hash, rss_update_required, public_content_update_required,
    upload_required: hash !== newsHash(current.records) || rss_update_required || public_content_update_required };
}

export function authorizeProductionRedeploy(plan, env = {}) {
  const requested = env.NEWS_PRODUCTION_REDEPLOY_HASH || '';
  if (!requested) return plan;
  assert(env.GITHUB_EVENT_NAME === 'workflow_dispatch' && env.GITHUB_REF === 'refs/heads/main',
    'An unchanged redeployment requires a manual dispatch on main');
  assert(/^[a-f0-9]{64}$/.test(requested), 'Use the exact published snapshot SHA-256');
  assert(plan.records.length > 0 && plan.snapshot_hash === requested && newsHash(plan.records) === requested,
    'The published snapshot differs from the requested SHA-256');
  assert.equal(plan.upload_required, false, 'Run normal distribution when production content differs');
  return { ...plan, unchanged_redeploy: true, upload_required: true };
}

export function productionDeliveryDiagnostic(error, mode, uploadRequired) {
  const stage = mode === 'resolve-after-upload'
    ? uploadRequired === 'true' ? 'Upload command completed. Production version unconfirmed. '
      : 'Checking production version after upload decision. '
    : mode === 'verify-public' ? 'Public domain unverified. '
    : mode === 'verify' ? 'Deployment content unverified. '
    : mode === 'resolve' || mode === 'check' ? 'Before upload. ' : '';
  if (error.provider === 'Cloudflare' && Number.isInteger(error.httpStatus) && error.httpStatus >= 400 && error.httpStatus <= 599) {
    return stage + `Cloudflare API returned HTTP ${error.httpStatus}.`;
  }
  return stage + (error.name === 'AssertionError' ? error.message : 'Production news delivery failed; credentials and provider bodies suppressed');
}

function deploymentOrigin(value) {
  assert(/^https:\/\/[a-f0-9]{8,64}\.elbilsagenten\.pages\.dev\/?$/.test(value || ''),
    'Expected the deployment-specific URL for the existing Pages project');
  return new URL(value).origin;
}

export async function checkTarget(config, { fetchImpl = fetch, resolveDeployment = false, expectedUpload = null } = {}) {
  await checkDistributionCi(config, { fetchImpl });
  const project = cloudflareResult(await readApi(`https://api.cloudflare.com/client/v4/accounts/${ACCOUNT}/pages/projects/${PROJECT}`,
    config.token, 'Cloudflare', fetchImpl));
  assert.equal(project.name, PROJECT);
  assert.equal(project.production_branch, 'main');
  const prod = project.deployment_configs?.production;
  assert.equal(prod?.d1_databases?.AI_BUDGET_DB?.id, BUDGET_ID, 'Production budget binding changed');
  assert.equal(prod?.env_vars?.AI_ENABLED?.value, 'true', 'Advisor configuration changed');
  assert.equal(prod?.env_vars?.OPENAI_MODEL?.value, 'gpt-5.4-mini', 'Advisor model changed');
  assert.equal(prod?.env_vars?.VEHICLE_DATA_MODE?.value, 'snapshot', 'Catalog mode changed');
  const target = { project: PROJECT, branch: 'main', sha: config.sha, budget_binding_preserved: true };
  if (!resolveDeployment) return target;
  const deployment = project.canonical_deployment;
  const metadata = deployment?.deployment_trigger?.metadata;
  assert(deployment?.project_name === PROJECT && deployment.environment === 'production' &&
    deployment.latest_stage?.status === 'success' && metadata?.branch === 'main',
  'Canonical deployment must be a successful production deployment for main');
  assert(/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/.test(deployment.id || '') && /^[a-f0-9]{40}$/.test(metadata.commit_hash || ''),
    'Canonical deployment ID or source revision is missing');
  if (expectedUpload) {
    assert(deployment.id !== expectedUpload.baseline && metadata.commit_hash === config.sha &&
      metadata.commit_message === expectedUpload.message, 'Production does not match the authorized upload');
  }
  return { ...target, deployment: deployment.id, revision: metadata.commit_hash, read_origin: deploymentOrigin(deployment.url) };
}

export async function verify(expected, { fetchImpl = fetch, readOrigin = ORIGIN } = {}) {
  const rows = normalizeNews(expected);
  const home = (await get(readOrigin, '/', fetchImpl)).body;
  assert(home.includes(`<meta name="public-content-version" content="${PUBLIC_CONTENT_VERSION}"`) && home.includes('id="public-page-data"') && home.includes('<h1'),
    'Reviewed public HTML content was not deployed');
  const exported = JSON.parse((await get(readOrigin, '/data/news_articles.json', fetchImpl)).body);
  assert.equal(newsHash(exported.records), newsHash(rows), 'Production news snapshot mismatch');
  const sitemap = await get(readOrigin, '/sitemap.xml', fetchImpl);
  assert(rows.every(r => sitemap.body.includes(ORIGIN + '/nyheter/' + r.slug)), 'Article missing from production sitemap');
  const escape = s => s.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;');
  for (const row of rows) {
    const page = await get(readOrigin, '/nyheter/' + row.slug + '/', fetchImpl);
    if (readOrigin === ORIGIN) {
      assert(!/noindex/i.test(page.response.headers.get('x-robots-tag') || ''), 'Public article is noindex');
    }
    const canonical = page.body.match(/<link\b[^>]*\brel="canonical"[^>]*\bhref="([^"]+)"/i)?.[1];
    assert.equal(canonical?.replace(/\/$/, ''), ORIGIN + '/nyheter/' + row.slug, 'Article has an unexpected canonical URL');
    assert(page.body.includes(escape(row.title)) && page.body.includes('NewsArticle'), 'Article HTML missing');
  }
  assert(await currentRss(rows, fetchImpl, readOrigin), 'Production RSS missing or stale');
  return { production_news_verified: true, verification: readOrigin === ORIGIN ? 'public-domain' : 'canonical-deployment',
    articles: rows.length, paid_calls: 0, publications: 0 };
}

export async function packageBuild(sha, expectedHash) {
  const git = (...args) => execFileSync('git', args, { encoding: 'utf8', windowsHide: true });
  assert.equal(git('rev-parse', 'HEAD').trim(), sha, 'Package must use the reviewed commit');
  assert.equal(git('diff', '--name-only', sha, '--', 'src', 'functions', 'wrangler.production.toml').trim(), '', 'Application source changed');
  assert.equal(newsHash(JSON.parse(await readFile('dist/data/news_articles.json')).records), expectedHash);
  const catalog = JSON.parse(await readFile('dist/data/public_ev_variants.json'));
  const canonical = JSON.parse(git('show', `${sha}:public/data/public_ev_variants.json`));
  assert.deepEqual(catalog, canonical, 'A news deployment must not change the vehicle catalog');
  const stage = path.resolve('news-deploy');
  await mkdir(stage); // A reused or partial package is never accepted.
  const files = functionSourceFiles(sha);
  for (const file of files) {
    assert(/^(?:functions\/.*\.(?:js|mjs)|src\/[\w-]+\.js)$/.test(file), 'Unexpected function source');
    await mkdir(path.dirname(path.join(stage, file)), { recursive: true });
    await writeFile(path.join(stage, file), git('show', `${sha}:${file}`));
  }
  const wrangler = git('show', `${sha}:wrangler.production.toml`);
  assert(wrangler.includes(`name = "${PROJECT}"`) && wrangler.includes(BUDGET_ID), 'Wrong Wrangler production configuration');
  await writeFile(path.join(stage, 'wrangler.toml'), wrangler);
  await writeFile(path.join(stage, 'package.json'), '{"type":"module"}\n');
  await cp('dist', path.join(stage, 'dist'), { recursive: true, errorOnExist: true, force: false });
  return { package: 'news-deploy', catalog_unchanged: true, secrets_copied: 0 };
}

async function main() {
  const mode = process.argv[2];
  let result;
  if (mode === 'snapshot' || mode === 'confirm') {
    result = authorizeProductionRedeploy(
      await snapshot({ url: process.env.SUPABASE_URL, key: process.env.SUPABASE_ANON_KEY },
        { readOrigin: deploymentOrigin(process.env.NEWS_PRODUCTION_READ_ORIGIN) }), process.env);
    if (mode === 'confirm') assert.equal(result.snapshot_hash, process.env.NEWS_SNAPSHOT_HASH, 'News changed after build');
    else {
      await atomicJson('public/data/news_articles.json', { generated_at: new Date().toISOString(), records: result.records });
      if (process.env.GITHUB_OUTPUT) await appendFile(process.env.GITHUB_OUTPUT,
        `upload_required=${result.upload_required}\nsnapshot_hash=${result.snapshot_hash}\n`);
    }
    result = { ...result, records: undefined };
  } else if (mode === 'resolve' || mode === 'check' || mode === 'resolve-after-upload') {
    const baseline = process.env.NEWS_PRODUCTION_BASELINE_DEPLOYMENT;
    let expectedUpload = null;
    if (mode === 'resolve-after-upload') {
      const { NEWS_PRODUCTION_UPLOAD_REQUIRED: upload, NEWS_SNAPSHOT_HASH: hash, GITHUB_RUN_ID: run, GITHUB_RUN_ATTEMPT: attempt } = process.env;
      assert(upload === 'true' || upload === 'false', 'Missing production upload decision');
      if (upload === 'true') {
        assert(baseline && /^[a-f0-9]{64}$/.test(hash || '') && /^\d+$/.test(run || '') && /^\d+$/.test(attempt || ''),
          'Missing exact upload identity');
        expectedUpload = { baseline, message: `production-news:${hash}:${run}:${attempt}` };
      }
    }
    result = await checkTarget(configuration(process.env), { resolveDeployment: true, expectedUpload });
    if (mode !== 'resolve' && !expectedUpload) assert.equal(result.deployment, baseline, 'Production moved since the initial read');
    if (mode !== 'check' && process.env.GITHUB_OUTPUT) await appendFile(process.env.GITHUB_OUTPUT,
      'read_origin=' + result.read_origin + '\ndeployment=' + result.deployment + '\n');
  }
  else if (mode === 'package') result = await packageBuild(process.env.DEPLOY_SHA, process.env.NEWS_SNAPSHOT_HASH);
  else if (mode === 'verify' || mode === 'verify-public') {
    const readOrigin = mode === 'verify-public' ? ORIGIN : deploymentOrigin(process.env.NEWS_PRODUCTION_READ_ORIGIN);
    result = await verify(JSON.parse(await readFile('public/data/news_articles.json')).records, { readOrigin });
  } else throw Error('Use resolve|snapshot|confirm|check|package|resolve-after-upload|verify|verify-public');
  console.log(JSON.stringify(result));
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main().catch(error => {
    console.error(productionDeliveryDiagnostic(error, process.argv[2], process.env.NEWS_PRODUCTION_UPLOAD_REQUIRED));
    process.exitCode = 1;
  });
}
