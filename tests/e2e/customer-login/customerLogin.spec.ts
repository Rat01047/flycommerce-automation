import { test } from '../../../fixtures/fixtures';
import { CustomerLogin } from './customerLogin';
import { PermaCustomer } from '../../../utils/credentials';

// Logged-out spec — start from a clean context (don't inherit the Perma session).
test.use({ storageState: { cookies: [], origins: [] } });

test.describe('Customer — Login', () => {
  test('[CUL001] userLogin — should sign in to the storefront account with valid credentials', async ({ page }) => {
    const login = new CustomerLogin(page);
    await login.goto();
    await login.login(PermaCustomer);
    await login.assertLoggedIn();
  });
});
