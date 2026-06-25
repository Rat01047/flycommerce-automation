import { test as setup, Page } from '@playwright/test';
import * as fs from 'fs';
import { Urls } from '../../utils/testData';
import { PermaAdmin, PermaVendor, PermaCustomer, FlycommerceApp, Credentials } from '../../utils/credentials';
import { savePermaUser, PermaRole } from '../../utils/permaUserStore';
import { ciStep } from '../../utils/ciLogger';
import { CloudLogin } from './cloud-login/cloudLogin';
import { AdminLogin } from './admin-login/adminLogin';
import { VendorLogin } from './vendor-login/vendorLogin';
import { CustomerLogin } from './customer-login/customerLogin';

/**
 * Persistent-path PreSetup (§5.3).
 *
 * Sequentially logs in each Perma user (in its own isolated context), saves the
 * session to `.auth/<role>.json`, and snapshots identity data into the single
 * `utils/data/permaUsers.json` (no write race). Role/guest/cloud projects depend
 * on this, so it runs once per machine before their tests. The Cloud-app login is
 * optional — skipped gracefully when its credentials are absent.
 */
interface LoginFlow {
  goto(): Promise<void>;
  login(creds: Credentials): Promise<void>;
  assertLoggedIn(): Promise<void>;
}

type RoleSetup = {
  role: PermaRole;
  creds: Credentials;
  url: string;
  Login: new (page: Page) => LoginFlow;
};

const ROLES: RoleSetup[] = [
  { role: 'flycommerce', creds: FlycommerceApp, url: Urls.cloudUrl, Login: CloudLogin },
  { role: 'admin', creds: PermaAdmin, url: Urls.adminUrl, Login: AdminLogin },
  { role: 'vendor', creds: PermaVendor, url: Urls.vendorUrl, Login: VendorLogin },
  { role: 'customer', creds: PermaCustomer, url: Urls.customerUrl, Login: CustomerLogin },
];

setup('preSetup — authenticate Perma users & snapshot identity', async ({ browser }) => {
  setup.setTimeout(180_000);
  fs.mkdirSync('.auth', { recursive: true });

  for (const { role, creds, url, Login } of ROLES) {
    if (!creds.email || !creds.password) {
      ciStep('preSetup', `${role} skipped: credentials missing`);
      continue;
    }

    const context = await browser.newContext();
    const page = await context.newPage();
    try {
      const login = new Login(page);
      await login.goto();
      await login.login(creds);
      await login.assertLoggedIn();

      const storageState = `.auth/${role}.json`;
      await context.storageState({ path: storageState });
      savePermaUser(role, { email: creds.email, dashboardUrl: url, storageState });
      ciStep('preSetup', `${role} authenticated → ${storageState}`);
    } finally {
      await context.close().catch(() => undefined);
    }
  }
});
