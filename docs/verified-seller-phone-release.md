# Verified checkout identity and unique commercial phones — 2026-11-29

Base: `a3d6622601baa639288233de2085dbb5af499c90`.
Public shell version: `20261129-identity1`.

## Approved scope and root cause

A verified principal could obtain a quote using its account ID, while the
customer-binding insertion trigger subsequently selected its identity by name.
Two active homonyms therefore failed at insertion. Generic SQL failures were
presented as lost confirmations. The approved correction keeps the canonical ID
through this boundary and reports explicit identity failures accurately.

The follow-up requirement makes the normalized phone the unique business
identifier for future accounts, without replacing stable UUID foreign keys.
No account is deleted, merged or renamed; no passwords, login/session rules,
historical order, permanent customer owner or commission recipient is changed.

## Implementation

- Canonical sale attaches `_binding_seller_id` only after resolving the trusted
  seller and only for the new-checkout RPC. Browser hints are ignored. Child
  orders retain their existing child/parent IDs and approval proof.
- The service-role-only insertion wrapper validates and removes this metadata,
  scopes exact row-ID/seller-ID pairs to the RPC's transaction and restores the
  prior context on success or error. It delegates to the original numbering and
  insertion function unchanged. No financial column is added or rewritten.
- The binding trigger checks exact ID, matching stored name, principal status
  and activity. Legacy calls without an ID retain a strict unique-name fallback;
  they never choose an arbitrary homonym. SQL `PVS01`/`PVS02` failures become
  explicit seller errors; genuinely uncertain outcomes retain receipt recovery.
- `telefono_canonico` is generated using the existing Cuban/international
  registration key. A new/changed-phone marker plus a partial unique index
  fences future registrations, even under stale repeatable-read snapshots.
  A trigger rejects collisions with legacy phones too and cannot be opted out
  of by supplying a false marker. Legacy duplicate rows keep their original
  values and support unchanged-phone edits and same-ID administrative upserts.
- The application precheck and same-token recovery use the canonical key.
  Duplicate/invalid phones have actionable messages, without clearing answers.
  Internal account UUIDs remain stable; a shared name is not an identity key.

## Existing-duplicate audit

Read-only count before activation: 567 accounts; 13 repeated normalized phones
across 27 accounts, i.e. 14 additional rows. Ten phone groups had multiple active
accounts. There were also 16 repeated principal-name groups across 33 accounts;
name repetition is not itself proof that two people are the same person. No
personal contact information is stored in this public release note.

Existing collisions require a separate human-reviewed consolidation decision
because histories and commission records must not be reassigned arbitrarily.
The new unique index intentionally covers new/changed phone identities, not
legacy duplicates that have not been reviewed. The trigger checks both sets.

## Verification and rollout

Tests are loopback/synthetic only; no live checkout is submitted. Native SQL
checks cover homonyms, exact immutable seller proof, forged/malformed/inactive
identities, legacy callers, context cleanup, parallel same-attempt recovery,
unchanged points capture, anonymous-role denial and the actual authenticated
gateway-to-SQL boundary. Phone checks cover Cuban prefixes, international keys,
principal/child/admin paths, legacy preservation, valid required phones,
concurrent registration, marker opt-out and repeatable-read index fencing.

Broader regression covers existing binding/coupon SQL, general unit tests,
all four catalogue roles, checkout recovery, identity card/server clock/atomic
numbering, offline upgrade/expiry/logout and application retry/WhatsApp flows.
The native regression is included in the Linux commission-integrity workflow.

Verified before activation: 942 general tests, 60 native binding/coupon/identity/
phone tests, 11 presentation tests, express checkout and the browser flows above.
Independent review found no remaining Critical, Important or Minor issue; it
also ran 47 targeted tests and explicit index-marker/upsert probes. The old
client existence-only registration lookup is capped to one row so legacy
duplicates do not produce a misleading multiple-row lookup error.

Apply both SQL migrations before deploying the gateway. Preserve its existing
environment and verify_jwt setting (custom verified-session authorization).
Verify the deployed source matches the tested tree and unchanged files first;
do not overwrite unrelated gateway changes. Publish coherent HTML/core/bridge/
worker versions, wait for CI and compare live assets byte-for-byte. Read-only
live checks must confirm old profiles/collisions remain, the new index/trigger
are active and old insertion/financial implementations are unchanged. Real
end-to-end confirmation of the saved customer draft belongs to its account
holder, not an automated production order or impersonated login.
