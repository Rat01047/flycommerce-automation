import { expect, Locator, Page } from '@playwright/test';
import { BasePage } from '../../../utils/base';
import { Urls } from '../../../utils/testData';
import { Credentials } from '../../../utils/credentials';

/**
 * Marketplace Admin login (`/admin/login`) — React SPA (§3.1).
 * Success signal: URL leaves `/admin/login`, a dashboard link is visible.
 */
export class AdminLogin extends BasePage {
  private readonly loginUrl = `${Urls.adminUrl}/login`;
  private readonly emailInput: Locator;
  private readonly passwordInput: Locator;
  private readonly signInButton: Locator;
  private readonly dashboardLink: Locator;

  constructor(page: Page) {
    super(page);
    this.emailInput = page.getByRole('textbox', { name: 'Email Address' });
    this.passwordInput = page.getByRole('textbox', { name: 'Password' });
    this.signInButton = page.getByRole('button', { name: 'Sign In', exact: true });
    this.dashboardLink = page.getByRole('link', { name: /dashboard/i }).first();
  }

  async goto(): Promise<void> {
    await this.page.goto(this.loginUrl);
    await this.page.waitForLoadState('domcontentloaded');
  }

  async login(creds: Credentials): Promise<void> {
    await this.emailInput.fill(creds.email);
    await this.passwordInput.fill(creds.password);
    await this.signInButton.click();
  }

  async assertLoggedIn(): Promise<void> {
    await expect(this.page).not.toHaveURL(/\/admin\/login\/?$/i, { timeout: 30_000 });
    await expect(this.dashboardLink).toBeVisible({ timeout: 30_000 });
  }
}
