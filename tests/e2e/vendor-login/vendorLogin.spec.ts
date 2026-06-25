import { test } from '../../../fixtures/fixtures';
import { VendorLogin } from './vendorLogin';
import { PermaVendor } from '../../../utils/credentials';

// Logged-out spec — start from a clean context (don't inherit the Perma session).
test.use({ storageState: { cookies: [], origins: [] } });

test.describe('Vendor — Login', () => {
  test('[VL001] userLogin — should sign in to the vendor dashboard with valid credentials', async ({ page }) => {
    const login = new VendorLogin(page);
    await login.goto();
    await login.login(PermaVendor);
    await login.assertLoggedIn();
  });
});
