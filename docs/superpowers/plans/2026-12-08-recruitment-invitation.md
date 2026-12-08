# Recruitment invitation repair

**Goal:** Keep the principal gestor's invitation when an applicant browses before registering. Never silently submit an independent application if an invitation cannot be checked.

**Scope:** Recruitment only. No sales attribution, commissions, prices, passwords, automatic approvals, or changes to existing active accounts.

## Implementation checklist

- [x] Add `tests/recruitment-invitation-browser.cjs`: run the real landing, short-link resolver, registration UI and protected gateway against synthetic data. First observe failure after “Explorar catálogo completo”.
- [x] Add `js/gestor-invitation.js`, loaded before registration steps on both entry pages. Capture the explicit `invitado_por` UUID in page memory and best-effort storage; carry it on same-origin navigation links. Expose `current()`, `carry(document)` and `verify(client)`. Invalid or unavailable principals must throw instead of returning an independent context.
- [x] Integrate in `gestores.html`, `index.html`, `js/gestor-registration-steps.js` and `js/storefront.js`. Show the verified invitation, use its UUID for `parent_id` and `pendiente_subgestor`, and keep recruitment separate from `PTHAffiliate` and sales points. Public product/category navigation carries the invitation independently through `js/seo-affiliate-navigation.js`; private detail history also retains it, without altering share URLs.
- [x] Cover fresh browsers, catalog browsing, products, reload, blocked storage, invalid/inactive principal, request errors and changing inviter. Capture real outgoing registration payloads; prohibit production requests.
- [x] Build JS, update changed asset URLs and worker readiness together, run unit and native-browser regression checks. Review the complete diff independently before publication.
- [x] Correct only identified pending, parentless applications with no sales or children. Leave them pending for their principal; do not fabricate an account for an absent phone.
- [ ] Publish with a checked remote-main lease, verify live bytes and deployment, report any unresolved identity explicitly.

**Verification:** `node --test tests/recruitment-invitation-browser.cjs`, `node --test tests/*.test.mjs tests/*.test.cjs`, `node scripts/build-js.cjs --check`, existing checkout/commission browser regressions. No Docker and no real test orders or registrations.

**Pre-publication results:** 946 unit/database-regression tests and 13 recruitment browser tests passed. Existing WhatsApp application, checkout validation, QR checkout, real offline worker, catalog photo navigation and SEO affiliate browser suites passed. Independent review accepted after fixing product navigation with both invitation stores unwritable. Account data is intentionally not committed to this public repository.
