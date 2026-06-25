import { defineConfig, devices } from '@playwright/test';
import { config as dotenvConfig } from 'dotenv';
import { Urls } from './utils/testData';

dotenvConfig();

/**
 * FlyCommerce E2E — Playwright config (§10).
 *
 * Two run modes:
 *   • Persistent (default): `setup` (_preSetup) logs in the Perma users → role/guest/cloud
 *     projects reuse the stored sessions. Run the whole set under dynamic `--shard`.
 *   • Bootstrap (cold start): `BOOTSTRAP=1 npx playwright test --project=bootstrap:usersAuth`
 *     runs the ordered chain (1→6) once to mint a marketplace + all .auth/*.json (§5.1).
 */
export default defineConfig({
  testDir: './tests/e2e',
  timeout: process.env.CI ? 120_000 : 90_000,
  expect: { timeout: 30_000 },
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  workers: process.env.CI ? 4 : undefined, // shards × workers = total parallelism
  reporter: process.env.CI
    ? [['blob'], ['list', { printSteps: true }], ['html', { open: 'never' }]]
    : [['html', { open: 'never' }], ['list']],
  use: {
    trace: process.env.CI ? 'on-first-retry' : 'retain-on-failure',
    screenshot: 'only-on-failure',
    video: process.env.CI ? 'on-first-retry' : 'retain-on-failure',
    headless: true,
    viewport: { width: 1280, height: 720 },
  },
  projects: [
    // 0) BOOTSTRAP chain (cold start, §5.1) — own dependency graph; run via `--project=bootstrap:usersAuth`.
    { name: 'bootstrap:cloudAuth', testMatch: '_bootstrap/1-cloudAuth.setup.ts' },
    {
      name: 'bootstrap:marketplaceCreate',
      testMatch: '_bootstrap/2-marketplaceCreate.setup.ts',
      dependencies: ['bootstrap:cloudAuth'],
      use: { ...devices['Desktop Chrome'], baseURL: Urls.cloudUrl },
    },
    {
      name: 'bootstrap:adminAuth',
      testMatch: '_bootstrap/3-adminAuth.setup.ts',
      dependencies: ['bootstrap:marketplaceCreate'],
    },
    {
      name: 'bootstrap:setupGuide',
      testMatch: '_bootstrap/4-setupGuide.setup.ts',
      dependencies: ['bootstrap:adminAuth'],
      use: { ...devices['Desktop Chrome'], baseURL: Urls.adminUrl, storageState: '.auth/admin.json' },
    },
    {
      name: 'bootstrap:seedData',
      testMatch: '_bootstrap/5-seedData.setup.ts',
      dependencies: ['bootstrap:setupGuide'],
      use: { ...devices['Desktop Chrome'], baseURL: Urls.adminUrl, storageState: '.auth/admin.json' },
    },
    {
      name: 'bootstrap:usersAuth',
      testMatch: '_bootstrap/6-usersAuth.setup.ts',
      dependencies: ['bootstrap:seedData'],
    },

    // 1) Persistent-path auth — PreSetup logs in the Perma users → .auth/*.json + permaUsers.json (§5.3).
    { name: 'setup', testMatch: '_preSetup.setup.ts' },

    // 2) Cloud-app feature tests (app.flycommerce.com).
    {
      name: 'cloud',
      testMatch: 'cloud-*/**/*.spec.ts',
      dependencies: ['setup'],
      use: { ...devices['Desktop Chrome'], baseURL: Urls.cloudUrl, storageState: '.auth/flycommerce.json' },
    },

    // 3) Role projects — selected by feature-folder prefix; each reuses a Perma session.
    {
      name: 'admin',
      testMatch: 'admin-*/**/*.spec.ts',
      dependencies: ['setup'],
      use: { ...devices['Desktop Chrome'], baseURL: Urls.adminUrl, storageState: '.auth/admin.json' },
    },
    {
      name: 'vendor',
      testMatch: 'vendor-*/**/*.spec.ts',
      dependencies: ['setup'],
      use: { ...devices['Desktop Chrome'], baseURL: Urls.vendorUrl, storageState: '.auth/vendor.json' },
    },
    {
      name: 'customer',
      testMatch: 'customer-*/**/*.spec.ts',
      dependencies: ['setup'],
      use: { ...devices['Desktop Chrome'], baseURL: Urls.customerUrl, storageState: '.auth/customer.json' },
    },

    // 4) Guest — clean context, no auth.
    {
      name: 'guest',
      testMatch: 'guest-*/**/*.spec.ts',
      use: { ...devices['Desktop Chrome'], baseURL: Urls.customerUrl, storageState: { cookies: [], origins: [] } },
    },
  ],
  outputDir: 'test-results/',
});
