# Mobile hero presentation correction — 2026-11-28

Baseline: `84f77e1a5fe2cf3a6ecbf7520add513cdadabb2b` (`20261128-perf2`).
Static shell release: `20261128-lcp3`.

## Evidence and decision

The preceding PageSpeed mobile observation (`rq6gqhkmjstw8sj76ggdrk`) reported
LCP 4.6 s and about 2.04 s element-render delay. A fresh Chrome trace showed the
hero's image decode taking about 4.7 ms, followed by GPU tasks lasting about
279, 76 and 101 ms while the main renderer was largely idle before first paint.
Changing async decoding and removing application scripts did not meaningfully
resolve the controlled delay. Software graphics reproduced a much larger
presentation gap; removing initial shadows and backdrop filters reduced it.

The correction removes only mobile public-header/hero decorative box shadows
and search/advisor backdrop filters. It retains the exact original image bytes,
AVIF/WebP sources, width selection, display box, rounded corners, borders, text,
desktop styling, eager/high-priority loading and keyboard focus. It does not
temporarily hide the hero or defer cosmetic work to game the measurement.

The worker and pending bridge use the matching new public shell marker. Only
that marker changes in the bridge; no queue, retry, timing, submission or
financial implementation changes. Existing public and work CSS/JS bundles are
byte-identical to the baseline. No Supabase/DNS/hosting change is required.

## Verification approach

`tests/hero-lcp-browser.cjs` uses shipped HTML/CSS/images and a loopback synthetic
gateway. It checks 390/412/767px mobile, 768/1280px desktop, keyboard focus,
rounded framing, reserved height, one responsive image request, and actual hero
LCP presentation while main app/API responses are held. It asserts zero writes.
The mobile-shadow assertion failed against the baseline and passes with the fix.
The workflow now runs this test on Linux as well.

Other checks cover the general suite, visitor/worker/subworker/admin startup,
commercial pricing, offline shell upgrade, retained pending orders after expiry
and logout, exactly-once replay, recovery, identity-card validation, server-clock
and atomic numbering, express delivery and catalogue photo navigation.

Performance trials use cold browser processes with fixed mobile viewport,
software graphics, CPU 4x and 150 ms / 1.6 Mbps network shaping. Compare the same
full page before/after with the same image and synthetic data; do not interpret
these local numbers as a prediction of a particular Cuban mobile connection.

The final isolated, alternating run recorded all three baseline trials as
1,976 / 1,788 / 1,860 ms and all three corrected trials as 1,236 / 1,172 / 1,172 ms.
Median LCP decreased from 1,860 to 1,172 ms (37%); median response-end-to-LCP delay
decreased from 1,087 to 406 ms. Every trial kept the same 372 by 220 CSS-pixel
image box and responsive 720px AVIF source. These are native local LCP timings,
not PageSpeed's simulated timings or 28-day field data.

Local verification passed: 937 general tests; 11 presentation/startup tests;
visitor/gestor/subgestor/admin catalogue and own pricing; actual cached worker
upgrade, exactly-once offline replay and expiry/logout ownership preservation;
latest-receipt recovery at 390/1280px; identity-card validation; server-clock and
atomic numbering; express charge/confirmation/lost receipt; catalogue Back,
Forward, close, reload and category restoration at 390/1280px. Reproducible
JS/CSS build checks and whitespace validation also passed. Direct diff checks
confirmed commercial JS, compiled bundles, CSS bundles and Supabase unchanged;
the pending bridge differs only in its public shell-version literal.

Independent read-only review found no Critical or Important issues. Its minor
legacy-selector concern was resolved with `:not(:focus)` before publication;
the reviewer confirmed no remaining issues. The final hero browser tests passed
again after that compatibility adjustment.

## Release gates and limits

Publish only after functional checks, an independent code review and identical
local/remote Git-tree verification. Then require successful GitHub workflows,
HTTP byte comparison and a fresh live performance observation. The rolling
28-day CrUX report includes earlier releases and cannot be reset by deployment.
This patch does not claim to fix hosting cache/security-header policy, all JS
costs, or every source of latency on real mobile networks.

Rollback: revert this static release normally and deploy the matching worker
and bridge together. Never restore/delete orders or alter commercial data.
