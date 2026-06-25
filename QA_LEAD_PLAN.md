# FlyCommerce — E2E Automation Suite · Architecture Plan

> **Status:** Blueprint for the **V1** suite (new folder). Architecture from Rev 3, **hardened by the field learnings of the shipped V0 suite** (`FlyCom-Automation-V0`). V1 is implemented fresh from this document; V0's *good items* are explicitly carried over (see §A).
> **Stack:** Playwright + TypeScript · per-feature co-located POM · Action Pattern · Adapter Pattern
> **Author target:** Senior QA Lead Automation Engineer conventions (mirrors your FlyWP suite)
> **Product:** FlyCommerce (Dokan Cloud retired) — **two-app** cloud multivendor e-commerce platform: the Cloud app (`app.flycommerce.com`) provisions marketplaces, each living on its own subdomain (`*.flycom.shop`; staging host set per-env) that hosts `/admin` (React), `/vendor` (React) and a **WordPress storefront** (customer/guest). See §3.
> **Repo:** new **standalone** Git repository (own `.github/` at root)
> **Date:** 2026-06-25 · **Rev:** 4 (V0 carry-over: two-app + subdomain reality, marketplace bootstrap chain, WordPress storefront, two-tier seed data, MediaManager/ChatManager/ciLogger, multi-tab onboarding, COD checkout, CI job-summary)

---

## ⭐ Working agreement (read me first)

**Act as a QA Lead Engineer** who prioritizes clean code and separation of concerns. Loves **SOLID**, the **Action Pattern**, and the **Adapter Pattern**. Strictly follows the Claude rules — e.g. *"only resource methods inside the controller"*: a `*.spec.ts` (the controller) holds **only the test cases** (the CRUD resource actions + assertions); every locator and implementation detail lives in the feature's co-located `*.ts`.

**Do not over-engineer.** Keep test cases **stupid simple** and maintainable — so that coming back after a month, the intent is obvious at a glance. **Meaningful, simple function names.** Three clear lines beat one clever abstraction. No premature abstractions, no drive-by refactors, reuse before you add.

---

## A. V0 → V1 carry-over (what the shipped V0 suite proved)

> Rev 3 was written *before* any code existed. V0 (`FlyCom-Automation-V0/dokan_cloud-automation`) then shipped a **green, CI-stable** suite against the real product and surfaced facts the blueprint had assumed away. V1 keeps Rev 3's architecture (co-location, `BasePage`, dynamic sharding, CRUD lifecycle, role projects, features-map) **and** absorbs these field learnings. Read this section as the diff between "what we planned" and "what the product actually is."

### A.1 Keep — V0 good items ported into V1 (do not reinvent)
| V0 asset | Carry into V1 as | Why it's worth keeping |
|---|---|---|
| `utils/ciLogger.ts` → `ciStep(scope, msg)` | `utils/ciLogger.ts` (verbatim) | `[ts] [scope] message` lines made CI logs readable per phase. Tiny, zero-dep, high signal. Call it at every workflow-critical step. |
| `pages/common/mediaManager.ts` | `utils/mediaManager.ts` (composition helper) | The storefront is **WordPress** → image upload goes through the WP media-library dialog (Insert Media → Upload Files → Add from URL → Add media → Select). Reused by brand/collection/product image steps. Non-obvious flow; already solved. |
| `pages/common/chatManager.ts` | folds into `BasePage.dismissChatWidgets()` | Optional chat/announcement widgets overlay click targets. V0's `ChatManager` ≈ the plan's `dismissAnnouncement()` (§13). Merge the two. |
| **Two-tier seed data** (`SeedData` fixed vs `fakerData` random) | §12 two-tier model | Tier-1 fixed fixtures (Automation Brand/Category/Collection/Attribute) are created **once** and never deleted, so journey tests have stable dependencies; Tier-2 faker data drives CRUD lifecycles. Genuinely good — adopt it. |
| **CI per-phase JSON → GitHub job summary** table | keep alongside `merge-reports` (§16) | The Total/Passed/Failed/Flaky/Skipped/Duration table per phase is excellent at-a-glance triage. Layer it on top of the blob/merge HTML report. |
| **Real, tested login locators** per surface | bake into the `*-login` feature objects (§3) | Hard-won. Admin & Vendor are a React app; the customer storefront is WordPress — different locators. Captured in §3 so V1 doesn't re-discover them. |
| **Marketplace bootstrap chain** (8 ordered phases) | optional `bootstrap` path (§5.1) | When no marketplace exists yet, V0's chain creates one from the Cloud app, completes the setup guide, seeds data, and provisions journey users. Keep as the *cold-start* path; the fast path stays storageState reuse. |
| **Multi-tab onboarding handling** | `BasePage` tab helpers (§14) | "Go to Dashboard" and "Preview Store" open **new tabs**; V0 captures the popup pages. Keep the pattern. |
| **Env-aware URL assertions** | §14 | Assert storefront host derived from the configured URL (prod/staging), never a hardcoded domain. |
| Graceful skips when creds/auth files missing | keep in setup + fixtures | V0 setups `return` early (logged) instead of hard-failing when `.env` is partial — keeps partial local runs usable. |

### A.2 Correct — where reality overrides Rev 3's assumptions
| Rev 3 assumed | Reality (from V0) | V1 decision |
|---|---|---|
| One staging host; Perma users *already exist*; just append `/admin`,`/vendor` | **Two apps.** A marketplace must first be **provisioned via `app.flycommerce.com`**, then it lives on a `*.flycom.shop` subdomain where the slugs exist. | Support **two modes**: (a) *persistent* — point `.env` at an existing marketplace + Perma users (fast, default for regression); (b) *bootstrap* — create the marketplace cold via the Cloud app (§5.1). |
| Customer storefront is the same semantic React UI | **Customer storefront + checkout are WordPress**; Admin/Vendor are a separate React SPA. | `getByRole`/`getByLabel` first on React surfaces; storefront needs WP-specific ids (`#reg-email`, `#login-password`) and the WP media library. Documented in §3 so it's not a surprise. |
| Registration is email-verified via temp-mail for **all** journey actors | V0's **journey Vendor & Customer are admin-provisioned** with an explicit password (so storageState login works immediately). Email-verified signup was *not* the path that shipped. | Keep email-verified `registration.spec.ts` as a **real feature test** (§6), but allow the **Perma journey actors** to be admin-provisioned (§5.2) — faster and deterministic. Don't block journeys on inbox latency. |
| Guest checkout via card sandbox (`4242…`) | The shipped, reliable payment path is **Cash on Delivery (COD)**; no card sandbox was wired. | COD is the **default** checkout assertion (§15). Card sandbox is *optional/TBD* — attempt only once a real sandbox gateway is confirmed (§20). |
| Sessions captured by one `_preSetup.setup.ts` | V0 split auth across the lifecycle (`flycommerce` → marketplace-admin → vendor+customer) because **each session only becomes valid after the prior phase creates it**. | Keep one logical PreSetup *for the persistent path*, but model the **bootstrap path's ordered dependencies** explicitly (§5.1). The dependency graph is real, not incidental. |
| Marketplace provisioning is instant | Provisioning is **slow** (V0 uses 180 s test timeout) and shows a "Hold tight…" progress screen. | Per-phase timeouts in config; never a fixed sleep — wait on the progress→congratulations transition. |

### A.3 Still drop (Rev 3 was right; V0 confirms the cost)
- **V0's classic split `pages/` + `tests/`** (by role) instead of co-located feature folders — V1 keeps co-location (§8).
- **No `BasePage` in V0** → ~71 `waitForTimeout` sleeps and ad-hoc `networkidle` everywhere. V1's `BasePage` (§13) is the single biggest quality win to reclaim.
- **V0's hardcoded per-phase projects as the *only* run model** → no sharding. V1 keeps phase ordering **only** for the bootstrap dependency, and runs the actual test set under dynamic `--shard` (§9).
- **Real credentials committed in `.example.env`.** V1's `.env-example` is placeholders only (§12); never commit live secrets.

---

## 0. Table of Contents

- [**A. V0 → V1 carry-over (keep good items / correct assumptions)**](#a-v0--v1-carry-over-what-the-shipped-v0-suite-proved)
1. [Goals & Non-Goals](#1-goals--non-goals)
2. [What we reuse from FlyWP-Automation-Rat (and what we drop)](#2-what-we-reuse-from-flywp-automation-rat-and-what-we-drop)
3. [The two apps, four perspectives & their surfaces](#3-the-two-apps-four-perspectives--their-surfaces)
4. [User model: Perma users, New users, Guests](#4-user-model-perma-users-new-users-guests)
5. [Authentication architecture (Setup / PreSetup)](#5-authentication-architecture-setup--presetup)
6. [Registration flows (email-verified, per role)](#6-registration-flows-email-verified-per-role)
7. [CRUD lifecycle — the canonical shape for every mutating test](#7-crud-lifecycle--the-canonical-shape-for-every-mutating-test)
8. [Folder structure](#8-folder-structure)
9. [Sharding strategy (dynamic, not hardcoded)](#9-sharding-strategy-dynamic-not-hardcoded)
10. [playwright.config.ts (proposed)](#10-playwrightconfigts-proposed)
11. [Fixtures](#11-fixtures)
12. [Credentials & test data (.env vs utils vs JSON)](#12-credentials--test-data-env-vs-utils-vs-json)
13. [Base page port](#13-base-page-port)
14. [Robustness / "handlers for every case"](#14-robustness--handlers-for-every-case)
15. [Test surface mapping (menu → specs)](#15-test-surface-mapping-menu--specs)
16. [CI/CD — GitHub Actions with matrix sharding](#16-cicd--github-actions-with-matrix-sharding)
17. [package.json scripts](#17-packagejson-scripts)
18. [Naming & coding conventions](#18-naming--coding-conventions)
19. [Phased implementation roadmap](#19-phased-implementation-roadmap)
20. [Resolved decisions & remaining confirmations](#20-resolved-decisions--remaining-confirmations)

---

## 1. Goals & Non-Goals

### Goals
- A **single** Playwright + TypeScript suite covering **three perspectives**: Admin, Vendor, Customer (+ unauthenticated Guest storefront).
- **POM-first**, with Actions for multi-page workflows and Adapters for any external/API seeding.
- **Robust by default** — every interaction goes through a `BasePage` helper that waits, asserts visibility, then acts. No bare `waitForTimeout`.
- **Perma users** (1 Admin, 1 Vendor, 1 Customer) authenticated **once** per run and reused across all tests → fast, parallel-safe.
- **New user** registration flows for all three roles, **email-verified** via the existing temp-mail gateway, with profile data stored in **JSON under `utils/`**.
- Every mutating test is a full **CRUD lifecycle**: Create → Read/Validate → Update → Validate-Update → Delete (clean slate).
- **Login creds in `.env`**; **special/generated creds from `utils/`** (valid passwords, unique emails).
- **Dynamic Playwright sharding** via the native `--shard=i/n` flag + a **CI matrix** — *not* the hardcoded per-shard `testMatch` projects used in FlyWP.

### Non-Goals (for now)
- Visual regression / screenshot diffing.
- Load/perf testing (Artillery already covers that).
- Mobile-device emulation matrix (desktop Chrome first; extend later).

---

## 2. What we reuse from FlyWP-Automation-Rat (and what we drop)

> This section is about the **FlyWP** suite. For what we carry over from the shipped **V0 FlyCommerce** suite (and which V0 assumptions reality corrected), see **§A** — that's the more important reuse list now.

I read your FlyWP suite end-to-end. Reuse decisions:

| Asset | Decision | Notes |
|---|---|---|
| `pages/base.ts` (`BasePage`) | ✅ **Port → `utils/base.ts`** (per your strong rec) | No central `pages/` dir now — `BasePage` moves into `utils/`; each feature's co-located `.ts` extends it. Keep generic helpers; **drop** FlyWP-specific; **add** commerce-generic. See §13. |
| `utils/tempMailEmail.ts` (mail gateway) | ✅ **Port — confirmed needed** | Registration is **email-verified**. Reuse your `qa-emails.flywp.pro` gateway + `@flywp.pro` inboxes; retune the verify-link regex for FlyCommerce's verify URL. See §6. |
| `tests/registration.spec.ts` flow | ✅ Adapt | Same 3-step shape (register → temp-mail verify → authenticate), reproduced per role. See §6. |
| `fixtures/fixtures.ts` pattern | ✅ Adapt | FlyWP exposes one `authenticatedPage`; we expand to **role-scoped** `storageState` projects + a `newUsers` data fixture. See §11. |
| `utils/testData.ts` (Urls, faker password gen) | ✅ Adapt | **Per-role URLs read verbatim** from `.env` (`ADMIN_URL`/`VENDOR_URL`/`CUSTOMER_URL` + `FLYCOMMERCE_URL`) — no base+slug derivation (§3). Keep `generateValidPassword()`. |
| `utils/secureData.ts` (special creds / tokens) | ✅ Adapt | FlyCommerce equivalent: temp-mail config (+ card sandbox keys only if/when confirmed — §20). |
| `eslintrc`, `.prettierrc`, `tsconfig.json` | ✅ Copy | Same TS strict config + formatting rules. |
| `features-map/features-map.yml` | ✅ Adopt | Same discipline; **ID-tagged** `'[XX001] actionName': true/false` per spec, CRUD-ordered. See §15. |
| `utils/workerState.ts` (per-worker `state-${i}.json`) | ⚠️ **Replace** | Move to **storageState + setup-project** (1 login per role per run). See §5. |
| **Hardcoded `shard1`–`shard5` projects** + `test:shard1..5` scripts | ❌ **Drop (your instruction)** | Replace with native `--shard` + CI matrix. See §9. |
| Reporters (`summaryReporter.ts`, `enhancedGitSummary.ts`) | ◻️ Optional later | Nice-to-have; not in the initial skeleton. |

---

## 3. The two apps, four perspectives & their surfaces

> **Corrected in Rev 4 (§A.2).** FlyCommerce is **two applications**, not one host. The **Cloud app** provisions a marketplace; the marketplace then lives on its own **subdomain** where Admin, Vendor, and the WordPress storefront all sit.

> **Naming (Rev 4):** the product is **FlyCommerce** — "Dokan Cloud" is retired. Use FlyCommerce hosts (`*.flycom.shop`, `app.flycommerce.com`) everywhere; drop every `dokandev`/`dokanCloud` name in code, env, and docs.

```
APP 1 — Cloud app            FLYCOMMERCE_URL = https://app.flycommerce.com
   └── create / manage marketplaces, "My Stores"           → session: .auth/flycommerce.json

APP 2 — the marketplace      <slug>.flycom.shop   (URLs PROVIDED PER ROLE via .env — see §12a)
   ├── ADMIN_URL    → Admin dashboard      (React SPA)      → session: .auth/admin.json
   ├── VENDOR_URL   → Vendor dashboard     (React SPA)      → session: .auth/vendor.json
   └── CUSTOMER_URL → Customer storefront  (WordPress)      → session: .auth/customer.json
                      account at /customers/account ; guest at /shop, /store-list, product, cart, checkout
```

> **URLs are supplied directly, not derived.** Admin/Vendor/Customer URLs have changed and don't reliably follow a single-base + fixed-slug pattern anymore, so V1 reads each role URL **verbatim from `.env`** (`ADMIN_URL`, `VENDOR_URL`, `CUSTOMER_URL`) — the user provides them. No slug concatenation in code.

| Surface | Root URL (env) | Frontend | Auth? | Storage state |
|---|---|---|---|---|
| **Cloud app** | `FLYCOMMERCE_URL` (`/cloud/stores`) | React | Yes | `.auth/flycommerce.json` |
| **Admin** | `ADMIN_URL` | React SPA | Yes | `.auth/admin.json` |
| **Vendor** | `VENDOR_URL` | React SPA | Yes | `.auth/vendor.json` |
| **Customer** | `CUSTOMER_URL` (account at `/customers/account`) | **WordPress** | Yes | `.auth/customer.json` |
| **Guest** | `CUSTOMER_URL` (`/shop`, `/store-list`, product, cart, checkout) | **WordPress** | No | *(clean context)* |

`utils/testData.ts` reads each role URL **directly** from `.env` (no derivation) and keeps the Cloud app separate:
```typescript
export const Urls = {
  adminUrl:    process.env.ADMIN_URL    ?? '',   // React admin dashboard
  vendorUrl:   process.env.VENDOR_URL   ?? '',   // React vendor dashboard
  customerUrl: process.env.CUSTOMER_URL ?? '',   // WordPress storefront (customer + guest)
  storeUrl:    process.env.CUSTOMER_URL ?? '',   // alias — storefront root
  cloudUrl:    process.env.FLYCOMMERCE_URL ?? 'https://app.flycommerce.com', // provisioning app (bootstrap only)
} as const;
```
Each role project sets `baseURL` to its surface URL, so page objects `goto('/products')` relative to the role root. If all three role URLs happen to share one host, that's fine — they're still set independently.

### 3.1 Real login locators per surface (V0-tested — bake these into the `*-login` feature objects)
The surfaces use **different frontends**, so login locators differ. These are the exact, working locators from V0:

| Surface | Entry | Email locator | Password locator | Submit | Success signal |
|---|---|---|---|---|---|
| **Cloud app** | `/login` | `getByRole('textbox', { name: 'Enter your email' })` | `getByRole('textbox', { name: 'Write your password' })` | `getByRole('button', { name: 'Sign In', exact: true })` | heading **"My Stores"** visible |
| **Admin** (React) | `/admin/login` | `getByRole('textbox', { name: 'Email Address' })` | `getByRole('textbox', { name: 'Password' })` | `getByRole('button', { name: 'Sign In', exact: true })` | URL leaves `/admin/login`, a `dashboard` link visible |
| **Vendor** (React) | `/vendor/login` | `#login-email` | `#login-password` | `button[type="submit"]` | URL → `/vendor` |
| **Customer** (WordPress) | `/login` | `#reg-email` | `#login-password` | `button` text **"Sign in"** | URL → `/customers/account` |

> **Privacy-policy gate:** Vendor & Customer login may show an **"Accept"** privacy-policy button first — handle it optionally (`isVisible({timeout:2000}).catch(()=>false)` → click). Belongs in the login feature object, not the spec.
>
> **Prefer semantic locators where the DOM allows** (Cloud app & Admin are role/label-friendly). The WordPress storefront and the React-Select dropdowns are the documented exceptions where ids/CSS are unavoidable — keep those few in the feature `.ts`, never in the spec.

---

## 4. User model: Perma users, New users, Guests

```
   ┌─────────────────────────────────────────────────────────┐
   │  PERMA USERS  (already created on staging by you)        │
   │  → email + password live in .env (you fill them in)      │
   │  → authenticated ONCE per run via *.setup.ts             │
   │  → reused by every authed test                           │
   │     PermaAdmin · PermaVendor · PermaCustomer             │
   │  → NEVER destructively mutated; entities they create are │
   │    fully deleted by the test's own CRUD cleanup (§7)     │
   └─────────────────────────────────────────────────────────┘

   ┌─────────────────────────────────────────────────────────┐
   │  NEW USERS  (created fresh by registration tests)        │
   │  → static profile fields in utils/data/*.json            │
   │     newAdmin.json · newVendor.json · newCustomer.json    │
   │  → unique email (temp-mail) + valid password from utils  │
   │    (the "special creds") → email-verified end to end     │
   └─────────────────────────────────────────────────────────┘

   ┌─────────────────────────────────────────────────────────┐
   │  GUEST USERS  (no auth)                                   │
   │  → fresh context, no storageState                        │
   │  → storefront browse, search, AND guest checkout (✓)     │
   └─────────────────────────────────────────────────────────┘
```

---

## 5. Authentication architecture (Setup / PreSetup)

Playwright's **auth-setup project + `storageState`** model. **Rev 4 adds two run paths** (§A.2), because a marketplace may or may not already exist:

- **Persistent path (default, fast)** — a marketplace + its Perma Admin/Vendor/Customer already exist on the target host; `.env` points at them. PreSetup just logs them in and snapshots their data. Use for everyday regression and CI.
- **Bootstrap path (cold start)** — no marketplace yet: create one from the Cloud app, complete the setup guide, seed Tier-1 data, and provision the journey Vendor/Customer. Run once to mint an environment, then switch to the persistent path. (§5.1)

### 5.1 Bootstrap path — the marketplace provisioning chain (V0-proven, ordered)
When the target host has no marketplace, V1 reproduces V0's **ordered dependency chain**. Each step's session/entities only become valid once the prior step created them, so the order is **a real dependency graph, not a preference**:

```
[B1] cloud-auth         → log into app.flycommerce.com            → .auth/flycommerce.json   ("My Stores" visible)
[B2] marketplace-create → "Create New Store" 4-step wizard        → marketplace provisioned  (slow: ~180s, "Hold tight…")
                          (name · stage · audience · experience · country · address)
                          ↳ "Go to Dashboard" + "Preview Store" open NEW TABS (multi-tab, §14)
[B3] admin-auth         → log into <slug>/admin/login             → .auth/admin.json         (only valid after B2)
[B4] setup-guide        → complete General/Brand/Payment(COD)/    → marketplace ready to trade
                          Payout/Shipping setup guide as admin
[B5] seed-data          → create Tier-1 Brand/Category/Collection/ → stable journey fixtures (§12)
                          Attribute + provision journey Vendor & Customer (admin-side, explicit passwords)
[B6] users-auth         → log into /vendor & /customers/account    → .auth/vendor.json + .auth/customer.json (valid after B5)
```

- **Modeled as setup-projects with `dependencies`** (not hand-run phases): `marketplace-create` depends on `cloud-auth`; `admin-auth` on `marketplace-create`; `setup-guide` on `admin-auth`; `seed-data` on `setup-guide`; `users-auth` on `seed-data`. Playwright then orders them automatically — no manual `--project` sequence (V0's main friction).
- **Gated by an env flag** (`BOOTSTRAP=1`). Default runs skip B1–B6 and use the persistent path's stored sessions.
- **`ciStep(scope, msg)` at every step** (§16) so a cold-start failure is readable in CI logs.

### 5.2 Journey users — admin-provisioned (not inbox-gated)
Per §A.2: the **Perma journey Vendor & Customer are created admin-side with an explicit password** (in `seed-data`/B5), so their storageState login is immediate and deterministic. Email-verified **registration is still covered** as its own feature test (§6) — it just isn't on the critical path for every journey. This keeps journeys fast and free of temp-mail latency.

### 5.3 Persistent path — PreSetup (the fast default)

**One `tests/e2e/_preSetup.setup.ts`** logs in all three Perma users sequentially and, per role, does two things:
1. **Saves the session** → `.auth/admin.json` · `.auth/vendor.json` · `.auth/customer.json` (storageState).
2. **Captures their identity data** (display name, email, store/marketplace name, role URL, any IDs from the login response) into **one nested JSON** — `utils/data/permaUsers.json` — via the `utils/permaUserStore.ts` helper.

Then:
3. Config defines a **`setup` project** matching `*.setup.ts`; PreSetup is its only member.
4. Each role project declares `dependencies: ['setup']` + `use.storageState: '.auth/<role>.json'`.
5. The fixed **CRUD specs** read Perma identity data from `permaUsers.json` (typed loader `getPermaUser(role)`) for navigation/assertions — they never re-login.

**Why one spec, not three:** a single *sequential* PreSetup writes the shared `permaUsers.json` with **no write race**. Three parallel setup specs would clobber one shared file.

```typescript
// tests/e2e/_preSetup.setup.ts  (matched by the `setup` project)
import { test as setup } from '@playwright/test';
import { PermaAdmin, PermaVendor, PermaCustomer } from '../../utils/credentials';
import { savePermaUser } from '../../utils/permaUserStore';
import { Urls } from '../../utils/testData';
import { AdminLogin } from './admin-login/adminLogin';            // co-located feature objects
import { VendorLogin } from './vendor-login/vendorLogin';
import { CustomerLogin } from './customer-login/customerLogin';

setup('preSetup — auth the 3 Perma users & snapshot their data', async ({ browser }) => {
  const roles = [
    { role: 'admin'    as const, creds: PermaAdmin,    url: Urls.adminUrl,  Login: AdminLogin },
    { role: 'vendor'   as const, creds: PermaVendor,   url: Urls.vendorUrl, Login: VendorLogin },
    { role: 'customer' as const, creds: PermaCustomer, url: Urls.storeUrl,  Login: CustomerLogin },
  ];
  for (const { role, creds, url, Login } of roles) {
    const ctx = await browser.newContext();                  // isolated context per role
    const data = await new Login(await ctx.newPage()).login(creds);  // login() returns captured data
    await ctx.storageState({ path: `.auth/${role}.json` });
    savePermaUser(role, { email: creds.email, dashboardUrl: url, storageState: `.auth/${role}.json`, ...data });
    await ctx.close();
  }
});
```

```
   ┌────────────────────────────┐   writes   ┌───────────────────────────────────┐
   │  _preSetup.setup.ts        │ ─────────► │ .auth/admin|vendor|customer.json  │ (sessions)
   │  logs in the 3 Perma users │            │ utils/data/permaUsers.json        │ (identity data)
   └────────────┬───────────────┘            └───────────────────────────────────┘
                │ dependency
                ▼
   ┌─────────────────────────────────────────────────────────────┐
   │  admin · vendor · customer projects                          │
   │    storageState → already authed   ·   permaUsers.json → data│
   │  guest project → clean context (no auth)                     │
   └─────────────────────────────────────────────────────────────┘
```

**Shard-safe:** PreSetup is the `setup` dependency, so Playwright runs it once **per shard machine** before that machine's tests — regenerating `.auth/*.json` and `permaUsers.json` locally. Both are **git-ignored** (captured fresh each run). Login/registration UI flows still exist as **real tests** (§6, §15); PreSetup is just the fast path for everything else.

---

## 6. Registration flows (email-verified, per role)

Ported from your FlyWP `registration.spec.ts` + `utils/tempMailEmail.ts`. The gateway (`qa-emails.flywp.pro`, `@flywp.pro` inboxes, polled over REST) is role-agnostic weDevs QA infra → reuse as-is; only the verification-link regex is retuned for FlyCommerce's verify URL.

**Canonical 3-step shape (per role):**
```
[Reg-1] Register      → fill form with newUser (JSON template + generated email/password),
                         submit, land on "verify your email" screen.
[Reg-2] Verify        → poll temp-mail inbox for the verification email,
                         extract link, open it, assert verified/onboarded.
[Reg-3] Authenticate  → log in with the new credentials, assert dashboard, logout.
```

**Per-role specifics:**
- **Admin / Customer** — standard signup form on their respective surfaces.
- **Vendor — via storefront "Become a Seller"** (confirmed). Entry point is the storefront header/footer **"Become a Seller"** link (visible on the home/footer). Flow: storefront → Become a Seller → vendor signup → email verify → store setup. The spec drives this storefront onboarding path, not an admin-side provisioning step.
- **Registration secret/invite param** — TBD whether FlyCommerce gates signup with a `?secret=` param like FlyWP did. Captured as optional `REGISTRATION_SECRET` in `.env`; left blank if unused (§20).

`utils/tempMailEmail.ts` exposes: `createAccount()` → `@flywp.pro` address, `getEmailAddress()`, `getVerificationLink(subject, timeout)`. We add the FlyCommerce verify-URL pattern to its regex set.

---

## 7. CRUD lifecycle — the canonical shape for every mutating test

> **Your directive:** *all actions should be CRUD → Create → Read/Validate → Update → Validate-Update → Delete (for a clean slate).*

This is the **default structure for every feature that mutates data** (products, categories, brands, collections, attributes, coupons, shipping profiles, pages, subscription plans, addresses, reviews, etc.). It keeps Perma users pristine and every test idempotent and re-runnable on any shard.

```typescript
// Example: tests/e2e/vendor-products/vendorProducts.spec.ts  (runs as the Perma Vendor)
test.describe.serial('Vendor Product — CRUD lifecycle', () => {
  const product = { ...newProductTemplate, name: uniqueName('product') }; // faker-unique

  test('Create — should add a product', async ({ page }) => { /* create */ });

  test('Read/Validate — should show the product with correct fields', async () => { /* assert created */ });

  test('Update — should edit price/status', async () => { /* update */ });

  test('Validate-Update — should reflect the edited values', async () => { /* assert updated */ });

  test('Delete — should remove the product (clean slate)', async () => { /* delete */ });

  test.afterAll(async () => { /* best-effort cleanup if a mid-step failed */ });
});
```

**Rules:**
- Use `test.describe.serial(...)` so the 5 stages run in order and a failed Create short-circuits the rest.
- Entities are **created by the test**, faker-named for uniqueness, and **always deleted** at the end. An `afterAll` best-effort cleanup guards against a clean slate even when a middle stage fails.
- **Perma users are actors, never targets** — we never delete/rename the Perma Admin/Vendor/Customer themselves; only the entities they create.
- **Perma identity data** (store name, marketplace name, IDs) comes from `permaUsers.json` via `getPermaUser(role)` — captured once by PreSetup (§5), never re-fetched per test.
- Read-only features (dashboard KPIs, reports, guest browse) skip Update/Delete and just do **Read/Validate**.
- Where a fast **API adapter** exists (§8 `adapters/`), Create/Delete *setup-and-teardown* may run via API to keep UI tests focused on the behavior under test — but the **UI CRUD path itself stays UI-driven** for the feature it covers.

---

## 8. Folder structure

> Repo root **is** the suite (standalone Git repo). **Each module/feature owns a folder** under `tests/e2e/`, holding its `*.spec.ts` (test cases only) and its co-located `*.ts` (locators + actions). **No central `pages/` dir** — POM lives per-feature; the shared `BasePage` moves to `utils/base.ts`.

```
flycommerce-automation/                       # ← standalone git repo (git init) — repo root IS the suite
├── .github/workflows/flycommerce_e2e.yml     # matrix-sharded CI + failure email (§16)
├── playwright.config.ts
├── package.json · tsconfig.json · .eslintrc.json · .prettierrc · .gitignore · .env-example · README.md
│
├── tests/
│   └── e2e/
│       ├── _preSetup.setup.ts                # Persistent path: 3 Perma logins → .auth/*.json + utils/data/permaUsers.json (§5.3)
│       │
│       ├── _bootstrap/                        # ── COLD-START chain (gated by BOOTSTRAP=1, §5.1) ──
│       │   ├── 1-cloudAuth.setup.ts          #   B1 log into app.flycommerce.com → .auth/flycommerce.json
│       │   ├── 2-marketplaceCreate.setup.ts  #   B2 "Create New Store" wizard (multi-tab) → marketplace
│       │   ├── 3-adminAuth.setup.ts          #   B3 marketplace /admin login → .auth/admin.json
│       │   ├── 4-setupGuide.setup.ts         #   B4 complete setup guide (General/Brand/Payment(COD)/Payout/Shipping)
│       │   ├── 5-seedData.setup.ts           #   B5 Tier-1 seed + provision journey Vendor/Customer (§12f)
│       │   └── 6-usersAuth.setup.ts          #   B6 vendor + customer login → .auth/vendor.json + .auth/customer.json
│       │       # ↑ chained via project `dependencies`; Playwright orders them — no manual --project run
│       │
│       ├── cloud-marketplace/                 # Cloud-app feature tests (app.flycommerce.com): create/manage stores
│       ├── admin-setup-guide/                 # marketplace setup-guide coverage (post-creation config)
│       ├── admin-login/                       # ── one folder per module/feature ──
│       │   ├── adminLogin.spec.ts            #   test cases ONLY (the thin "controller")
│       │   └── adminLogin.ts                 #   locators + actions (extends utils/base.ts)
│       ├── admin-registration/   ( adminRegistration.spec.ts + adminRegistration.ts )   # register → verify → auth
│       ├── admin-products/       ( adminProducts.spec.ts     + adminProducts.ts )        # CRUD: products/categories/brands/collections/attributes
│       ├── admin-orders/         ( adminOrders.spec.ts       + adminOrders.ts )
│       ├── admin-vendors/        ( … .spec.ts + … .ts )
│       ├── admin-customers/      ( … )
│       ├── admin-subscription-plans/ ( … )   # CRUD
│       ├── admin-payout-requests/ ( … )
│       ├── admin-settings/       ( … )        # general/payment/tax/shipping/notification/…
│       │
│       ├── vendor-login/         ( … )
│       ├── vendor-registration/  ( … )        # "Become a Seller" storefront onboarding
│       ├── vendor-products/      ( … )         # CRUD
│       ├── vendor-coupons/       ( … )         # CRUD
│       ├── vendor-shipping/      ( … )         # preferences/profiles/locations
│       ├── vendor-orders/        ( … )
│       ├── vendor-payout/        ( … )
│       ├── vendor-settings/      ( … )
│       │
│       ├── customer-login/       ( … )
│       ├── customer-registration/ ( … )
│       ├── customer-account/     ( … )         # profile/password/addresses (CRUD)
│       ├── customer-orders/      ( … )
│       ├── customer-wishlist/    ( … )         # CRUD
│       ├── customer-reviews/     ( … )         # CRUD
│       │
│       ├── guest-storefront/     ( … )         # home/shop/store list
│       ├── guest-product-browse/ ( … )         # filters, sort, search, product detail
│       └── guest-checkout/       ( … )          # guest checkout E2E (COD default; card sandbox TBD §20)
│
├── utils/                                     # flat & well-named — scan top-to-bottom
│   ├── base.ts                                # ⟵ MOVED here (was pages/base.ts) — shared BasePage every feature extends
│   ├── globalHelpers.ts                       # ⟵ global helper functions (role-agnostic pure utils) — §13
│   ├── testData.ts                            # Urls read verbatim from .env (ADMIN/VENDOR/CUSTOMER/FLYCOMMERCE) — §3
│   ├── seedData.ts                            # ⟵ Tier-1 fixed fixtures (V0 carry-over) — §12f
│   ├── credentials.ts                         # Perma creds from .env (login creds)
│   ├── dataGenerator.ts                       # Tier-2 special creds: passwords, unique email/name
│   ├── permaUserStore.ts                      # read/write the single permaUsers.json
│   ├── tempMailEmail.ts                       # ported mail gateway (email verification)
│   ├── mediaManager.ts                        # ⟵ V0: WordPress media-library upload-from-URL helper — §13
│   ├── ciLogger.ts                            # ⟵ V0: ciStep(scope,msg) structured CI logs — §13/§16
│   ├── constants.ts                           # routes, timeouts, role enum, toast text
│   └── data/
│       ├── permaUsers.json                    # ONE nested file: 3 Perma users (generated by PreSetup; git-ignored)
│       ├── newAdmin.json · newVendor.json · newCustomer.json   # new-user templates
│       └── index.ts                           # re-exports new* templates
│
├── fixtures/
│   └── fixtures.ts                            # newUsers + permaUsers fixtures
│
├── adapters/                                  # optional (phase 5+): apiClient.ts + rest/mock adapters
│
├── features-map/
│   └── features-map.yml                       # ID-tagged coverage map (§15)
│
└── .auth/                                     # git-ignored: admin.json · vendor.json · customer.json
                                               #  (utils/data/permaUsers.json likewise git-ignored)
```

**Why co-location:** open one folder and you see *everything* for that feature — the test and its page object together. Total isolation; a change a month from now is one folder, not three directories. Adding a feature = add one folder, nothing else to wire.

**File roles — strict separation ("only resource methods in the controller"):**
- `*.spec.ts` = **only the test cases** — the CRUD blocks, `[ID]` titles, assertions, flow. No locators, no implementation.
- `*.ts` (same base name) = the feature's **page object + actions** — `readonly` locators in the constructor, action methods, `extends BasePage` (`utils/base.ts`). SOLID / Action / Adapter live here.

---

## 9. Sharding strategy (dynamic, not hardcoded)

**Your instruction:** keep sharding for parallel runs, but **don't** copy FlyWP's hardcoded approach.

**FlyWP (avoided):** `playwright.config.ts` declares `shard1`…`shard5` projects, each with a hand-written `testMatch` list; adding a test means rebalancing a shard by hand.

**FlyCommerce (adopted):** Playwright's **built-in sharding**:
- Locally: `npx playwright test --shard=1/4`, `--shard=2/4`, … auto-distributes the whole test set evenly — no manual lists.
- CI: a **matrix** spins up N parallel jobs, each passing `--shard=${{ matrix.shard }}/N`.
- Each shard emits a **blob report**; a final `merge-reports` job stitches one HTML report.
- **Role projects + sharding coexist:** projects define *role + storageState + setup dependency*; `--shard` slices the run across machines while honoring those dependencies. Within a shard, `fullyParallel: true` + workers give intra-machine parallelism.
- **PreSetup per machine:** because PreSetup is the `setup` dependency, each shard machine re-runs it first — minting `.auth/*.json` + `permaUsers.json` locally — so every shard has the Perma sessions and identity data it needs.

Two axes of parallelism — shards (across CI jobs) × workers (within a job) — with zero hand-maintained shard membership.

---

## 10. playwright.config.ts (proposed)

```typescript
import { defineConfig, devices } from '@playwright/test';
import { config as dotenvConfig } from 'dotenv';
import { Urls } from './utils/testData';
dotenvConfig();

export default defineConfig({
  testDir: './tests/e2e',
  timeout: process.env.CI ? 120_000 : 90_000,
  expect: { timeout: 30_000 },
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  workers: process.env.CI ? 4 : undefined,        // shards × workers = total parallelism
  reporter: process.env.CI
    ? [['blob'], ['list', { printSteps: true }], ['html', { open: 'never' }]]
    : [['html', { open: 'never' }], ['list']],
  use: {
    trace: process.env.CI ? 'on-first-retry' : 'retain-on-failure',
    screenshot: 'only-on-failure',
    video: process.env.CI ? 'on-first-retry' : 'retain-on-failure',
    headless: true,
    viewport: { width: 1280, height: 720 },
    actionTimeout: 0,
  },
  projects: [
    // 0) BOOTSTRAP chain (cold start, §5.1) — own dependency graph; run via `--project=bootstrap:usersAuth`
    //    (Playwright pulls in 1→6 automatically). Each step early-returns unless BOOTSTRAP=1.
    { name: 'bootstrap:cloudAuth',        testMatch: '_bootstrap/1-cloudAuth.setup.ts' },
    { name: 'bootstrap:marketplaceCreate',testMatch: '_bootstrap/2-marketplaceCreate.setup.ts', dependencies: ['bootstrap:cloudAuth'],
      use: { ...devices['Desktop Chrome'], baseURL: Urls.cloudUrl } },
    { name: 'bootstrap:adminAuth',        testMatch: '_bootstrap/3-adminAuth.setup.ts',         dependencies: ['bootstrap:marketplaceCreate'] },
    { name: 'bootstrap:setupGuide',       testMatch: '_bootstrap/4-setupGuide.setup.ts',        dependencies: ['bootstrap:adminAuth'],
      use: { ...devices['Desktop Chrome'], baseURL: Urls.adminUrl, storageState: '.auth/admin.json' } },
    { name: 'bootstrap:seedData',         testMatch: '_bootstrap/5-seedData.setup.ts',          dependencies: ['bootstrap:setupGuide'],
      use: { ...devices['Desktop Chrome'], baseURL: Urls.adminUrl, storageState: '.auth/admin.json' } },
    { name: 'bootstrap:usersAuth',        testMatch: '_bootstrap/6-usersAuth.setup.ts',         dependencies: ['bootstrap:seedData'] },

    // 1) Persistent-path auth — PreSetup: 3 Perma logins → .auth/*.json + utils/data/permaUsers.json (§5.3)
    { name: 'setup', testMatch: '_preSetup.setup.ts' },

    // 2) Cloud-app feature tests (app.flycommerce.com) — reuse the cloud session
    { name: 'cloud',    testMatch: 'cloud-*/**/*.spec.ts', dependencies: ['setup'],
      use: { ...devices['Desktop Chrome'], baseURL: Urls.cloudUrl,    storageState: '.auth/flycommerce.json' } },

    // 3) Role projects — selected by feature-folder prefix; each reuses a Perma session
    //    (testMatch is relative to testDir './tests/e2e'; baseURL read verbatim from .env — §3)
    { name: 'admin',    testMatch: 'admin-*/**/*.spec.ts',    dependencies: ['setup'],
      use: { ...devices['Desktop Chrome'], baseURL: Urls.adminUrl,    storageState: '.auth/admin.json' } },
    { name: 'vendor',   testMatch: 'vendor-*/**/*.spec.ts',   dependencies: ['setup'],
      use: { ...devices['Desktop Chrome'], baseURL: Urls.vendorUrl,   storageState: '.auth/vendor.json' } },
    { name: 'customer', testMatch: 'customer-*/**/*.spec.ts', dependencies: ['setup'],
      use: { ...devices['Desktop Chrome'], baseURL: Urls.customerUrl, storageState: '.auth/customer.json' } },

    // 4) Guest — clean context, no auth
    { name: 'guest',    testMatch: 'guest-*/**/*.spec.ts',
      use: { ...devices['Desktop Chrome'], baseURL: Urls.customerUrl, storageState: { cookies: [], origins: [] } } },
  ],
  outputDir: 'test-results/',
});
```
> **Two run modes:** cold environment → `BOOTSTRAP=1 npx playwright test --project=bootstrap:usersAuth` once (mints all `.auth/*.json`), then everyday runs use `setup` + the role/guest/cloud projects under dynamic `--shard` (§9). The `admin-setup-guide/` feature tests live under the `admin` project; the `_bootstrap/4-setupGuide.setup.ts` step is the cold-start *action*, not the coverage test.

> **Logged-out specs:** the `*-login` / `*-registration` features start fresh — each spec adds `test.use({ storageState: { cookies: [], origins: [] } })` at file top so it doesn't inherit the Perma session.

---

## 11. Fixtures

Role-authed pages come from the project `storageState` (config-level) — a spec in any `admin-*` folder is *already* an admin. Two small fixtures help specs: **`newUsers`** (runtime-unique payloads for registration/CRUD) and **`permaUsers`** (the PreSetup-captured Perma identity data, loaded from the single JSON):

```typescript
// fixtures/fixtures.ts
import { test as base } from '@playwright/test';
import { newAdmin, newVendor, newCustomer } from '../utils/data';
import { uniqueEmail, generateValidPassword } from '../utils/dataGenerator';
import { loadPermaUsers } from '../utils/permaUserStore';

const buildNewUser = (template: Record<string, unknown>) => ({
  ...template,
  email: uniqueEmail(),               // special cred from utils (temp-mail addressable)
  password: generateValidPassword(),  // special cred from utils
});
const buildAll = () => ({
  admin: buildNewUser(newAdmin),
  vendor: buildNewUser(newVendor),
  customer: buildNewUser(newCustomer),
});

export const test = base.extend<{
  newUsers: ReturnType<typeof buildAll>;
  permaUsers: ReturnType<typeof loadPermaUsers>;
}>({
  newUsers:   async ({}, use) => use(buildAll()),
  permaUsers: async ({}, use) => use(loadPermaUsers()),   // ← PreSetup snapshot, for CRUD specs
});

export { expect } from '@playwright/test';
```

> A CRUD spec then reads e.g. `permaUsers.vendor.storeName` for an assertion — no extra login.

---

## 12. Credentials & test data (.env vs utils vs JSON)

> **Rev 4:** env reflects the **two apps** (§3) and the **two-tier data** model (§12f). `.env-example` is **placeholders only** — V0 leaked real creds into its example file (§A.3); V1 must not.

### a) `.env` — **per-role URLs** (you provide) + login credentials
> Product is **FlyCommerce** (Dokan Cloud retired). Role URLs are supplied **directly** — the admin/vendor/customer URLs changed and are no longer a clean base+slug (§3). `.env-example` ships with **EMPTY** values (V0 leaked real creds — never repeat that, §A.3).
```dotenv
# .env-example  (commit this with EMPTY values; real .env is git-ignored)

# --- Marketplace role URLs (FlyCommerce). YOU provide each one; read verbatim, no slug derivation. ---
ADMIN_URL=''                                    # e.g. https://<slug>.flycom.shop/admin     (React)
VENDOR_URL=''                                   # e.g. https://<slug>.flycom.shop/vendor    (React)
CUSTOMER_URL=''                                 # storefront root, e.g. https://<slug>.flycom.shop  (WordPress)

# --- FlyCommerce Cloud app — provisions marketplaces; only needed for the BOOTSTRAP path (§5.1) ---
FLYCOMMERCE_URL='https://app.flycommerce.com'
# BOOTSTRAP='1'                                 # set to run the cold-start marketplace chain
FLYCOMMERCE_EMAIL=''                            # Cloud app (SuperAdmin/AppAdmin)
FLYCOMMERCE_PASSWORD=''

# --- Perma Admin (marketplace admin) ---
PERMA_ADMIN_EMAIL=''
PERMA_ADMIN_PASSWORD=''

# --- Perma Vendor (admin-provisioned journey actor, §5.2) ---
PERMA_VENDOR_EMAIL=''
PERMA_VENDOR_PASSWORD=''

# --- Perma Customer (admin-provisioned journey actor, §5.2) ---
PERMA_CUSTOMER_EMAIL=''
PERMA_CUSTOMER_PASSWORD=''

# --- Registration / email verification (registration.spec.ts, §6) ---
REGISTRATION_SECRET=''                          # optional invite/secret param, if signup is gated
TEMP_MAIL_API_URL='https://qa-emails.flywp.pro' # ported mail gateway

# --- Guest checkout. Default payment is COD (§15); card sandbox is OPTIONAL/TBD (§20). ---
# PAYMENT_TEST_CARD=''                          # only if a real card sandbox gateway is confirmed
# PAYMENT_TEST_EXP=''
# PAYMENT_TEST_CVC=''

# --- CI failure-email notifications (GitHub Actions secrets only; not needed locally) ---
# SMTP_EMAIL_USERNAME=''                         # Gmail sender (use an App Password)
# SMTP_EMAIL_PASSWORD=''
```
> When you hand over `adminUrl` / `vendorUrl` / `customerUrl`, they drop straight into `ADMIN_URL` / `VENDOR_URL` / `CUSTOMER_URL` — nothing else to wire.

### b) `utils/credentials.ts` — typed reader for Perma creds
```typescript
import { config as dotenvConfig } from 'dotenv';
dotenvConfig();

export const PermaAdmin    = { email: process.env.PERMA_ADMIN_EMAIL ?? '',    password: process.env.PERMA_ADMIN_PASSWORD ?? '' };
export const PermaVendor   = { email: process.env.PERMA_VENDOR_EMAIL ?? '',   password: process.env.PERMA_VENDOR_PASSWORD ?? '' };
export const PermaCustomer = { email: process.env.PERMA_CUSTOMER_EMAIL ?? '', password: process.env.PERMA_CUSTOMER_PASSWORD ?? '' };
```

### c) `utils/dataGenerator.ts` — the **special credentials** (generated)
Ported `generateValidPassword()` + unique helpers so reruns/shards never collide.
```typescript
import { faker } from '@faker-js/faker';
export const generateValidPassword = (): string => { /* ported: ≥1 upper/lower/digit/special, 8–64 */ };
export const uniqueEmail = (tag = 'qa'): string => `flycommerce.${tag}.${Date.now()}.${faker.string.alphanumeric(5)}@flywp.pro`;
export const uniqueName  = (kind: string): string => `qa-${kind}-${faker.string.alphanumeric(6)}`;
```
> Note: `uniqueEmail()` uses the `@flywp.pro` domain so the temp-mail gateway can receive the verification email.

### d) `utils/data/new*.json` — **new-user profile templates** (your "easy access" JSON)
```jsonc
// utils/data/newVendor.json
{
  "firstName": "Arthur",
  "lastName": "Morgan",
  "storeName": "Wild West Store",
  "phone": "+1 123 456 7890",
  "address": { "street": "12 Frontier Rd", "city": "Valentine", "country": "United States", "zip": "10001" }
  // email + password injected at runtime by dataGenerator (the "special creds")
}
```

### e) `utils/data/permaUsers.json` — **Perma user runtime data** (ONE nested JSON, generated by PreSetup)
A single file holding all three roles, nested — written once per run by `preSetup.setup.ts`, read by the fixed CRUD specs via `utils/permaUserStore.ts`. **Git-ignored** (captured live each run; regenerated per shard machine). *No per-role files — one nested document.*
```jsonc
// utils/data/permaUsers.json  (shape — values captured at login)
{
  "generatedAt": "2026-06-09T06:00:00.000Z",
  "baseUrl": "https://<slug>.flycom.shop",
  "admin": {
    "email": "perma-admin@example.com",
    "name": "Nurul Amin",
    "marketplaceName": "Ratul's Den",
    "dashboardUrl": "https://<slug>.flycom.shop/admin",
    "storageState": ".auth/admin.json"
  },
  "vendor": {
    "email": "perma-vendor@example.com",
    "name": "Arthur Mogan",
    "storeName": "Arthur Mogan - Wild West Store",
    "dashboardUrl": "https://<slug>.flycom.shop/vendor",
    "storageState": ".auth/vendor.json"
  },
  "customer": {
    "email": "wedevs.testing1@gmail.com",
    "name": "John Wick",
    "accountUrl": "https://<slug>.flycom.shop/customers/account",
    "storageState": ".auth/customer.json"
  }
}
```
The read/write helper lives under `utils/` and always targets the **one** file (never per-role files):
```typescript
// utils/permaUserStore.ts
import * as fs from 'fs';
import * as path from 'path';

export type PermaRole = 'admin' | 'vendor' | 'customer';
const FILE = path.join(__dirname, 'data', 'permaUsers.json');

/** Merge one role's captured data into the single nested JSON (called by preSetup). */
export const savePermaUser = (role: PermaRole, data: Record<string, unknown>): void => {
  const current = fs.existsSync(FILE) ? JSON.parse(fs.readFileSync(FILE, 'utf-8')) : {};
  current[role] = { ...(current[role] ?? {}), ...data };
  fs.writeFileSync(FILE, JSON.stringify(current, null, 2));   // pretty-printed, 2-space, nested
};

export const loadPermaUsers = ()             => JSON.parse(fs.readFileSync(FILE, 'utf-8'));
export const getPermaUser   = (r: PermaRole) => loadPermaUsers()[r];
```

### f) Two-tier test data (ported from V0 — keep this split)
V0's most reusable data idea (§A.1). Two clearly separated tiers, never mixed:

| Tier | Lives in | Lifetime | Used by |
|---|---|---|---|
| **Tier 1 — fixed `SeedData`** | `utils/seedData.ts` (e.g. `Automation Brand/Category/Collection/Attribute`, journey `product`) | **Permanent** — created once by the bootstrap/seed step, **never deleted** by any test | Journey tests that need a *stable dependency* (vendor creates `SeedData.product` → customer buys it) |
| **Tier 2 — faker random** | `utils/dataGenerator.ts` (§12c) | **Ephemeral** — created and **deleted within one CRUD lifecycle** (§7) | Every mutating CRUD spec; uniqueness avoids parallel/shard collisions |

```typescript
// utils/seedData.ts  — Tier 1: fixed, permanent fixtures (the "stable backdrop")
export const SeedData = {
  brand:      { name: 'Automation Brand',      description: 'Fixed brand for journey tests',      imageUrl: '<url>' },
  category:   { name: 'Automation Category',   description: 'Fixed category for journey tests' },
  collection: { name: 'Automation Collection', description: 'Fixed collection for journey tests', imageUrl: '<url>' },
  attribute:  { name: 'Automation Size', type: 'Multiselect', options: ['S', 'M', 'L', 'XL'] },
  product:    { name: 'Automation Product', price: '1200' },   // vendor creates, customer buys
} as const;
```
> **Rule:** CRUD specs (§7) use **Tier 2** so they can safely delete their own entities. Journey specs read **Tier 1** for a dependency that must outlive any single test. Never delete a Tier-1 entity.

---

## 13. Base page port

Port `BasePage` from `FLYWP-Automation-Rat/e2e/pages/base.ts` **into `utils/base.ts`** (no central `pages/` dir). Every feature's co-located `*.ts` does `extends BasePage`.

**Keep (generic robustness):** `assertionValidate`, `validateAndClick`, `validateAndClickByText`, `validateAndGetText`, `validateAndClickAny`, `validateAndFillStrings`, `validateAndFillNumbers`, `validateAndCheckBox`, `waitforLocator`, `waitforLocatorAndClick`, `matchToastNotifications`, `validate403ForbiddenPage`, `validate404NotFoundPage`.

**Drop (FlyWP-specific):** `switchTeam`, `TeamIds`, `extractServerIdFromRedirect`, `extractSiteIdFromRedirect`, `getServersFromResponse`, `getSitesFromResponse`, `installPlugin`.

**Add (FlyCommerce-generic):**
- `expectToast(message)` — assert the toast/snackbar text (commerce is toast-heavy: "Brand created successfully.", "Order updated").
- `expectUrl(path)` — `waitForURL` wrapper for nav assertions.
- `dismissChatWidgets()` / `dismissAnnouncement()` — close the optional chat widget + promo banners so they don't overlay click targets (**absorbs V0's `ChatManager`**, §A.1). Call in role `beforeEach`.
- `acceptPrivacyPolicyIfPresent()` — optional click of the storefront/vendor "Accept" gate (§3.1).
- `selectFromCombobox(label, option)` — for the **React-Select** search-select dropdowns (Brand, Collection, Category, Vendor, "Sold By"). V0 confirmed these are the brittle spots; isolate the handling here.
- `openInNewTab(trigger)` → `Promise<Page>` — `context.waitForEvent('page')` wrapper for the **multi-tab** onboarding ("Go to Dashboard" / "Preview Store" open new tabs, §14).

> Locators follow the CLAUDE.md hierarchy: `getByRole` → `getByLabel` → `getByPlaceholder` → `getByText` → `getByTestId` → CSS → XPath. **Caveat (V0):** the React surfaces (Cloud app, Admin, Vendor) are semantic-friendly — lean on `getByRole`/`getByLabel`. The **WordPress storefront** and the **WP media library** are the documented exceptions where ids/CSS are unavoidable (§3.1).

### Composition helpers (not `BasePage` subclasses) — ported from V0 `pages/common/`
Keep these as **standalone helpers a feature object composes in**, exactly as V0 did (`new MediaManager(page)`):
- `utils/mediaManager.ts` — **`MediaManager.uploadFromURL(url)`**: drives the WordPress media-library dialog (Insert Media → Upload Files → Add from URL → fill URL → Add media → Attachment Details → Select). Reused by any image step (brand, collection, product). **Port verbatim** — this flow is non-obvious and already solved.
- `utils/ciLogger.ts` — **`ciStep(scope, message)`** → `[timestamp] [scope] message`. Call at every workflow-critical step; makes phase/bootstrap failures readable in CI (§16). Tiny, zero-dep — port verbatim.

### Global helpers — `utils/globalHelpers.ts`
Standalone, role-agnostic **pure functions** shared across features (not tied to a page). Keep them tiny and obviously named:
```typescript
// utils/globalHelpers.ts
export const parsePrice = (text: string): number => Number(text.replace(/[^0-9.]/g, ''));   // '৳190.00' → 190
export const todayISO   = (): string => new Date().toISOString().slice(0, 10);
export const slugify    = (s: string): string => s.toLowerCase().trim().replace(/\s+/g, '-');
export const retry      = async <T>(fn: () => Promise<T>, times = 2): Promise<T> => { /* small retry wrapper */ };
```
> Split the two cleanly: `BasePage` (`utils/base.ts`) holds **page-interaction** helpers (click/fill/wait/assert); `globalHelpers.ts` holds **data/pure** helpers. Don't mix them.

---

## 14. Robustness — "handlers for every case"

| Case | Handling |
|---|---|
| **Multi-tab onboarding** (V0) — "Go to Dashboard"/"Preview Store" open new tabs | `openInNewTab(trigger)` (§13): `context.waitForEvent('page')`, then assert on the returned popup `Page`. |
| **WordPress media-library upload** (V0) | `MediaManager.uploadFromURL()` (§13) drives the full WP dialog with web-first waits — never a fixed sleep. |
| **Privacy-policy "Accept" gate** (V0) on vendor/customer login | `acceptPrivacyPolicyIfPresent()` — optional click guarded by `isVisible({timeout:2000}).catch(()=>false)`. |
| **Slow marketplace provisioning** (V0, ~180s, "Hold tight…") | Per-step `setTimeout`/config timeout; wait on the progress→Congratulations transition, not a sleep. |
| **WordPress storefront vs React dashboards** | Use the §3.1 locator set per surface; don't assume `getByRole` works on the WP storefront. |
| **Env-aware URL assertions** (V0) | Assert storefront host derived from `Urls.storeUrl`, never a hardcoded prod/staging domain. |
| **Promo/announcement banners + chat widget** overlaying UI | `dismissChatWidgets()`/`dismissAnnouncement()` in `BasePage` (absorbs V0 `ChatManager`), called in role `beforeEach`/setup. |
| **Toast-driven feedback** | `expectToast()` waits then asserts — never a fixed sleep. |
| **React-Select search dropdowns** (Brand/Collection/Category/Vendor) | `selectFromCombobox()`: open → type → pick by role/text. V0's most brittle area — isolate here. |
| **Async list refreshes** (products/orders tables re-fetch) | `waitForResponse` on the API call, or `expect(row).toBeVisible()` (auto-wait). |
| **Currency/locale** (৳ BDT on staging) | Never hardcode currency symbols in assertions; assert numeric value or tolerant matcher. |
| **CRUD clean slate** | `afterAll` best-effort delete guarantees teardown even on mid-lifecycle failure (§7). |
| **Auth expiry mid-run** | Setup project re-mints `.auth/*.json` at run start; `retries: 1` absorbs transient drops. |
| **Missing creds / auth file** (V0) | Setup + fixtures **skip gracefully** (logged `ciStep`) instead of hard-failing, so partial local runs still work. |
| **Email verification latency** | Temp-mail poller with timeout + retry loop (ported) — only on `registration.spec.ts`, off the journey critical path (§5.2). |
| **Parallel data collisions** | Perma users read-mostly; Tier-2 entities faker-named; new-user emails timestamp-unique per shard. |
| **Checkout payment** | **COD is the default** placed-order path (§15); assert order confirmation + My Orders. Card sandbox optional/TBD (§20). |
| **Slow navigations** | Central `timeout`/`expect.timeout` in config — never inline `waitForTimeout`. |

---

## 15. Test surface mapping (menu → specs)

Derived from the menus + screenshots. Each row = a **feature folder** `tests/e2e/<role>-<feature>/` (spec + co-located `.ts`). **Mutating features follow the §7 CRUD lifecycle.** Read-only ones do Read/Validate. Every `test()` is `[ID]`-tagged and tracked in `features-map.yml` (format at the end of this section).

### Cloud app — `tests/e2e/cloud-*/` (app.flycommerce.com) — *V0 carry-over (§A.1)*
| Spec | Covers | Shape |
|---|---|---|
| `login.spec.ts` | Cloud app sign-in → "My Stores" | assert |
| `marketplaceOnboarding.spec.ts` | "Create New Store" 4-step wizard → provisioning ("Hold tight…") → Congratulations → multi-tab Dashboard/Preview | flow |
| `stores.spec.ts` | My Stores list / manage | read |
> The cold-start **action** of creating a marketplace lives in `_bootstrap/` (§5.1); these `cloud-*` specs are the **coverage** of that surface as a feature.

### Admin — `tests/e2e/admin-*/`
| Spec | Covers | Shape |
|---|---|---|
| `login.spec.ts` | valid / invalid / validation | assert |
| `registration.spec.ts` | signup → email verify → authenticate | flow |
| `dashboard.spec.ts` | KPI cards, sales report, top products | read |
| `setupGuide.spec.ts` | post-creation setup guide: General, Brand, **Payment (COD)**, Payout, Shipping (`admin-setup-guide/`, V0) | flow |
| `products.spec.ts` | All Products + Categories + Brands + Collections + Attributes (images via WP `MediaManager`) | **CRUD** |
| `productModeration.spec.ts` | Questions & Answers, Reviews | CRUD-lite |
| `orders.spec.ts` | All Orders list/detail, status changes | CRUD-lite |
| `vendors.spec.ts` | vendors list, approve/suspend | CRUD-lite |
| `customers.spec.ts` | customers list/detail | read |
| `subscriptionPlans.spec.ts` | plans | **CRUD** |
| `payoutRequests.spec.ts` | payout request review | flow |
| `blogs.spec.ts` · `abuseReports.spec.ts` | content + moderation | CRUD / read |
| `designs.spec.ts` | Pages, Themes | **CRUD** (pages) |
| `settings.spec.ts` | General, Team, Billing, Payment, Payout, Shipping, Notification, Tax, SEO, AI, Policies, Checkout, URL Redirects | update+validate |

### Vendor — `tests/e2e/vendor-*/`
| Spec | Covers | Shape |
|---|---|---|
| `login.spec.ts` / `registration.spec.ts` | vendor auth + **Become a Seller** onboarding | flow |
| `dashboard.spec.ts` | earnings, orders, top products, setup-guide | read |
| `products.spec.ts` | All Products, add/edit, Q&A, Reviews | **CRUD** |
| `orders.spec.ts` | order list/detail, fulfilment | CRUD-lite |
| `shipping.spec.ts` | Preferences, Profiles, Locations | **CRUD** |
| `coupons.spec.ts` | coupon | **CRUD** |
| `payout.spec.ts` | payout request | flow |
| `settings.spec.ts` | General, Team, Payment, Payout, Plans & Bills | update+validate |

### Customer — `tests/e2e/customer-*/` (authed storefront)
| Spec | Covers | Shape |
|---|---|---|
| `login.spec.ts` / `registration.spec.ts` | customer auth | flow |
| `account.spec.ts` | Dashboard, Account Details, Profile, Password & Security, Addresses, Tax Exemption | **CRUD** (addresses/profile) |
| `orders.spec.ts` | order history, detail, statuses | read |
| `wishlist.spec.ts` | Wishlist, Lists, Downloads | **CRUD** |
| `reviews.spec.ts` | leave/view reviews | **CRUD** |

### Guest — `tests/e2e/guest-*/` (unauthenticated storefront)
| Spec | Covers | Shape |
|---|---|---|
| `storefront.spec.ts` | Home, Shop, Store List, footer policy pages | read |
| `productBrowse.spec.ts` | filter price/rating/availability, sort, search, product detail | read |
| `checkout.spec.ts` | **guest checkout end-to-end** — contact → shipping → **COD** → order confirmation → My Orders (V0 proven). Card sandbox optional/TBD (§20) | flow |

> **Checkout note (V0):** the working end-to-end path is **Cash on Delivery**, on the WordPress storefront wizard (contact → shipping → orders → payment → confirmation). A logged-in `customer-*` variant of this journey also exists; the guest variant just starts from a clean context.

### `features-map.yml` — ID-tagged coverage map (format)
Every spec is one `- page:` block; every `test()` is an `'[ID00X] action': true|false` entry — **`true` = implemented**, **`false` = skipped/pending** (`test.describe.skip`). The `[ID]` + clear action name gives instant navigation, exactly like your FlyWP map. CRUD-ordered within each block.

```yaml
# Admin — Login
- page: 'adminLogin.spec.ts'
  features:
    '[L001] userLogin': true
    '[L002] userLogout': true

# Admin — New Marketplace Registration (email-verified)
- page: 'adminRegistration.spec.ts'
  features:
    '[R001] userRegistration': true
    '[R002] userRegistrationVerification': true
    '[R003] newUserAuthentication': true

# Admin — Product CRUD
- page: 'adminProducts.spec.ts'
  features:
    # Product
    '[AP001] createProduct': true
    '[AP002] validateProduct': true
    '[AP003] updateProduct': true
    '[AP004] validateUpdatedProduct': true
    '[AP005] deleteProduct': true
    # Category
    '[AP006] createCategory': true
    '[AP007] validateCategory': true
    '[AP008] deleteCategory': true
    # Brand (test.describe.skip — pending)
    '[AP009] createBrand': false
    '[AP010] validateBrand': false
    '[AP011] deleteBrand': false

# Vendor — Product CRUD
- page: 'vendorProducts.spec.ts'
  features:
    '[VP001] createProduct': true
    '[VP002] validateProduct': true
    '[VP003] updateProduct': true
    '[VP004] validateUpdatedProduct': true
    '[VP005] deleteProduct': true

# Vendor — Coupon CRUD
- page: 'vendorCoupons.spec.ts'
  features:
    '[VC001] createCoupon': true
    '[VC002] validateCoupon': true
    '[VC003] updateCoupon': true
    '[VC004] validateUpdatedCoupon': true
    '[VC005] deleteCoupon': true

# Customer — Account & Addresses (CRUD)
- page: 'customerAccount.spec.ts'
  features:
    '[CA001] updateProfile': true
    '[CA002] validateUpdatedProfile': true
    '[CA003] addAddress': true
    '[CA004] validateAddress': true
    '[CA005] updateAddress': true
    '[CA006] validateUpdatedAddress': true
    '[CA007] deleteAddress': true

# Guest — Checkout (end-to-end, COD default; card sandbox TBD §20)
- page: 'guestCheckout.spec.ts'
  features:
    '[GC001] addToCart': true
    '[GC002] validateCart': true
    '[GC003] checkoutAsGuest': true
    '[GC004] placeOrderCOD': true
    '[GC005] validateOrderConfirmation': true
```
> **Action naming (generic):** `actionName` is camelCase and **equals the co-located POM method name** (`createProduct` ↔ `createProduct()`). Role stays **implicit** — it's already in the folder, the `- page:` spec name, and the ID prefix — so never `adminCreateProduct` or `createProduct: Admin`. Add a **`: Variant`** suffix only for genuine sub-cases within a spec (e.g. product type `'[VP001] createProduct: Standard'` / `'[VP003] createProduct: Digital'`).
>
> **ID prefixes:** `L`/`R` (auth), `AP`/`VP` (admin/vendor product), `VC` (vendor coupon), `CA` (customer account), `GC` (guest checkout) — extend one prefix per feature.

---

## 16. CI/CD — GitHub Actions with matrix sharding

`.github/workflows/flycommerce_e2e.yml` — **dynamic** sharding via matrix (no hardcoded shard projects). Fan-out test jobs → merge reports.

```yaml
# =============================================================================
#  FlyCommerce — End-to-End (Playwright) CI
# -----------------------------------------------------------------------------
#  Strategy: dynamic sharding via Playwright's native `--shard` flag.
#    • test          → fans the suite out across a MATRIX of parallel shard jobs
#    • merge-report  → stitches every shard's blob report into ONE HTML report
#  To scale parallelism, change the matrix list AND the `/N` denominator only.
# =============================================================================

name: FlyCommerce E2E

# -----------------------------------------------------------------------------
#  Triggers
# -----------------------------------------------------------------------------
on:
  workflow_dispatch:                 # manual "Run workflow" button (Actions tab)
  schedule:
    - cron: '0 0 * * 1'              # weekly — Mon 00:00 UTC (06:00 Asia/Dhaka)
  push:
    branches: [main]                 # on every push to main

# -----------------------------------------------------------------------------
#  Environment — secrets from repo Settings → Secrets and variables → Actions.
#  Keep this list in sync with utils/credentials.ts and .env-example.
# -----------------------------------------------------------------------------
env:
  CI: true

  # --- Marketplace role URLs (FlyCommerce); provided per-role, read verbatim (§3/§12a) ---
  ADMIN_URL:               ${{ secrets.ADMIN_URL }}
  VENDOR_URL:              ${{ secrets.VENDOR_URL }}
  CUSTOMER_URL:            ${{ secrets.CUSTOMER_URL }}

  # --- Cloud app (bootstrap path only, §5.1) ---
  FLYCOMMERCE_URL:         ${{ secrets.FLYCOMMERCE_URL }}       # default https://app.flycommerce.com
  FLYCOMMERCE_EMAIL:       ${{ secrets.FLYCOMMERCE_EMAIL }}
  FLYCOMMERCE_PASSWORD:    ${{ secrets.FLYCOMMERCE_PASSWORD }}

  # --- Perma users ---
  PERMA_ADMIN_EMAIL:       ${{ secrets.PERMA_ADMIN_EMAIL }}
  PERMA_ADMIN_PASSWORD:    ${{ secrets.PERMA_ADMIN_PASSWORD }}
  PERMA_VENDOR_EMAIL:      ${{ secrets.PERMA_VENDOR_EMAIL }}
  PERMA_VENDOR_PASSWORD:   ${{ secrets.PERMA_VENDOR_PASSWORD }}
  PERMA_CUSTOMER_EMAIL:    ${{ secrets.PERMA_CUSTOMER_EMAIL }}
  PERMA_CUSTOMER_PASSWORD: ${{ secrets.PERMA_CUSTOMER_PASSWORD }}

  # --- Registration / email verification ---
  REGISTRATION_SECRET:     ${{ secrets.REGISTRATION_SECRET }}   # optional; blank if signup ungated
  TEMP_MAIL_API_URL:       ${{ secrets.TEMP_MAIL_API_URL }}     # temp-mail gateway base URL

  # --- Guest checkout: default is COD (no secret needed). Card sandbox optional/TBD (§20). ---
  # PAYMENT_TEST_CARD:     ${{ secrets.PAYMENT_TEST_CARD }}     # only if a real sandbox gateway is confirmed

  # --- Email notification (failure alerts) ---
  SMTP_EMAIL_USERNAME:     ${{ secrets.SMTP_EMAIL_USERNAME }}   # Gmail sender (App Password account)
  SMTP_EMAIL_PASSWORD:     ${{ secrets.SMTP_EMAIL_PASSWORD }}

jobs:
  # ===========================================================================
  #  JOB 1 — test: run the suite, split across N parallel shards
  # ===========================================================================
  test:
    name: Test (shard ${{ matrix.shard }}/4)
    runs-on: ubuntu-latest
    timeout-minutes: 45

    strategy:
      fail-fast: false                # a failing shard must NOT cancel the others
      matrix:
        shard: [1, 2, 3, 4]           # ← change count to scale (also update `/4` below)

    steps:
      # --- Checkout & toolchain ------------------------------------------------
      - name: Checkout code
        uses: actions/checkout@v4

      - name: Setup Node.js
        uses: actions/setup-node@v4
        with:
          node-version: 22

      # --- Install dependencies & browser -------------------------------------
      - name: Install dependencies
        run: npm ci

      - name: Install Playwright (Chromium + OS deps)
        run: npx playwright install chromium --with-deps

      # --- Run this shard's slice of the test set -----------------------------
      - name: Run Playwright tests — shard ${{ matrix.shard }}/4
        run: npx playwright test --shard=${{ matrix.shard }}/4

      # --- Persist this shard's blob report for the merge job -----------------
      - name: Upload blob report
        if: always()                  # upload even when tests fail
        uses: actions/upload-artifact@v4
        with:
          name: blob-report-${{ matrix.shard }}
          path: blob-report
          retention-days: 3

  # ===========================================================================
  #  JOB 2 — merge-report: combine all shard blobs into one HTML report
  # ===========================================================================
  merge-report:
    name: Merge reports
    if: always()                      # run even if some shards failed
    needs: [test]                     # wait for every shard to finish
    runs-on: ubuntu-latest
    steps:
      # --- Checkout & toolchain ------------------------------------------------
      - name: Checkout code
        uses: actions/checkout@v4

      - name: Setup Node.js
        uses: actions/setup-node@v4
        with:
          node-version: 22

      - name: Install dependencies
        run: npm ci

      # --- Pull every shard's blob report into one folder ---------------------
      - name: Download all blob reports
        uses: actions/download-artifact@v4
        with:
          path: all-blob-reports
          pattern: blob-report-*
          merge-multiple: true

      # --- Stitch them into a single HTML report ------------------------------
      - name: Merge into HTML report
        run: npx playwright merge-reports --reporter html ./all-blob-reports

      # --- Publish the combined report ----------------------------------------
      - name: Upload merged HTML report
        uses: actions/upload-artifact@v4
        with:
          name: html-report
          path: playwright-report
          retention-days: 7

  # ===========================================================================
  #  JOB 3 — notify-failure: email the team when the run fails
  # ===========================================================================
  notify-failure:
    name: Notify on failure
    if: failure()                     # fires ONLY when a shard (or the merge) failed
    needs: [test, merge-report]       # wait for the run to settle before alerting
    runs-on: ubuntu-latest
    steps:
      - name: Send failure email
        uses: dawidd6/action-send-mail@v3
        with:
          server_address: smtp.gmail.com
          server_port: 465
          username: ${{ secrets.SMTP_EMAIL_USERNAME }}   # Gmail account (use an App Password)
          password: ${{ secrets.SMTP_EMAIL_PASSWORD }}
          subject: "❌ FlyCommerce E2E failed — ${{ github.repository }} (run #${{ github.run_number }})"
          to: nurulaminratulqa@gmail.com
          from: FlyCommerce QA <${{ secrets.SMTP_EMAIL_USERNAME }}>
          body: |
            FlyCommerce E2E run FAILED.

            Repo:    ${{ github.repository }}
            Branch:  ${{ github.ref_name }}
            Commit:  ${{ github.sha }}
            Trigger: ${{ github.event_name }}

            Report & logs:
            ${{ github.server_url }}/${{ github.repository }}/actions/runs/${{ github.run_id }}
```

> Scaling shards = change `matrix.shard` (and the `/N`) in one place. This is the key win over FlyWP's hand-listed shards.

> **Carry over from V0:** keep `ciStep(scope,msg)` logs in every workflow-critical step, and add a **GitHub job-summary table** (Total/Passed/Failed/Flaky/Skipped/Duration) in the `merge-report` job — parse the merged JSON and `appendFileSync(GITHUB_STEP_SUMMARY, …)`. V0's per-phase summary was excellent triage; under dynamic sharding it summarizes the **merged** report instead of per-phase blobs.

---

## 17. package.json scripts

```jsonc
{
  "scripts": {
    "test":          "playwright test",
    "test:admin":    "playwright test --project=admin",
    "test:vendor":   "playwright test --project=vendor",
    "test:customer": "playwright test --project=customer",
    "test:guest":    "playwright test --project=guest",
    "test:headed":   "playwright test --headed --workers=1",
    "test:ui":       "playwright test --ui",
    "test:shard":    "playwright test --shard=${SHARD:-1}/${SHARDS:-4}",
    "merge-report":  "playwright merge-reports --reporter html ./all-blob-reports",
    "report":        "playwright show-report"
  }
}
```
No `test:shard1..5`. Sharding is a runtime flag, not a baked-in project.

---

## 18. Naming & coding conventions

Inherited from your global `CLAUDE.md` + FlyWP `CLAUDE.md`:
- **Locator hierarchy:** `getByRole` first; XPath last resort.
- **Web-first assertions** (`toBeVisible`, `toHaveText`) — auto-wait. No raw `assert`.
- **No** `waitForTimeout`; condition-based waits only.
- **CRUD lifecycle** is the default shape for mutating features (§7).
- **Test names:** `'should [expected behavior] when [condition]'`.
- **Co-located feature modules:** one folder per feature under `tests/e2e/`; `<feature>.spec.ts` (test cases only) + `<feature>.ts` (POM: `readonly` locators in constructor, action methods, `extends BasePage`). Assertions stay in the spec.
- **Thin controller** ("only resource methods in the controller"): no locators or implementation in `*.spec.ts` — those live in the feature `.ts`.
- **TS strict**, no `any`; `camelCase` / `PascalCase` / `SCREAMING_SNAKE_CASE`.
- **Strings:** single quotes outer, double inside XPath, template literals for interpolation.
- **features-map.yml updated** on every new spec/`test()` — `[ID]`-tagged, CRUD-ordered (§15).
- **Action names are generic** — `actionName` = the POM method name; role stays implicit (folder/spec/ID already carry it). Qualify only real sub-cases with `: Variant` (e.g. `createProduct: Standard`), never with the role.
- **Reuse first** — no new abstraction if a `BasePage` / `globalHelpers` util or existing feature object already fits.
- **Stupid-simple & maintainable** — meaningful, simple function names; obvious a month later; no over-engineering.

---

## 19. Phased implementation roadmap

| Phase | Deliverable | Outcome |
|---|---|---|
| **0 — Skeleton + repo** | `git init` standalone repo; `tests/e2e/` + `utils/` (incl. `base.ts`, `globalHelpers.ts`) + `fixtures/`; `package.json`, `tsconfig`, eslint/prettier, **placeholder** `.env-example`; ported `BasePage` + `tempMailEmail`; **V0 carry-over: `ciLogger.ts`, `mediaManager.ts`, `seedData.ts` (Tier-1), `ChatManager`→`BasePage`** (§A.1); empty `features-map.yml` | `npm ci` works; `utils/base.ts` compiles |
| **1 — Auth foundation (persistent)** | `_preSetup.setup.ts` + `playwright.config.ts` (role + `cloud` projects by folder-prefix + storageState; baseURL from `ADMIN_URL`/`VENDOR_URL`/`CUSTOMER_URL`) + `credentials.ts` + `cloud-login`/`admin-login`/`vendor-login`/`customer-login` modules with the §3.1 real locators | All Perma logins green; one smoke feature per surface passes against a stored session |
| **1.5 — Marketplace bootstrap (cold start)** | `_bootstrap/` chain B1–B6 as dependency-ordered setup projects (§5.1) + `cloud-marketplace`/`admin-setup-guide` feature modules; `BOOTSTRAP=1` gating | `BOOTSTRAP=1 … --project=bootstrap:usersAuth` mints all `.auth/*.json` on a fresh host; multi-tab + slow-provisioning handled |
| **2 — Registration + data** | `registration.spec.ts` ×3 (email-verified; vendor via Become a Seller), `new*.json`, `dataGenerator`, fixtures | New Admin/Vendor/Customer register + verify end-to-end |
| **3 — Core CRUD coverage** | Products (admin+vendor), Coupons, Shipping, Customer account/addresses, Guest browse + **guest checkout** | Real regression coverage; full CRUD lifecycles; parallel & sharded locally |
| **4 — CI** | `flycommerce_e2e.yml`, secrets wired, matrix shards + merge-report + failure email | Green sharded run in GitHub Actions; email alert on failure |
| **5 — Hardening** | API adapters for fast CRUD setup/teardown, optional reporters/summary, deeper settings/payout | Faster fixtures, richer reports |

> Recommended: build **Phase 0 + 1** first, you review a real green run, then proceed.

---

## 20. Resolved decisions & remaining confirmations

### ✅ Resolved (Rev 4 — reconciled with V0 field results)
| Topic | Decision |
|---|---|
| **Product naming** | **FlyCommerce** — "Dokan Cloud" / `dokandev` is retired everywhere (code, env, docs). |
| **Architecture** | **Two apps** (§3): Cloud app `app.flycommerce.com` provisions marketplaces; each marketplace is a subdomain hosting React `/admin` + `/vendor` and a **WordPress storefront**. |
| **Repo** | New **standalone** Git repo (`.github/` at root; `git init`) — implemented fresh in the **V1** folder. |
| **Role URLs** | **Provided per-role, read verbatim** from `.env`: `ADMIN_URL`, `VENDOR_URL`, `CUSTOMER_URL` (+ `FLYCOMMERCE_URL`). No base+slug derivation (URLs changed — §3/§12a). *You supply the three URLs.* |
| **Perma users** | Marketplace **Perma Admin** pre-exists; **journey Vendor & Customer are admin-provisioned** with explicit passwords (§5.2). `.env` holds `PERMA_*` creds — you fill them. Two run modes: **persistent** (default) vs **bootstrap** (`BOOTSTRAP=1`, §5.1). |
| **Data isolation** | **Full CRUD lifecycle** for mutating tests: Create → Read/Validate → Update → Validate-Update → Delete (Tier-2 faker data). **Tier-1 `SeedData`** fixtures are permanent journey deps, never deleted (§12f). |
| **Registration gating** | **Email-verified** `registration.spec.ts` via `tempMailEmail.ts` is a **feature test**, off the journey critical path (§5.2). Vendor "Become a Seller" storefront onboarding covered as a registration flow; journey vendor stays admin-provisioned. |
| **Guest checkout** | **Allowed without an account**, end-to-end on the WordPress wizard; **Cash on Delivery (COD)** is the placed-order assertion (V0-proven). |
| **Payment** | **COD by default.** Card sandbox (`4242…`) is **optional/TBD** — only wired once a real sandbox gateway is confirmed (env vars commented out in §12a). |
| **Customer account path** | Confirmed **`/customers/account`**. |
| **Secrets hygiene** | `.env-example` ships **empty/placeholder** — never commit real creds (V0 regression to avoid, §A.3). |

### ◻️ Tuned on first run (non-blocking — defaults already set)
1. **Admin/Vendor/Customer URLs** — you provide them; drop straight into `ADMIN_URL`/`VENDOR_URL`/`CUSTOMER_URL`.
2. **Verify-link URL pattern** for FlyCommerce emails — captured from a real verification email on the first registration run; the temp-mail regex is updated then.
3. **Registration secret/invite param** — no secret expected; left as optional `REGISTRATION_SECRET` (blank). Wire in only if signup turns out gated.
4. **Card payment sandbox** — confirm whether a real card gateway sandbox exists; until then COD is the canonical checkout path.

---

*End of plan (Rev 3). On your go-ahead, I'll scaffold Phase 0 + 1 — standalone repo, `tests/e2e/` feature folders, `utils/base.ts` + `globalHelpers.ts`, `_preSetup.setup.ts`, role projects, and a smoke feature per role — then produce a first green run.*
