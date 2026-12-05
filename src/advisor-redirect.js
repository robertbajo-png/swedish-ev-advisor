export function legacyAdvisorRedirect(path, search = '') {
  return /^\/radgivare\/?$/.test(path) ? '/' + search : null;
}
