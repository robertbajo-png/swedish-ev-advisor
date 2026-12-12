# GA4 – Elbilsagenten
Measurement ID: G-9TBHP11VXD. Separate owner-approved implementation (agent-ops #12).
 
## Before activation
- In GA4 Admin > Data Streams > Elbilsagenten, turn off Enhanced measurement (in particular history-based pageviews, site search, outbound clicks and forms). The app's shared links may contain question text. Google explicitly notes that history-based pageviews are independent of send_page_view:false: https://developers.google.com/analytics/devguides/collection/ga4/views .
- Confirm the Google tag has only the intended GA4 destination; no GTM/other tag duplication, ad destinations, Google Signals or advertising personalization. Review GA4 data redaction: redact the advisor URL parameters (including fraga, krav) and email addresses as an additional safeguard. Do not rely on redaction alone.
- Review privacy disclosures, controller/processor terms, transfer safeguards and retention (recommended shortest available event-data retention for this purpose). Consent choice expires after 180 days; Google Analytics cookies use a 180-day non-renewing lifetime in this implementation.
- Opt in at build time with VITE_GA4_ENABLED=1 only for the approved production build after these checks. Default builds and non-production hosts remain untracked. Do not activate production or merge before explicit owner approval.
 
## Measurement definitions
- page_view: one per changed validated public path, only while analytics consent is granted. Manually supplied sanitized page_location/page_referrer and generic page_title; no user queries, fragments, raw referrers, AI answers, user IDs or arbitrary parameters.
- ai_search_started/completed/fallback/error and ai_compare_started/completed/fallback/error: once per logical API interaction with consent, completion only if the API result mode is openai. source is manual, retry, or shared_link. Local deterministic results and locally restored shared results aren't AI completions. A second upstream AI answer-writing request can make D1 budget reservations greater than GA4 logical completions. GA4 counts consenting users only; reconcile definitions, not raw equality.
- Existing internal/QA activity needs separate identification in GA4 using appropriate admin-side internal-traffic settings or a separate test property; mock network tests do not send real GA4 traffic.
 
## Release QA (no live measurement until approved)
1. Run node --test tests/analytics-consent.test.mjs; verify normal full CI. Build with VITE_GA4_ENABLED=1 and check bundle limits and responsive layout with banner.
2. On an isolated browser/test environment mock Google-tag network requests: assert none before consent/after rejection, one tag on grant, exact pageview counts across navigation/reload/back, one AI completion per logical AI result, no events from local results, no extra paid AI calls, immediate withdrawal and persistent choice.
3. Before public activation, verify tag configuration and actual outgoing request payloads in a controlled browser: no raw fraga, other query values, prompts, answers, or unredacted referrer URLs in any GA4 hit, including automatic session/engagement events; no duplicated history pageviews. Test consent and withdrawal on mobile and desktop. If any failure, keep feature disabled.
4. After owner-approved production activation, verify the real GA4 Realtime/DebugView event flow using designated test traffic; confirm access via Windsor.ai separately. Record exact deployment revision and time. No new costs, credentials, permissions or production publication authorized by this draft alone.
 
Official references: https://developers.google.com/tag-platform/security/concepts/consent-mode and https://developers.google.com/tag-platform/security/guides/privacy .
