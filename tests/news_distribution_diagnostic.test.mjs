import test from 'node:test';
import assert from 'node:assert/strict';
import { classifyDistributionCheck as explain } from '../scripts/news_distribution_diagnostic.mjs';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
test('classifies only locally generated error text and never reproduces provider data', () => {
  assert.equal(explain(new Error('Cloudflare API returned HTTP 403. Check account, project and permissions.')), 'cloudflare_http_403');
  assert.equal(explain(new Error('GitHub API could not be reached.')), 'github_unreachable');
  assert.equal(explain(new Error('Successful main-branch CI for this exact commit is required before upload.')), 'missing_exact_ci');
  assert.equal(explain(new Error('Cloudflare API returned HTTP 403. Check account, project and permissions. example-private-tail')), 'unclassified');
  assert.equal(explain({name:'AssertionError',message:'unexpected configuration value'}), 'target_check_failed');
  assert.equal(explain(null),'unclassified');
});

test('both actual check commands stop before upload and report only the failed provider and HTTP status', () => {
  const sha='e'.repeat(40), repo='robertbajo-png/swedish-ev-advisor';
  const setup = `globalThis.fetch = async (url,options={}) => {
    if ((options.method ?? 'GET') !== 'GET') throw Error('Unexpected write');
    const path=new URL(url).pathname;
    if(path.endsWith('/actions/workflows/ci.yml/runs')) return Response.json({workflow_runs:[{
      head_sha:'${sha}',head_branch:'main',event:'push',status:'completed',conclusion:'success',head_repository:{full_name:'${repo}'}
    }]});
    if(path.endsWith('/git/ref/heads/main')) return Response.json({object:{sha:'${sha}'}});
    if(new URL(url).hostname==='api.cloudflare.com' && path.includes('/pages/projects/')) {
      return new Response('example-private-provider-body',{status:403});
    }
    throw Error('Unexpected test request');
  };`;
  for (const file of ['news_distribution.mjs','production_news_distribution.mjs']) {
    const script=fileURLToPath(new URL('../scripts/'+file,import.meta.url));
    const result=spawnSync(process.execPath,['--import','data:text/javascript,'+encodeURIComponent(setup),script,'check'],{
      encoding:'utf8',timeout:30_000,
      env:{SystemRoot:process.env.SystemRoot ?? '',DEPLOY_SHA:sha,GITHUB_REPOSITORY:repo,GITHUB_REF:'refs/heads/main',
        CLOUDFLARE_ACCOUNT_ID:'e52a9db99ad554c58db919e0c8296e81',CLOUDFLARE_API_TOKEN:'fake-test-value',GH_TOKEN:'fake-test-value'}
    });
    assert.equal(result.status,1,result.error?.message);
    assert.equal(result.stderr.trim(),'Distribution check: cloudflare_http_403');
    assert.equal(result.stdout.trim(),'');
  }
});
