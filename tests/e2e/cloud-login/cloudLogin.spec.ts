import { test } from '../../../fixtures/fixtures';
import { CloudLogin } from './cloudLogin';
import { FlycommerceApp } from '../../../utils/credentials';

// Logged-out spec — start from a clean context (don't inherit the Perma session).
test.use({ storageState: { cookies: [], origins: [] } });

test.describe('Cloud — Login', () => {
  test('[CL001] userLogin — should sign in to the Cloud app with valid credentials', async ({ page }) => {
    const login = new CloudLogin(page);
    await login.goto();
    await login.login(FlycommerceApp);
    await login.assertLoggedIn();
  });
});
