/** Return a closed vocabulary. Provider bodies, URLs and stack traces stay private. */
export function classifyDistributionCheck(error) {
  const message = error?.message;
  if (typeof message !== 'string') return 'unclassified';
  const http = /^(GitHub|Cloudflare) API returned HTTP ([1-5][0-9][0-9])\. Check account, project and permissions\.$/.exec(message);
  if (http) return http[1].toLowerCase() + '_http_' + http[2];
  const transport = /^(GitHub|Cloudflare) API (could not be reached|did not return valid JSON)\.$/.exec(message);
  if (transport) return transport[1].toLowerCase() + (transport[2] === 'could not be reached' ? '_unreachable' : '_invalid_json');
  const codes = new Map([
    ['Cloudflare API rejected the request.', 'cloudflare_rejected'],
    ['Successful main-branch CI for this exact commit is required before upload.', 'missing_exact_ci'],
    ['A newer main commit exists; do not deploy an older worker', 'main_moved'],
    ['Production budget binding changed', 'budget_binding_mismatch'],
    ['Advisor model changed', 'advisor_model_mismatch'],
    ['Advisor configuration changed', 'advisor_configuration_mismatch'],
    ['Catalog mode changed', 'catalog_mode_mismatch'],
    ['News preview must be distinct from the production branch', 'preview_target_mismatch'],
    ['An exact DEPLOY_SHA is required.', 'deploy_sha_invalid'],
    ['A valid GITHUB_REPOSITORY is required.', 'repository_invalid'],
  ]);
  return codes.get(message) ?? (error?.name === 'AssertionError' ? 'target_check_failed' : 'unclassified');
}
