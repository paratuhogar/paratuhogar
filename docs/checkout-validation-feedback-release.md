# Visible checkout validation — 2026-12-07

Base: `c34e3deaa5b46d13e80c18c28324e7ec02598412`.
Public shell: `20261207-validation1`.

## Root cause and approved scope

A native required/pattern failure prevents the browser's submit event. With an
empty identity card, the existing green WhatsApp button therefore remained
unchanged and no storefront error was displayed next to it. The user's design
approval covers visible validation feedback, field focus and preserved inputs.

## Implementation

The shared online/offline form module captures native invalid events. It adds
an accessible summary next to the button, inline field explanations and a
high-contrast outline, then focuses and scrolls to the first invalid field.
Corrected or disabled fields lose their errors; reset and valid submit clear
feedback. Existing aria-describedby help is restored, and binding is idempotent.
Queued notices are cancelled on reset. Display-only reconciliation after pending
row binding/restoration and clipboard fills avoids carrying one draft's errors
into another; these calls do not validate, submit or change any saved value.
A constraint-only observer reconciles already-visible feedback when product
selection forces pickup outside the form. It does not watch values/ARIA/styles,
introduce early warnings or cancel the first invalid-submit notification.

No required/pattern/disabled rule or submit handler is replaced. In particular,
pickup still requires CI, historical queue exemptions remain valid, and fields
and cart values are not changed. There are no new network calls, storage writes,
financial calculations, database changes, account changes or checkout retries.
Coherent HTML/shared-script/bridge/worker versions deliver the same module to
the normal and offline cached shells.

## Verification and release gates

The regression first failed against the unmodified implementation because no
visible explanation existed. It then passed at 390, 486 and 1280 pixels with
touch input, multiple invalid fields, CI length/initial zeros, requestSubmit,
existing accessible help, delivery-to-pickup changes and old optional CI rules.
Computed inline-error contrast is checked in light and dark checkout themes;
explicit error backgrounds preserve readable text in both.
Invalid forms make no checkout quote/submit request. Correcting the data makes
one synthetic gateway write: totals remain 100/200 and commissions 10/20, while
the historical row stays unchanged. Both real online/offline form templates
also verify focus, scrolling, reset and duplicate binding. No production order
or account impersonation is used.
The lifecycle regression covers an invalid live draft opening an exempt legacy
pending row, invalid review data returning to a valid draft, same-task reset,
and both actual clipboard handlers without saving or sending an order.

942 general tests and the targeted browser checks passed locally. Before
publication, require independent review, full checkout/cache regression and
generated JS/CSS checks. After publication, require successful Linux order and
commission workflows plus byte-for-byte live HTML/shared-script/bridge/worker
verification. Real-device confirmation still belongs to the account holder.
