# FlyCommerce — E2E Automation (V1)

Playwright + TypeScript end-to-end suite for **FlyCommerce**, implemented from
[`QA_LEAD_PLAN.md`](./QA_LEAD_PLAN.md) (the authoritative blueprint). Per-feature
co-located Page Objects, a shared `BasePage`, role projects + dynamic sharding.

> **Product shape:** two apps. The Cloud app (`app.flycommerce.com`) provisions a
> marketplace; the marketplace lives on a `*.flycom.shop` subdomain hosting React
> `/admin` + `/vendor` and a **WordPress** storefront (customer/guest). See §3 of the plan.

## Quick start

```bash
npm install
npx playwright install chromium
cp .env-example .env        # then fill in ADMIN_URL / VENDOR_URL / CUSTOMER_URL + creds
npm run typecheck           # tsc --noEmit
```

## Running

Two modes (see §5 of the plan):

```bash
# Persistent (default) — Perma users already exist; PreSetup logs them in, then run tests.
npm test                                   # whole suite
npm run test:admin                         # one role project
SHARD=1 SHARDS=4 npm run test:shard        # dynamic sharding

# Bootstrap (cold start) — no marketplace yet; create one + mint all sessions, once.
BOOTSTRAP=1 npx playwright test --project=bootstrap:usersAuth
```

## Layout

```
tests/e2e/<role>-<feature>/   feature folder: <feature>.spec.ts (cases) + <feature>.ts (POM)
  _preSetup.setup.ts          persistent-path auth → .auth/*.json + permaUsers.json
  _bootstrap/                  cold-start marketplace chain (gated by BOOTSTRAP=1)
utils/                         base.ts (BasePage), ciLogger, mediaManager, testData, seedData, …
fixtures/fixtures.ts          newUsers + permaUsers fixtures
features-map/features-map.yml  ID-tagged coverage map
```

## Status

- **Phase 0 + 1 scaffolded:** project skeleton, `utils/` (incl. ported `BasePage`,
  `ciLogger`, `mediaManager`, `tempMailEmail`), fixtures, config (bootstrap + role
  projects), and the four `*-login` feature modules with the real per-surface locators.
- **Next:** Phase 1.5 bootstrap chain, then Phase 3 CRUD coverage (see the plan's roadmap, §19).
