import { test } from '../../../fixtures/fixtures';
import { AdminLogin } from './adminLogin';
import { PermaAdmin } from '../../../utils/credentials';

// Logged-out spec — start from a clean context (don't inherit the Perma session).
test.use({ storageState: { cookies: [], origins: [] } });

test.describe('Admin — Login', () => {
  test('[AL001] userLogin — should sign in to the admin dashboard with valid credentials', async ({ page }) => {
    const login = new AdminLogin(page);
    await login.goto();
    await login.login(PermaAdmin);
    await login.assertLoggedIn();
  });
});
