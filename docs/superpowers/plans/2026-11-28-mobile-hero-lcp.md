# Mobile hero LCP implementation plan

> **For agentic workers:** Use executing-plans for inline execution. The user has
> requested implementation and publication, not another planning handoff.

**Goal:** Reduce the hero's post-download presentation delay without changing
orders, prices, commissions, authentication or the hero's content/quality.

**Architecture:** Preserve the existing responsive image and reserved geometry.
Use named, mobile-only critical CSS selectors to remove expensive initial
backdrop filters and decorative shadows. Version the existing public cache and
bridge together, without modifying queue behavior.

**Tech stack:** Static HTML/CSS, existing service worker, Node and Playwright.

**Spec:** User's 2026-11-28 request and `docs/mobile-hero-lcp-release.md`.

## Global constraints

- No Docker, Supabase changes, real test orders, DNS/hosting changes or credentials.
- No price, commission, order submission, authentication or referral changes.
- Preserve local drafts in other worktrees; start from published `84f77e1a`.
- Keep photo sources, dimensions, eager/high priority loading, round framing,
  accessible focus, text and desktop decorative treatment unchanged.

### Task 1: Isolate and correct mobile compositing

**Files:** `index.html`, `tests/hero-lcp-browser.cjs`.
**Interface:** Existing `.pth-home-hero` picture; new semantic presentation-only
classes `.pth-public-header`, `.pth-home-search`, `.pth-home-intro`,
`.pth-home-photo-frame`, `.pth-home-advisor`, `.pth-home-cta`.

- [x] Compare fresh traces and single-variable experiments: download/decode,
  main thread, GPU, filters, shadows and clipping. Reject changing decoding or
  reducing resolution without evidence.
- [x] Add browser checks for mobile effects, unchanged geometry and photo,
  desktop preservation, keyboard focus and painting with app/API held.
- [x] Run `node --test tests/hero-lcp-browser.cjs` before correction; confirm
  failure on the mobile shadow, not a harness failure.
- [x] Add mobile-only `box-shadow:none` and `backdrop-filter:none` to those
  semantic selectors; exclude the focused CTA using legacy-compatible `:focus`.
  No global reset or hidden content.
- [x] Run the same browser tests; expect 3 passing checks at five viewport widths.
- [x] Repeat cold A/B trials with CPU/network/graphics fixed and no concurrent
  browser tests. Preserve every result, median and range, not just the best.

### Task 2: Verify and release a coherent static shell

**Files:** `service-worker.js`, `js/pending-checkout-storefront.js`, `index.html`,
cache-version expectations in three existing tests, checkout CI workflow,
`docs/mobile-hero-lcp-release.md`.
**Interface:** Existing shell version and resource references, now
`pth-public-static-2026-11-28-lcp3`; no new client/server API.

- [x] Change only the shell marker and bridge query version, keeping all other
  resource versions and queue logic identical.
- [x] Run `node scripts/build-js.cjs --check`,
  `node scripts/build-support-css.cjs --check`, and
  `node --test tests/*.test.mjs tests/*.test.cjs`.
- [x] Run presentation, startup, actual worker offline upgrade/expiry/logout,
  recovery, CI, server-clock, atomic-numbering, photo-navigation and express tests.
- [x] Independently review the diff read-only; resolve Critical/Important issues.
- [ ] Commit verified files. Create the identical Git tree through the connected
  GitHub API; update `main` only with expected parent SHA and without force.
- [ ] Wait for Pages and regression workflows, compare published assets byte for
  byte, check the live mobile hero, and obtain a fresh PageSpeed observation.
- [ ] Report laboratory variation separately from rolling 28-day CrUX data.
