# PageSpeed follow-through — 2026-11-28

Baseline: `646e722f1e9c57e9cf8e42ca8d33d2bff535b096`.
Static release: `20261128-perf2`.

## Scope and invariants

User approved the PageSpeed follow-up and publication without affecting orders,
prices or commissions. This release does not deploy Supabase, change SQL,
credentials, session rules, business calculations, order submission, DNS or hosting.
Other local worktrees and pending drafts remain untouched.

## Changes

- Anonymous initial catalogue selects every current commercial/image/PDF/SEO
  field but defers rich HTML descriptions to the existing scoped loader. All
  authenticated roles retain `*` and the same server role projection. A schema
  marker refreshes old catalogue copies once; no stale-price shortcut is added.
- Original work styles move to an on-demand bundle, awaited before revealing a
  verified work view. Setup generation/account/token guards reject late results;
  the existing optional-tools retry also retries work CSS. Offline precaching
  retains both public and work styles and rejects incomplete copies.
- Only three additional async read-only functions are deferred with the existing
  AST build: product reviews, payout-request display and rescue-mission display.
  Their original bodies, names and signatures are preserved. Clipboard, ambient
  click-event and financial/send actions remain in core.
- Product detail links identify their product for assistive technology. The
  WhatsApp pulse uses transform instead of animated shadows and respects reduced
  motion. `llms.txt` has explicit Markdown links.
- Added verified content-addressed AVIF/WebP variants for the historical product
  image used by a homepage opinion. Original photos/download URLs stay unchanged.
- Opt-in local diagnostics observe CLS sessions, worst observed interaction
  duration (not official INP) and long tasks. No network, persistence, targets,
  account identifiers, event names or customer content are retained. Unsupported
  metrics report unavailable, not zero. No new production telemetry is enabled.
- Main HTML, compatibility offline reader, bridge and worker asset versions agree.
  Only the bridge's public shell version changes; its queue/send code is untouched.

## Read-only live gateway compatibility

The actual deployed gateway accepted the exact Unicode-containing public
projection (`tamaño_envio`) with HTTP 200. Full and thin queries each returned 508
products. Product names, prices, public commissions, availability, flexible-price
flags, shipping sizes/rates, warranties, suppliers and extra image fields matched
for every ID. Rich descriptions were absent only from the thin projection.

JSON response bodies measured 920,937 versus 348,979 bytes. Locally recompressing
the bodies with the same gzip implementation gives 182,191 versus 48,832 bytes;
these are comparative gzip estimates, not a claimed browser transfer measurement.

Public support CSS gzip estimate: 8,564 to 3,216 bytes. The work stylesheet remains
available to workers and offline preparation. No declarations are deleted.

## Verification

Run from the release worktree, with the existing dependencies and Chromium:

```
node scripts/build-js.cjs --check
node scripts/build-support-css.cjs --check
node --test tests/*.test.mjs tests/*.test.cjs
node --test tests/pagespeed-followthrough-browser.cjs tests/startup-layout-browser.cjs tests/optional-private-styles-browser.cjs
node tests/startup-browser.cjs
node tests/catalogue-photo-navigation-browser.cjs
node tests/deferred-core-tools-browser.cjs
node tests/checkout-crm-cache-browser.cjs
node tests/offline-normal-worker-browser.cjs
node tests/checkout-recovery-latest-browser.cjs
PTH_EXPRESS_SHIPPING=1 node tests/checkout-recovery-latest-browser.cjs
node tests/checkout-ci-browser.cjs
node tests/checkout-server-clock-browser.cjs
node tests/checkout-atomic-numbering-browser.cjs
node tests/product-images-browser.cjs
node tests/internal-assets-browser.cjs
python3 -m unittest discover -s scripts -p 'test_*.py'
```

Browser fixtures use synthetic loopback data, not live orders. Review additionally
compared all visible computed styles before/after the work-style split, and tested
late CSS completion after session/setup invalidation. Existing function-body
comparison changes only setupSession presentation, loadProducts projection and
renderCatalogProducts accessible naming; checkout and financial bodies are unchanged.

## Explicit limits

GitHub Pages still supplies ten-minute HTTP cache headers and lacks the security
headers identified by the audit. A static `_headers` file would not activate them
there. A configurable CDN/hosting policy needs a separate infrastructure decision;
no DNS changes or untested CSP/COOP/Trusted Types enforcement are smuggled into
this release. No sensitive API response is put in shared cache.

The existing responsive high-density hero and full Tailwind utilities are retained:
forcing a lower-resolution photo or removing rules only unused during one homepage
trace could harm quality or private/checkout screens. Remaining audit opportunities
are not declared fixed by this release.

The preceding report's 28-day CrUX data is not a current-release measurement. Local
CLS/startup checks do not establish field LCP/INP or guarantee a future pass.
Publication requires successful GitHub workflows, byte comparison of public
responses and a fresh PageSpeed observation; a git push alone is not verification.

Rollback is a normal revert of this release commit and re-publication of matching
static assets, never a force push or modification of commercial data.
