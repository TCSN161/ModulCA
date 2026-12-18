# Add-on price structure (4.08, 2026-12-10) — structure only, no amounts

Status: **structure approved by Costin on 2026-12-10: all 11 decisions in §9 as recommended** (amounts still to fill, Q9 waits for the accountant). Written by Chat 4 Billing, session `4.08.Billing_Addon-Price-Structure_20261210`, from W50 plan (Thu 10).
Every amount is a placeholder `[€ …]`. Real numbers, margins and strategy go to the private folder (`modulca-private/4-venituri/`), never here: this repo is public.
Exception already in the repo: the P2 prices approved by Costin on 7–8 Dec live in `src/features/permit-package/sales/config.ts` (5.24). This doc does not repeat or change them.

Typed skeleton of this structure: `src/features/billing/addons.ts` (ids, kind, scope, tier rules, Stripe mapping, **no prices**) + `addons.test.ts`.

Read before writing: `docs/sessions/NEXT-4.md` (4.07 state), `src/features/design/annex/annexAddons.ts` (5.19, E1 add-ons), `docs/MCA-DOC-NIVELURI-AUTORIZARE-ANEXA-2026-12-07.md` + `docs/MCA-DOC-PACHETE-CONTINUT-P0-P4-2026-12-08.md` (P0–P5), `src/features/auth/types.ts` (tier features), `src/features/permit-package/sales/*` + `src/app/api/packages/checkout/route.ts` (P2 sale, 5.24).

## 1. Principles

1. **Subscriptions sell the tool, add-ons sell an outcome.** The tier (free → Premium → Architect → Constructor) gives design power (projects, renders, exports). An add-on is something with its own value per project: a permit package, a signed project, a pack of extra renders.
2. **Per project and one-off by default.** A package is bought for one project and stays bought. Recurring add-ons only where the cost to us is recurring (seats, storage), and none of them now.
3. **A paid tier gives a discount on packages, never the package itself.** Packages cost us review time (P3+: a partner's signature). The only free package is P0 (it is the configurator itself). Same pattern as P2 today: Premium subscriber −X %.
4. **Discounts follow a paying subscription, not the promo.** The beta promo and referral bonus months unlock features, not package discounts (already the rule in `isPremiumSubscriber`, 5.24).
5. **What was paid stays usable** after a downgrade or a project lock (read-only download). Only a refund or a lost dispute takes access away.
6. **Amounts are server data.** The browser gets a quote from the server; Checkout amounts are computed server-side (as P2 does now). No price in client code, no price in this public doc.

## 2. The catalogue

Legend — **Billing**: one-off / recurring / quote (custom price, invoice) / none (not sold by ModulCA). **Scope**: per project / per account. **Tiers**: what a tier gets — *incl.* = included, *disc.* = discount, *pay* = full price. Status: ✅ live in TEST · 🟡 next (Dec–Jan) · 🔵 2027.

### 2.1 Permit / documentation packages (P0–P5)

| id | What | Billing | Scope | free / guest | Premium | Architect | Constructor | Status |
|---|---|---|---|---|---|---|---|---|
| `pkg-p0` | Concept: 3D, layout, renders, cost, probable route | none | project | incl. | incl. | incl. | incl. | ✅ (it is the app) |
| `pkg-p1` | Terrace / pergola, no formalities (art. 299 (2) b) 4) | one-off `[€ P1]` | project | pay | disc. `[% A]` | disc. `[% B]` | disc. `[% C]` | 🟡 |
| `pkg-p2` | Annex ≤ 20 m², no formalities (art. 299 (2) c)), groups A/B/C, launch price | one-off (exists) | project | pay | disc. (exists, −30 %) | disc. (same as Premium today) | disc. (same) | ✅ TEST, flag off |
| `pkg-p3` | Notification, annex ≤ 50 m²: F-NOT_01 + simplified project **ready to sign** | one-off `[€ P3]` (per group like P2?) | project | pay | disc. `[% A]` | disc. `[% B]` | disc. `[% C]` | 🟡 Jan 2027 |
| `svc-signature-p3` | Partner architect + engineer review and signature on P3 | one-off `[€ SIG-P3]` or partner bills directly (§9 Q4) | project | pay | pay | pay | pay | 🔵 after 15 Jan 2027 |
| `pkg-p3-house` | Single-storey house ≤ 150 m² by notification | quote | project | — | quote | quote | quote | 🔵 2027 |
| `pkg-p4-cu` | Permit stage 1: CU request pre-filled + avize work list | one-off `[€ P4-CU]` | project | pay | disc. | disc. | disc. | 🔵 |
| `pkg-p4-pac` | Permit stage 3: PAC skeleton + F_A_01 + forms | one-off or quote `[€ P4-PAC]` | project | pay | disc. | disc. | disc. | 🔵 |
| `pkg-p5` | 2+ modules, houses, commercial (layers on P4) | quote | project | — | quote | quote | quote | 🔵 2027 |

Notes:
- **Upgrade credit** (✅ Q3: full amount, once). When a project's route goes up after a purchase (P2 → P3: a porch pushes it over 20 m², or the owner wants a foundation), the amount paid for the lower package counts toward the higher one, once (`upgradeCreditFrom`).
- **P4 is sold per stage** (CU, then PAC), because stage 2 (avize) takes weeks and depends on the CU. A buyer who stops after the CU paid only for the CU.
- **P3-house, P5** need people (topo, geo, county architect) → quoted per project, paid by Stripe **Invoice** (not Checkout), possibly with a deposit `[% deposit]`.
- **Architect / Constructor tiers** reselling packages to their own clients is a 2027 question (white-label, volume price). Until then they buy like everyone else, with their discount.

### 2.2 E1 design add-ons (5.19: porch, terrace/pergola, facades, glazing, lighting)

| id (from `ANNEX_ADDONS`) | What | Billing by ModulCA | Effect |
|---|---|---|---|
| `covered-porch`, `terrace-pergola` | outside | **none** | cost estimate line; may change the route (`routeNote`) → package level / upgrade |
| `facade-vertical-timber`, `facade-thermowood`, `facade-metal` | facade + colour | **none** | cost estimate line; drawn in the package (fațade, materials) |
| `panoramic-glazing`, `sliding-doors` | glazing | **none** | cost estimate line; may change the route (lounge closed = room) |
| `exterior-lights`, `led-strip` | lighting | **none** | cost estimate line; electric schema in the package |

These are **construction options**, not digital products: the owner pays them to whoever builds (builder / marketplace), not to ModulCA. So:
- they get **no Stripe Price**; their "price" is a line in the cost estimate (`computeProjectCost` / pricing store), per m² or per piece, `[€ cost per add-on]` in the private price list;
- they are **free to pick in every tier** (they make the design better and the package more complete);
- they matter to billing in two ways only: (1) **package group** — a P2 project with a sauna stays C/B/A as today, add-ons do not change the group (§9 Q2); (2) **route** — an add-on with a `routeNote` can push the project to a higher package, which triggers the upgrade credit above;
- a **builder's commission** on add-ons sold through the marketplace is a marketplace question (Chat 8), not an add-on price.

### 2.3 Digital extras (per account or per project)

| id | What | Billing | Scope | free / guest | Premium | Architect | Constructor | Status |
|---|---|---|---|---|---|---|---|---|
| `credits-ai-render` | Pack of extra AI renders over the monthly quota (3 / 5 / 50 / 200 / ∞ today) | one-off `[€ pack of N]` | account | pay | pay (disc.?) | pay (disc.?) | n/a (unlimited) | 🟡 |
| `credits-ai-video` | Walkthrough / video render credits (engine cost per second) | one-off `[€ pack]` | account | — | pay | pay | pay `[cap]` | 🔵 |
| `unlock-pdf-book` | PDF presentation book of one project, without a subscription | one-off `[€ book]` | project | pay | incl. | incl. | incl. | 🟡 |
| `unlock-dwg-export` | DWG/DXF of one project | one-off `[€ dwg]` | project | — | pay | incl. | incl. | 🔵 (export not built) |

- Credits **do not expire while the account exists** (§9 Q6 alternative: 12 months) and are used **after** the monthly quota.
- Credits feed the existing monthly cost cap (`ENGINE_LIMITS`, 30 % of price, 4.05): the pack price must cover its engine cost; the cap per pack is `[N renders]`.
- No "extra project slot" add-on: more projects is the reason to upgrade (and the downgrade logic from 4.07 relies on `maxProjects` per tier).

### 2.4 Recurring add-ons (subscription items) — none now

Kept as a slot, not built: `seat-extra` (Architect / Constructor team seats, quantity), `storage-extra`. When they come: a second **subscription item** on the same Stripe subscription, prorated, cancelled with it.

## 3. Mapping to Stripe

### 3.1 Objects

| Thing | Stripe object | Notes |
|---|---|---|
| Each sold add-on id | **one Product** (`metadata.addon_id`, `metadata.kind`, `tax_code`) | created once per mode (TEST now, live later) by a script, never by hand. Not created in this session. |
| Fixed price | **Price** with `lookup_key` `addon_<id>[_<variant>]_<currency>` (e.g. `addon_pkg-p1_eur`) | code looks the price up by lookup key, not by `price_…` id → same code in TEST and live. |
| Computed price (P2 group × launch × discount) | `price_data` with `product: prod_…` (amount from server) | what P2 does today (inline product_data). Recommendation: keep the computed amount, but point it at the Product so Stripe reports and tax codes are per add-on. |
| Discounts | **in our code**, recorded on the order row (`premium_discount`, `launch_price`) | not Stripe Coupons: the rule depends on our tier logic and must be in the order snapshot. Promotion codes for campaigns are a separate later choice. |
| Quote (P3-house, P5, P4-PAC) | **Invoice** with line items, `collection_method=send_invoice` | deposit = a first invoice, balance = a second one. |
| Subscription item (later) | `subscription_items` on the existing subscription | proration on. |

### 3.2 Checkout

- One-off add-ons: `checkout.sessions.create({ mode: "payment", ... })` — same as P2. One Session = one project + one add-on (no cart for now; a cart of a package + a render pack is not needed yet).
- `invoice_creation: { enabled: true }` on payment sessions so the buyer gets a receipt/invoice PDF from Stripe (see §6 for the fiscal invoice).
- **Never** add a one-off add-on as a line on the subscription Checkout: the subscription guard (`decideCheckout`) and the add-on purchase stay separate flows.

### 3.3 Metadata (Session **and** PaymentIntent, as P2 does)

| key | value | why |
|---|---|---|
| `kind` | `doc-package` (P-levels, existing `PACKAGE_KIND`) · `addon` (everything else) | webhook routing; must never collide with the subscription flow |
| `addonId` | catalogue id, e.g. `pkg-p1`, `credits-ai-render` | entitlement to grant |
| `variant` | group / pack size, e.g. `B`, `pack-20` | |
| `orderId` | our order row id | idempotency (`pkg-<orderId>` key) |
| `projectId` | project scope only | |
| `userId` | buyer | |
| `tierAtPurchase` | effective tier when quoted | audit of the discount |
| `discount` | `premium` / `launch` / `upgrade-credit` / `none` | audit |
| `upgradeFrom` | order id of the lower package, when credited | one credit per order |

Stripe limits respected by the helper in `addons.ts`: ≤ 50 keys, key ≤ 40 chars, value ≤ 500 chars, strings only.

### 3.4 Orders and entitlements

- **Packages**: the existing `package_orders` table (migration 018), `level` = `P1` / `P2` / `P3` / `P4-CU` …; the same pending → paid → refunded flow and `markOrderPaid` idempotency.
- **Credits / unlocks**: a new `addon_orders` + `credit_ledger` (grant on paid, consume per render, reverse on refund of the unused part). Not designed in SQL here: a 4.09+ migration, applied by MAIN.
- Webhook: `checkout.session.completed` (paid) → grant; `charge.refunded` → revoke (§4); `charge.dispute.created` → suspend until the dispute is closed.
- Referral (4.07): a package purchase does **not** count as the "paid" referral reward (that stays the first subscription invoice), unless Costin decides otherwise (§9 Q8).

## 4. Downgrade, lock, refund, withdrawal

| Event | Packages (per project) | Credits (per account) | Unlocks (per project) |
|---|---|---|---|
| Downgrade / end of subscription | keep: download stays | keep unused credits | keep |
| Project locked by plan limits (4.07) | download stays (read-only); **regenerating** after edits needs the project active again | n/a | read-only |
| Discount bought while Premium, then downgrade | no claw-back | — | — |
| Project deleted (soft) | order kept (accounting); download from the account's purchases list | — | gone with the project |
| **Full refund** | `refunded` → download stops (exists, `markOrderRefunded`) | unused credits removed; used ones are not charged back | revoked |
| Partial refund | access kept (it is a goodwill / price correction) | credits reduced pro rata | kept |
| Dispute opened | download suspended until it is closed | credits frozen | suspended |
| Route changes up after purchase | upgrade credit toward the higher package (§2.1) | — | — |

**EU right of withdrawal (14 days, Directive 2011/83 art. 16 (m); RO OUG 34/2014).** A package or credit pack is digital content supplied at once. The 14 days are lost only if, **before paying**, the consumer expressly agrees to immediate supply and acknowledges losing the right. Needed: a checkbox + text on our page before Checkout (or Stripe's `consent_collection` / `custom_text`), stored on the order. Without it, a consumer can ask for a refund for 14 days even after downloading. Text by Chat 2 / legal. B2B buyers (company with a VAT ID) have no withdrawal right.

**Refund policy (proposal, §9 Q7):** packages refundable in full if not downloaded yet; after download, only if we fail to deliver what the package lists (e.g. the route was wrong because of our rule). Credits: unused part only.

## 5. Tier rules in one place

| Rule | free / guest | Premium | Architect | Constructor |
|---|---|---|---|---|
| Can buy packages | yes (guest must register first: the package needs an account and a dossier) | yes | yes | yes |
| Package discount | none | `[% A]` (P2: 30 %) | `[% B]` | `[% C]` |
| Discount needs a **paying** subscription (not promo / bonus) | — | yes | yes | yes |
| Render credit packs | yes | yes | yes | n/a |
| PDF book unlock | buy per project | included | included | included |
| DWG unlock | no | buy per project | included | included |

Today P2 gives the same −30 % to every tier ≥ Premium. Recommendation: keep one discount for all paid tiers until Architect / Constructor have real buyers (§9 Q1).

**Rule since 18 Dec 2026 (Costin):** discounts apply only to ModulCA's part, never to signatures; one discount per order, the largest (launch **or** subscriber, never added up). In code: `quotePackage` in `src/features/permit-package/sales/pricing.ts`.

## 6. VAT / OSS / invoices (notes, to confirm with the accountant)

1. **Who sells:** MCA SRL, Romania. Prices in EUR. VAT registration status of MCA SRL decides everything below → §9 Q9.
2. **Standard RO rate** applies to domestic sales (21 % since 1 Aug 2025 — accountant to confirm the rate in force on the sale date).
3. **Permit / documentation packages = service connected with immovable property.** EU Implementing Regulation 282/2011 art. 31a (2) (a): drawing up plans for a building designated for a particular plot is connected with that property, so the **place of supply is where the plot is** (Directive 2006/112 art. 47). For a Romanian plot → Romanian VAT, whatever the buyer's country, B2C or B2B. Not OSS. (A generic catalogue design not tied to a plot would be an electronically supplied service instead.)
4. **Subscriptions, render credits, unlocks = electronically supplied services (ESS).** B2C to another EU country: VAT of the buyer's country once EU cross-border B2C sales pass €10,000 / calendar year → **OSS Union scheme** (quarterly return in RO). Below that, RO VAT may apply. B2B with a valid VIES VAT ID: reverse charge (no RO VAT, mention on invoice).
5. **Stripe Tax**: `automatic_tax: { enabled: true }` on Checkout, `tax_behavior` on Prices (inclusive or exclusive — §9 Q10), a `tax_code` per Product (ESS code for subscriptions/credits, a services code for packages), `tax_id_collection: { enabled: true }` for B2B. Stripe Tax needs the RO registration (and OSS once registered) set in the dashboard. Place-of-supply rule 3 may need a manual override per Product (Stripe's code picks the rate from the buyer's address, not the plot's).
6. **Fiscal invoice in Romania.** Stripe's invoice PDF is not a Romanian fiscal invoice and is not sent to **RO e-Factura** (mandatory for B2B and, since 2025, for B2C sales to Romanian individuals). Needed: an accounting tool (e.g. SmartBill / Oblio type) that issues the fiscal invoice from the Stripe payment (webhook or daily import). Decision with the accountant, §9 Q9.
7. **RON vs EUR**: invoices may be in EUR with the RON equivalent at the BNR rate; accountant to confirm.

## 7. What changes in code later (not in 4.08)

| Step | Owner | Depends on |
|---|---|---|
| Script that creates Products + Prices by lookup key (TEST first) | Chat 4 | §9 Q1–Q6 amounts filled |
| Checkout: `price_data.product` instead of inline `product_data`; `invoice_creation`; `automatic_tax` (behind a flag) | Chat 4 | Q9, Q10 |
| Withdrawal consent checkbox before Checkout, stored on the order | Chat 5 UI + Chat 2 text | Q7 |
| `addon_orders` + `credit_ledger` migration; render credits after quota | Chat 4 (+ MAIN applies) | Q5, Q6 |
| P1, P3 levels in `quoteP2` → generic `quotePackage(level, group, tier)` | Chat 4 | P1/P3 content (Chat 5 / MAIN) |
| Upgrade credit P2 → P3 | Chat 4 | Q3 |
| Fiscal invoice / e-Factura bridge | Chat 4 + accountant | Q9 |

## 8. Placeholders to fill (private)

All amounts go in `modulca-private/4-venituri/` (fill-in sheet written with this doc): `[€ P1]`, `[€ P3]` per group, `[€ SIG-P3]`, `[€ P4-CU]`, `[€ P4-PAC]`, `[% deposit]`, `[% A/B/C]` tier discounts, `[€ pack of N]` render credits and `[N renders]`, `[€ book]`, `[€ dwg]`, `[€ cost per add-on]` for E1 options.

## 9. Decisions (✅ approved by Costin 2026-12-10, all as recommended)

1. **One package discount for all paid tiers, or bigger for Architect / Constructor?** → one discount (as P2 today) until those tiers have buyers.
2. **Do E1 add-ons change the P2 price group?** → no; they are construction options (cost estimate only), not ModulCA sales.
3. **Upgrade P2 → P3: credit the full amount paid, or a percentage?** → full amount, once per order.
4. **P3 signature: ModulCA bills it (and pays the partner), or the partner bills the client?** → partner bills directly at first (no VAT/liability for MCA on the signature); revisit after 15 Jan 2027.
5. **Sell extra AI render packs?** → yes, small packs, priced above engine cost, only after the monthly quota.
6. **Do credits expire?** → no, while the account exists (simpler, no unused-credit liability rules to explain).
7. **Refund policy for packages** → full refund before download; after download only if our route rule was wrong; plus the withdrawal checkbox.
8. **Does a package purchase count as a "paid" referral reward?** → no for now (keeps 4.07 rules unchanged).
9. **Is MCA SRL VAT-registered, and who issues fiscal invoices / e-Factura?** → ask the accountant this week; it blocks live sales, not TEST.
10. **Prices shown with VAT included or excluded?** → included for B2C (EU consumer rule), B2B sees the net on the invoice.
11. **P4 sold per stage (CU, then PAC) or as one package?** → per stage.
